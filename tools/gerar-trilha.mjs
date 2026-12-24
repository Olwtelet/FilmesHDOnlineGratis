// Gera a trilha da abertura da home por síntese, sem amostra de terceiros: public/assets/audio/abertura-a.mp3 (da TV que liga até o
// silêncio), abertura-b.mp3 (o fio de luz, a trava e o descanso) e abertura-saida.mp3 (o ENTRAR). Quem toca é
// public/assets/js/local-abertura-som.js; o roteiro da imagem está em local-abertura-cena.js e o conceito em docs/TEMA.md, "Abertura".
//
// Imagem e música dividem a mesma grade: compasso de quatro tempos, um tempo a cada 0,85 s, contado de quando a TV liga. A trava é a cabeça
// do terceiro compasso. A afinação sai da carta de teste: o tom de 1 kHz é um si exato.
// As notas também saem dela. O brilho das sete barras cai em degraus; a 0,0443 por semitom, eles dão 0, 2, 5, 7, 10, 12 e 15 semitons (o
// maior erro é de 0,13). A partir do si: si, lá, fá#, mi, dó#, si, sol#, do branco ao azul. São seis das sete notas de lá maior. Falta o
// ré, como falta o acento ao nome: nenhuma voz o toca até a trava, e então ele entra no baixo e as mesmas sete notas mudam de sentido.
// O lá, a casa, só chega ao baixo na saída: quem resolve a música é o clique no ENTRAR.
// Enquanto a imagem está na TV, o tom e as barras soam dentro de um alto-falante pequeno, em mono: com a carta na tela, as sete notas passam
// baixinho, como a vinheta de uma emissora. Depois da trava, as mesmas sete, no mesmo desenho, num galpão.
//   node tools/gerar-trilha.mjs            compõe, confere e troca os MP3; se uma conferência falha, nada é trocado
//   TRILHA=<pasta> node tools/gerar-trilha.mjs   grava também os WAV na pasta, com a trilha inteira num arquivo só, para ouvir
//   --wav: sem os MP3 (com TRILHA). --curva: o volume a cada semicolcheia
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as S from './lib/sintese.mjs';
import { codificar } from './lib/mp3.mjs';
import { TEMPOS as T, PASSO, SAIDA } from './lib/abertura.mjs';
const { Faixa, nota, db, s3, pontos } = S;

const ROOT = path.resolve(import.meta.dirname, '..'), SC = 0.85 / 4, n = (k) => T.liga + SC * k; // n(k): a hora da semicolcheia k
const EMENDA = 6.8, FIM = 16.8, FUNDO = db(-64);
const acaso = S.sorteador(7);

// ------------------------------------------------------------------------------------------------------------------- a mesa
// Uma pista tem o som direto e o que vai para cada espaço. Cada evento é pintado sozinho, medido pelo pico e só então entra, no nível pedido.
function pista(ini, fim) { const f = () => new Faixa(fim - ini); return { ini, fim, seco: f(), aparelho: f(), galpao: f(), eco: f() }; }
const ENVIO = { vidro: -8, cordas: -11, martelo: -13, rele: -15, tubo: -8 };
function por(p, t, dur, nivel, pintar, { galpao = null, eco = null, aparelho = false } = {}) {
  const f = pintar(new Faixa(dur)), g = db(nivel) / (f.pico() || 1), em = t - p.ini;
  (aparelho ? p.aparelho : p.seco).somar(f, g, em); if (galpao !== null) p.galpao.somar(f, g * db(galpao), em); if (eco !== null) p.eco.somar(f, g * db(eco), em);
  return f;
}
const humano = (firme) => (firme ? { t: 0, v: 0, b: 1 } : { t: (acaso() - 0.5) * 0.012, v: (acaso() - 0.5) * 3, b: 1 + (acaso() - 0.5) * 0.16 });
const fechar = (f, dur, cauda) => f.ganho((x) => s3(dur, dur - cauda, x)); // a nota acaba de morrer antes de a faixa dela acabar
const tocarMartelo = (p, t, notaNome, nivel, o = {}) => { const h = humano(o.firme), dur = o.dur ?? 4; por(p, t + h.t, dur, nivel + h.v, (f) => fechar(S.martelo(f, { f0: nota(notaNome), lado: o.lado ?? 0, brilho: h.b }, acaso), dur, 0.6), { galpao: ENVIO.martelo, eco: o.eco ?? null }); };
const tocarVidro = (p, t, notaNome, nivel, o = {}) => { const dur = o.dur ?? Math.min(6, o.T * 4); por(p, t, dur, nivel, (f) => fechar(S.vidro(f, { f0: nota(notaNome), T: o.T, lado: o.lado ?? 0, brilho: o.brilho ?? 1, ligada: o.ligada }, acaso), dur, Math.min(0.8, dur / 2)), { galpao: o.aparelho ? null : ENVIO.vidro, eco: o.eco ?? null, aparelho: o.aparelho }); };
const tocarCordas = (p, t, notas, nivel, o) => por(p, t, o.dur + (o.solta ?? 0.3) * 6, nivel, (f) => S.cordas(f, { ...o, notas: notas.map(nota) }, acaso), { galpao: ENVIO.cordas });
const tocarBaixo = (p, t, notas, nivel, o) => { for (const x of notas) por(p, t, o.dur + (o.solta ?? 0.12) * 6, nivel - (notas.length > 1 ? 4 : 0), (f) => S.baixo(f, { ...o, f0: nota(x) })); };
/** O respiro: uma nota ao contrário, que cresce e acaba na hora t */
const respiro = (p, t, dur, n0, n1, pintar) => por(p, t - dur, dur, n1, (f) => pintar(f).inverter().ganho((x) => db((n0 - n1) * (1 - x / dur)) * s3(0, 0.03, x) * s3(dur, dur - 0.012, x)), { galpao: ENVIO.cordas });

// As sete barras: a nota, o brilho dela na carta, e os canhões que a formam (0 vermelho, 1 verde, 2 azul)
const BARRAS = [['B5', 0.75, [0, 1, 2]], ['A5', 0.665, [0, 1]], ['F#5', 0.526, [1, 2]], ['E5', 0.44, [1]], ['C#5', 0.31, [0, 2]], ['B4', 0.224, [0]], ['G#4', 0.086, [2]]];
const brilho = (luz) => Math.sqrt(luz / 0.75), LADO = [-0.45, 0.45, 0]; // onde fica cada canhão no estéreo

// ------------------------------------------------------------------------------------------------------- A: da carta ao silêncio
const A = pista(0, EMENDA + 1);
const chave = (f) => S.rele(f, {}, acaso), pesado = (f) => S.rele(f, { baque: [140.3, 70.15, 0.05], modos: [[310, 0.012], [730, 0.008], [1450, 0.004]] }, acaso);
{ // a TV liga: a chave, a bobina que desmagnetiza o tubo, a estática, o zumbido da rede e o tom de 1 kHz
  por(A, n(0), 0.4, -14, chave, { aparelho: true });
  por(A, n(0), 0.6, -18, (f) => { let a = 0; for (let i = 0; i < f.n; i++) { const t = i / S.TAXA; a += (2 * Math.PI * (5 + 7 * Math.exp(-t / 0.15))) / S.TAXA; const y = [125, 187.3, 250, 375].reduce((s, h, k) => s + Math.sin(2 * Math.PI * h * t) / (1 + k * 0.5), 0) * Math.exp(-t / 0.18) * (0.6 + 0.4 * Math.cos(a)) * s3(0, 0.01, t) * s3(0.55, 0.4, t); f.L[i] += y; f.R[i] += y; } return f; }, { aparelho: true });
  const chiado = (dur) => (f) => S.sopro(f, { corte: () => 2600, q: 0.5, env: (t) => (1 - 0.4 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 62.5 * t))) * s3(0, 0.004, t) * s3(dur, dur * 0.5, t) }, acaso);
  por(A, n(0) + 0.05, 0.24, -27, chiado(0.24), { aparelho: true });
  por(A, n(0), 0.86, -32, (f) => S.tom(f, { freq: () => 62.5, env: (t) => s3(0, 0.05, t) * db(-16 * (t / 0.85)) * s3(0.86, 0.8, t), segundo: 0.6 }));
  por(A, n(0), T.solta - n(0), -28, (f) => S.tom(f, { freq: (t) => 1000 - 60 * Math.exp(-t / 0.03), env: (t) => s3(0, 0.05, t) * db(-7 * s3(n(3) - 0.08, n(3), n(0) + t)) * s3(T.solta - n(0), T.solta - n(0) - 0.012, t), segundo: 0.01 }), { aparelho: true });
  // a vinheta: as sete barras da carta, do branco ao azul, em colcheias de tercina apertada. Pequena e em mono; o tom abaixa para ela passar
  BARRAS.forEach(([nome, luz], i) => tocarVidro(A, n(3) + (i * SC) / 2, nome, -27 + (i === 0 || i === 6 ? 1.5 : 0), { T: i === 6 ? 0.5 : 0.28, brilho: brilho(luz), aparelho: true }));
  // perde o sincronismo: o tom se divide nos três canhões, que caem um a um (o azul, o verde), e o quadro que rola bate cada vez mais depressa
  for (const [c, cai] of [[-9, 0.3], [2, 0.195], [7, 0.12]]) por(A, T.solta, T.vermelha - T.solta, -34, (f) => S.tom(f, { freq: (t) => 1000 * Math.pow(2, (c * s3(0, 0.05, t)) / 1200), env: (t) => s3(0, 0.006, t) * s3(cai, cai - 0.05, t), segundo: 0.02 }), { aparelho: true });
  for (const t of [0.48, 0.677, 0.83].map((u) => T.solta + u * (T.vermelha - T.solta))) { por(A, t, 0.1, -22, (f) => S.tom(f, { freq: () => 62.5, env: (x) => Math.exp(-x / 0.025) * s3(0, 0.002, x), segundo: 0.7 }), { aparelho: true }); por(A, t, 0.06, -26, chiado(0.06), { aparelho: true }); }
}
// as três lâmpadas: a máquina acendendo é a percussão. Cada uma traz duas cordas e cai, na célula de três notas, na casa da própria cor
[[8, ['B2', 'B3'], -0.45], [12, ['E3', 'E4'], 0.45], [16, ['G#3', 'G#4'], 0]].forEach(([k, notas, lado]) => {
  respiro(A, n(k), SC, -36, -23, (f) => S.cordas(f, { notas: [nota(notas[1])], dur: 1, ataque: 0.01, centro: lado }, acaso));
  por(A, n(k), 0.5, -14, pesado, { galpao: ENVIO.rele });
  por(A, n(k), 0.9, -15, (f) => S.tom(f, { freq: (t) => 70.15 * (1 + Math.exp(-t / 0.035)), env: (t) => Math.exp(-t / 0.16) * s3(0, 0.003, t), segundo: 0.3 }));
  tocarCordas(A, n(k), notas, -14, { dur: n(20) - n(k), solta: 0.18, centro: lado * 0.6, env: (t) => 0.75 + 0.25 * s3(0, 1.2, t) - (k + t / SC > 18 ? 0.2 : 0) });
});
tocarCordas(A, n(17), ['F#3', 'A3', 'C#4'], -13, { dur: n(20) - n(17), solta: 0.18, ataque: 0.16 }); // onde as cores se cruzam no chão, entram as outras três
tocarBaixo(A, n(8), ['C#2'], -20, { dur: SC * 6.8, tau: 1.2 }); tocarBaixo(A, n(15), ['E2'], -20, { dur: SC * 0.85 }); tocarBaixo(A, n(16), ['F#1', 'F#2'], -14, { dur: SC * 4, solta: 0.2, queda: 0.12, tau: 1.6 }); tocarCordas(A, n(8), ['C#2'], -17, { dur: SC * 7, solta: 0.1 }); tocarCordas(A, n(16), ['F#2'], -13, { dur: SC * 4, solta: 0.18 });
{ // o arpejo do fósforo: vermelho, verde, azul, três semicolcheias contra quatro. O ponto que ainda não acendeu é um grão de estática
  const fecha = (c) => (t0) => (t) => c * (1 - 0.82 * s3(T.vermelha, T.folego, t0 + t)), DESVIO = [-9, 2, 7].map(fecha);
  const passo = (k, nome, nivel, canhoes) => { const lado = canhoes.reduce((s, c) => s + LADO[c], 0) / canhoes.length, h = humano(k % 4 === 0), t = n(k) + h.t;
    por(A, t, 2.4, nivel + h.v, (f) => { for (const c of canhoes) S.martelo(f, { f0: nota(nome) * Math.pow(2, DESVIO[c](t)(0) / 1200), lado, brilho: h.b * 0.85 }, acaso); return f.ganho((x) => s3(2.4, 1.8, x)); }, { galpao: ENVIO.martelo + 2, eco: -14 }); };
  const grao = (k, nivel, lado) => por(A, n(k), 0.05, nivel, (f) => S.sopro(f, { corte: () => 3400, q: 0.7, env: (t) => Math.exp(-t / 0.008), lado: () => lado }, acaso), { galpao: -10 });
  [[8, 'B4', -10, 0], [11, 'B4', -15, 0], [12, 'E5', -10, 1], [14, 'B4', -15, 0], [15, 'E5', -14, 1], [16, 'G#4', -9, 2]].forEach(([k, nome, v, c]) => passo(k, nome, v, [c]));
  [[9, 0.45], [10, 0], [13, 0]].forEach(([k, l]) => grao(k, -38, l));
  [[17, 1, -11], [18, 2, -12], [18.5, 4, -15], [19, 0, -13]].forEach(([k, b, v]) => passo(k, BARRAS[b][0], v, BARRAS[b][2]));
  [[1, 0], [2, 0.03], [4, 0.06]].forEach(([b, d]) => tocarVidro(A, n(17) + d, BARRAS[b][0], -23, { T: 0.9, lado: b === 1 ? -0.2 : 0.25, brilho: 0.6 }));
}
{ // o nome quase inteiro: as sete barras num golpe só, presas no aparelho, com os canhões fora de lugar; e depois juntas
  const q = T.quase, foco = (c) => (t) => c * (1 - s3(0.145, 0.425, t)), DES = [-31, 5, 27].map(foco);
  respiro(A, q, SC, -40, -28, (f) => { for (const [nome] of BARRAS) S.vidro(f, { f0: nota(nome), T: 0.5 }, acaso); return f; });
  por(A, q, 1.2, -25, (f) => { BARRAS.forEach(([nome, luz, canhoes], i) => { const v = S.vidro(new Faixa(1.2), { f0: nota(nome), T: 0.5, brilho: brilho(luz), desvios: canhoes.map((c) => DES[c]) }, acaso); f.somar(v, 1, i * 0.009); }); return f; }, { aparelho: true });
  por(A, q, 0.1, -32, (f) => S.sopro(f, { corte: () => 2600, q: 0.5, env: (t) => s3(0.08, 0, t) }, acaso), { aparelho: true });
  por(A, q, 0.86, -38, (f) => S.tom(f, { freq: () => 62.5, env: (t) => s3(0, 0.05, t), segundo: 0.6 }));
  por(A, T.fecha, 0.3, -22, chave, { aparelho: true });
  por(A, T.fecha, 1.2, -20, (f) => { BARRAS.forEach(([nome, luz]) => S.vidro(f, { f0: nota(nome), T: 0.8, brilho: brilho(luz) }, acaso)); return f; }, { aparelho: true });
  por(A, T.fecha, 0.43, -32, (f) => S.tom(f, { freq: () => 1000, env: (t) => s3(0, 0.02, t), segundo: 0.01 }), { aparelho: true });
}

/** O alto-falante de uma TV pequena: mono, sem grave nem agudo, com a ressonância da caixa, numa sala pequena */
function aparelho(f, alto) { f.largura(() => 0); S.filtrar(f, 'alta', 280); S.filtrar(f, 'baixa', alto); S.realce(f, 1100, 4, 1.2); S.saturar(f, 1.6); f.somar(S.sala(f, { rt: 0.35, agudos: 0.25, pre: 0.003, tamanho: 0.22 }), db(-13)); return f; }
aparelho(A.aparelho, (t) => (t < T.quase ? 4200 : pontos([T.fecha - 0.05, 3400], [T.fecha + 0.1, 5400])(t)));
const parteA = A.seco; {
  const cauda = S.sala(S.filtrar(A.galpao, 'alta', 180), { rt: 4.2, agudos: 2.1 }); parteA.somar(S.eco(A.eco, SC * 3, 0.32), 0.7).somar(cauda, db(-8));
  parteA.largura(pontos([T.vermelha, 0.6], [T.verde, 0.7], [T.azul, 0.8], [T.folego, 0.7], [T.quase - 0.075, 0.2]));
  S.filtrar(parteA, 'baixa', (t) => (t < T.folego ? 16000 : 900 * Math.pow(16000 / 900, 1 - s3(0, 0.35, t - T.folego)))); // o fôlego fecha tudo
  parteA.ganho((t) => 1 - 0.75 * s3(T.folego + 0.1, T.quase, t)).somar(A.aparelho);
  // a TV desliga: tudo se corta de uma vez, e o tubo descarrega
  parteA.ganho((t) => s3(T.desliga + 0.006, T.desliga, t));
  const D = pista(0, EMENDA + 1); por(D, T.desliga, 0.13, -17, (f) => S.tom(f, { freq: (t) => 62.5 * Math.pow(32, Math.max(0, 1 - t / 0.09)), env: (t) => s3(0, 0.002, t) * s3(0.12, 0.05, t) })); por(D, T.desliga, 0.3, -11, (f) => S.tom(f, { freq: (t) => 41 + 51 * Math.exp(-t / 0.03), env: (t) => Math.exp(-t / 0.05) * s3(0, 0.002, t), segundo: 0.4 }));
  por(D, T.desliga, 0.02, -19, (f) => S.sopro(f, { corte: () => 3000, env: (t) => Math.exp(-t / 0.002) }, acaso)); for (const [t, v] of [[n(27), -47], [n(28.68), -53]]) por(D, t, 0.05, v, (f) => S.sopro(f, { corte: () => 5200, q: 3, env: (x) => Math.exp(-x / 0.004), lado: () => 0.2 }, acaso)); // o vidro esfria; em 6,45, onde o ouvido espera a batida, nada
  parteA.somar(D.seco);
}

// ------------------------------------------------------------------------------------------------- B: o fio de luz, a trava, o descanso
const Bp = pista(EMENDA, FIM + 1);
{ // o feixe: o tom de 1 kHz de novo, sozinho e livre do aparelho. Anda com a luz, e na trava não para: vira a nota do branco
  const d = T.trava - T.feixe, sobe = (t) => db(pontos([0, -26], [d / 2, -13], [d, 0], [d + 0.08, -4], [d + 0.7, -30])(t)) * s3(0, 0.03, t) * s3(d + 0.8, d + 0.6, t), anda = (t) => -0.8 + 1.1 * Math.pow(S.limita(t / d), 1.7);
  por(Bp, T.feixe, d + 0.8, -18, (f) => S.tom(f, { freq: () => 1000, env: sobe, lado: anda, segundo: 0.02 })); por(Bp, T.feixe, d, -34, (f) => S.sopro(f, { corte: () => 1000, q: 25, env: sobe, lado: anda }, acaso));
  Bp.galpao.somar(S.tom(new Faixa(d + 0.8), { freq: () => 1000, env: (t) => sobe(t) * s3(0, d, t) * db(-18 - 12), lado: anda }), 1, T.feixe - EMENDA);
}
{ // a trava: o ré que faltava entra no baixo, e as sete barras saem do acento, do branco ao azul, no passo em que a imagem as solta
  const t = T.trava, PAN = [-0.55, -0.3, 0, 0.25, 0.5, 0.7, 0.9], NIVEL = [-13, -15, -15, -15.5, -17, -17, -19], TAU = [2.6, 0.9, 1.8, 1.9, 1.6, 2.2, 1.5];
  tocarBaixo(Bp, t, ['D1', 'D2'], -4, { dur: n(40) - t - 0.05, solta: 0.03, tau: 1.4, queda: 0.12, ataque: 0.004 });
  ['D2', 'A2', 'D3', 'F#3'].forEach((x, i) => tocarMartelo(Bp, t + i * 0.006, x, -5 - i, { firme: true, lado: -0.2 + 0.12 * i, dur: 5 }));
  BARRAS.forEach(([nome, luz], i) => tocarVidro(Bp, t + i * PASSO, nome, NIVEL[i], { T: TAU[i], lado: PAN[i], brilho: brilho(luz), dur: 6 }));
  tocarCordas(Bp, t, ['D3', 'A3', 'D4', 'F#4'], -7, { dur: n(48) - t, ataque: 0.1, solta: 0.6, centro: 0, claro: 1.2, env: (x) => 1 - 0.55 * s3(0.9, 3, x) });
  por(Bp, t, 1.4, -24, (f) => S.sopro(f, { corte: (x) => 1200 + 4300 * Math.exp(-x / 0.25), q: 0.6, env: (x) => Math.exp(-x / 0.35) * s3(0, 0.004, x), largo: true }, acaso), { galpao: -8 });
}
{ // o descanso: a descida das barras, três suspiros e uma nota só, no ritmo dos degraus de brilho (pequeno, três semicolcheias; grande, cinco)
  const canta = (k, b, v, T0, o = {}) => { const [nome, luz] = BARRAS[b], baixa = nome.replace(/\d/, (x) => x - 1); tocarVidro(Bp, n(k), nome, v, { T: T0, lado: -0.1 + 0.06 * b, brilho: brilho(luz), eco: -10, ...o }); tocarMartelo(Bp, n(k), baixa, v - 1, { firme: true, lado: 0.05 * b, eco: -16 }); };
  canta(40, 0, -18, 1.9); canta(43, 1, -21, 1.3, { ligada: true }); canta(48, 2, -17, 1.9); canta(51, 3, -20, 1.4, { ligada: true }); canta(58, 4, -18, 1.9); canta(62, 5, -21, 1.5, { ligada: true }); canta(66, 6, -17, 2.4);
  [[36, 'F#4', -24], [38, 'A3', -25], [40, 'E4', -24], [42, 'A3', -26], [44, 'F#4', -25], [46, 'C#4', -26], [48, 'F#2', -21], [50, 'C#4', -25], [52, 'E4', -24], [54, 'A3', -26], [56, 'G#2', -21], [57, 'B3', -25], [60, 'G#3', -25], [62, 'F#4', -26], [64, 'D2', -20], [64, 'A2', -23], [64, 'F#3', -24], [66, 'E4', -26]].forEach(([k, x, v]) => tocarMartelo(Bp, n(k), x, v + 9, { firme: k % 16 === 0, lado: (k % 4 ? 0.3 : -0.3), dur: 4 }));
  tocarBaixo(Bp, n(40), ['D2'], -17, { dur: SC * 7, tau: 1.5, ataque: 0.03 }); tocarBaixo(Bp, n(48), ['F#1', 'F#2'], -14, { dur: SC * 7.5, tau: 1.8 }); tocarBaixo(Bp, n(56), ['G#1', 'G#2'], -15, { dur: SC * 7.5, tau: 1.8 }); tocarBaixo(Bp, n(64), ['D1', 'D2'], -16, { dur: 2, tau: 1.4, solta: 0.3 });
  const suave = (k, notas, v, dur) => tocarCordas(Bp, n(k), notas, v + 7, { dur, ataque: 0.35, solta: 0.5, env: (x) => 0.55 + 0.25 * Math.sin((Math.PI * Math.min(x, dur)) / dur) });
  suave(40, ['C#4'], -24, SC * 8); suave(48, ['F#3', 'A3', 'C#4', 'E4'], -20, SC * 8); suave(56, ['E3', 'B3', 'F#4'], -21, SC * 8); suave(64, ['D3', 'A3', 'E4'], -22, 1.6);
  por(Bp, n(68), 1.7, -26, (f) => S.tom(f, { freq: () => 1000, env: (t) => s3(0, 0.02, t) * Math.exp(-t / 0.5) }), { galpao: -4 }); // a última nota é o tom do começo, agora dentro da sala
}
const parteB = Bp.seco; {
  const cauda = S.sala(S.filtrar(Bp.galpao, 'alta', 180), { rt: 4.2, agudos: 2.1 }); cauda.ganho((t) => db(0 - 5 * s3(8, 9.4, t + EMENDA)));
  parteB.somar(S.eco(Bp.eco, SC * 3, 0.34), 0.8).somar(cauda); parteB.ganho((t) => s3(FIM - 0.1, 14.7, t + EMENDA));
}

// ------------------------------------------------------------------------------------------------------------------------ a saída
// O branco se refaz: as sete sobem do azul ao branco, cada vez mais juntas, e o lá, a casa, chega ao baixo quando a luz toma a tela
const DS = 4.2, X = pista(0, DS + 0.4);
{
  const HORA = [0.72, 0.65, 0.57, 0.47, 0.345, 0.19, 0].map((t) => (t * SAIDA) / 0.72), NIVEL = [-13, -16, -17, -18, -20, -21, -22], TAU = [0.9, 0.6, 0.5, 0.7, 0.8, 1.8, 0.35];
  BARRAS.forEach(([nome, luz], i) => { tocarVidro(X, HORA[i], nome, NIVEL[i], { T: TAU[i], lado: (i & 1 ? -1 : 1) * 0.6 * (1 - HORA[i] / SAIDA), brilho: brilho(luz), dur: 3 }); tocarMartelo(X, HORA[i], nome.replace(/\d/, (x) => x - 1), NIVEL[i] - 5, { firme: true, dur: 2.5 }); });
  tocarCordas(X, 0.08, ['A2', 'E3', 'A3', 'C#4', 'E4'], -7, { dur: SAIDA + 0.3, ataque: 0.05, solta: 0.7, claro: 1.5, env: (t) => db(-26 * (1 - S.limita(t / (SAIDA - 0.08)))) });
  respiro(X, SAIDA, SAIDA - 0.02, -36, -20, (f) => { for (const x of ['B5', 'E5', 'C#5']) S.vidro(f, { f0: nota(x), T: 0.5 }, acaso); return f; });
  tocarBaixo(X, SAIDA, ['A1', 'A2'], -5, { dur: 1.2, tau: 1.3, ataque: 0.06, solta: 0.4 }); ['A2', 'E3', 'C#4'].forEach((x, i) => tocarMartelo(X, SAIDA, x, -14 - i, { firme: true, lado: -0.2 + 0.2 * i, dur: 3.4 }));
}
const parteS = X.seco; {
  parteS.somar(S.sala(S.filtrar(X.galpao, 'alta', 180), { rt: 2.8, agudos: 1.5 }), db(-3));
  S.filtrar(parteS, 'baixa', (t) => (t < SAIDA ? 15000 : 700 * Math.pow(15000 / 700, Math.pow(1 - S.limita((t - SAIDA) / 1.1), 1.5)))); parteS.ganho((t) => s3(DS - 0.05, 2.2, t)); // a lâmpada esfria: o agudo vai antes
}

// -------------------------------------------------------------------------------------------------------------------- acabamento
// Sem compressor: a distância entre o silêncio e a trava é a obra. O mesmo ganho nas duas partes, e um ruído de sala que passa por cima da emenda
const junta = new Faixa(FIM + 0.02); { parteA.ganho((t) => s3(EMENDA + 0.02, EMENDA, t)); junta.somar(parteA).somar(parteB, 1, EMENDA); }
const sala0 = S.filtrar(S.sopro(new Faixa(junta.n / S.TAXA), { tipo: 'baixa', corte: () => 420, q: 0.6, env: () => 1, largo: true }, acaso), 'alta', 60); junta.somar(sala0, FUNDO / 0.12 * 0.4).ganho((t) => s3(0, 0.02, t) * s3(FIM, FIM - 0.3, t));
function acabar(f, alvo, teto) {
  S.filtrar(f, 'alta', 28); S.graveMono(f, 120); S.filtrar(f, 'baixa', 15000);
  let segura = 0; const g = alvo(f); f.ganho(() => g * 1.02); for (let i = 0; i < f.n; i++) { f.L[i] = Math.tanh(f.L[i] * 1.15) / 1.15; f.R[i] = Math.tanh(f.R[i] * 1.15) / 1.15; } segura = S.limitador(f, teto); return segura;
}
const seg1 = acabar(junta, (f) => db(-10.2 - S.volume(f).maximo), -2.2), seg2 = acabar(parteS, (f) => db(-14 - S.volume(f).maximo), -3.4);

// ---------------------------------------------------------------------------------------------------------------------- conferência
const trecho = (f, a, b) => { const r = new Faixa(b - a); r.somar(f, 1, -a); return r; };
const V = S.volume(junta), VS = S.volume(parteS), f1 = (x) => x.toFixed(1), falhas = [], quero = (ok, texto) => { console.log(`${ok ? 'ok   ' : 'FALHA'} ${texto}`); if (!ok) falhas.push(texto); };
if (process.argv.includes('--curva')) for (let t = 0; t < FIM - 0.2; t += SC) console.log(`${t.toFixed(2).padStart(6)} ${f1(V.em(t, t + SC)).padStart(6)} ${'#'.repeat(Math.max(0, Math.round((V.em(t, t + SC) + 60) / 1.2)))}`);
console.log(`trilha: ${f1(V.integrado)} LUFS, momentâneo até ${f1(V.maximo)}, pico real ${f1(S.picoReal(junta))} dBTP, limitador ${f1(seg1)} dB; saída: momentâneo até ${f1(VS.maximo)}, pico real ${f1(S.picoReal(parteS))}, limitador ${f1(seg2)} dB`);
quero(Math.abs(V.integrado + 18) <= 2, `volume integrado perto de -18 LUFS: ${f1(V.integrado)}`);
{ const re = ['D3', 'D4', 'D5'].map((x) => S.parcial(junta, nota(x), 0.7, 4.7)); quero(Math.max(...re) < -50, `nenhum ré antes da trava: ${re.map(f1).join(', ')} dBFS`); const ja = S.parcial(junta, nota('D2'), 7.33, 7.9); quero(ja > -18, `o ré chega na trava: ${f1(ja)} dBFS`); }
{ const notas = BARRAS.map(([x], i) => S.parcial(junta, nota(x), n(3) + (i * SC) / 2 + 0.01, n(3) + ((i + 1) * SC) / 2)); quero(Math.min(...notas) > -46, `a vinheta passa na carta: ${notas.map(f1).join(', ')} dBFS`); }
{ const a = V.em(6.28, 6.56), b = V.em(6.62, 6.86); quero(a < -52 && b < -52, `silêncio antes do feixe: ${f1(a)} e ${f1(b)} LUFS`); }
// a trava é o maior momento da trilha, também onde o grave não chega (notebook e celular, com corte em 200 Hz)
for (const [onde, x] of [['em caixa grande', junta], ['em alto-falante pequeno', S.filtrar(S.filtrar(junta.copia(), 'alta', 200), 'alta', 200)]]) { const v = S.volume(x), antes = S.volume(trecho(x, 0, EMENDA)).maximo, d = v.em(T.trava, T.trava + 0.4) - antes; quero(d >= 5, `${onde}, a trava fica ${f1(d)} LU acima de tudo o que veio antes`); }
{ const s7 = BARRAS.map(([x]) => S.parcial(junta, nota(x), 7.55, 8.05)); quero(Math.min(...s7) > -42, `as sete barras soam depois da trava: ${s7.map(f1).join(', ')} dBFS`); }
{ const h = S.volume(S.filtrar(S.filtrar(junta.copia(), 'alta', 180), 'alta', 180)), m = S.volume(junta.copia().largura(() => 0)); quero(V.em(7.3, 7.7) - h.em(7.3, 7.7) <= 5, `em alto-falante pequeno a trava perde ${f1(V.em(7.3, 7.7) - h.em(7.3, 7.7))} LU`); quero(V.em(7.3, 7.7) - m.em(7.3, 7.7) <= 2, `em mono perde ${f1(V.em(7.3, 7.7) - m.em(7.3, 7.7))} LU`); }

// ------------------------------------------------------------------------------------------------------------------------- arquivos
function wav(f, sobra = 0.4) { // com silêncio no fim: o codificador pode largar os últimos quadros
  const N = f.n + Math.round(sobra * S.TAXA), b = Buffer.alloc(44 + N * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(S.TAXA, 24); b.writeUInt32LE(S.TAXA * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
  const q = (x) => Math.round(S.limita(x + (acaso() + acaso() - 1) / 32768, -1, 1) * 32767); for (let i = 0; i < f.n; i++) { b.writeInt16LE(q(f.L[i]), 44 + i * 4); b.writeInt16LE(q(f.R[i]), 46 + i * 4); } return b;
}
if (falhas.length) { console.error(`${falhas.length} conferências falharam; nada foi gravado`); process.exit(1); }
const arquivos = { 'abertura-a': trecho(junta, 0, EMENDA + 0.02), 'abertura-b': trecho(junta, EMENDA, FIM), 'abertura-saida': trecho(parteS, 0, DS) }, pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'trilha-'));
try {
  if (process.env.TRILHA) { fs.mkdirSync(process.env.TRILHA, { recursive: true }); fs.writeFileSync(path.join(process.env.TRILHA, 'abertura-inteira.wav'), wav(junta, 0)); }
  for (const [nome, f] of Object.entries(arquivos)) {
    const matriz = path.join(process.env.TRILHA || pasta, nome + '.wav'), mp3 = path.join(pasta, nome + '.mp3'); fs.writeFileSync(matriz, wav(f)); if (process.argv.includes('--wav')) continue;
    const info = codificar(matriz, mp3, { taxa: S.TAXA, kbps: 128, canais: 2, segundos: f.n / S.TAXA + 0.05 });
    fs.copyFileSync(mp3, path.join(ROOT, 'public/assets/audio', nome + '.mp3')); console.log(`${nome}.mp3: ${info.segundos.toFixed(2)} s, ${(fs.statSync(mp3).size / 1024).toFixed(0)} KB`);
  }
} finally { fs.rmSync(pasta, { recursive: true, force: true }); }
