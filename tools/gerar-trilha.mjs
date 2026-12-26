// Monta a trilha da abertura da home com gravações: public/assets/audio/trilha-a.mp3 (da TV que liga até o silêncio), trilha-b.mp3 (o fio de
// luz, a trava e o descanso) e trilha-saida.mp3 (o ENTRAR). Quem toca é public/assets/js/local-abertura-som.js; o roteiro da imagem está em
// local-abertura-cena.js e o conceito em docs/TEMA.md, "Abertura".
//
// A ideia: uma orquestra que afina pela televisão. A TV dá o tom de 1 kHz da carta de teste, que é um si, e os músicos procuram essa nota.
//   - Não há melodia nem acorde: tudo é si, em oitavas, até o ENTRAR. O que muda é quem toca, onde está e o quanto está fora do lugar.
//   - Vermelho, verde e azul são os violoncelos, as violas e os violinos. As sete barras são as sete somas desses três naipes.
//   - A imagem se chama Convergência, e a convergência se ouve: três sopros desafinados batem entre si e param quando as cores se juntam.
//   - Falta o acento ao nome, e falta à música: antes da trava nenhum instrumento ataca. O primeiro golpe de arco da peça é o Á.
//   - Em cada barra gira um canal do seletor da TV. São os mesmos sete giros do clique nos botões do site (tools/gerar-sons.mjs).
//   - O ENTRAR não muda o si: muda o chão. O contrabaixo desce ao mi, que ninguém tocou antes.
// Só são gerados o tom da carta, que na vida real também é um seno, e um sopro de sala a -66 dBFS que passa por cima da emenda. O resto são
// instrumentos e aparelhos gravados, na acústica medida de um teatro. De onde vem cada um: tools/lib/fontes-som.json e tools/fontes-som.mjs.
//   node tools/gerar-trilha.mjs            monta, confere e troca os MP3; se uma conferência falha, nada é trocado
//   TRILHA=<pasta> node tools/gerar-trilha.mjs   grava também os WAV na pasta, com a trilha inteira num arquivo só, para ouvir
//   --wav: sem os MP3 (com TRILHA). --curva: o volume a cada 0,2 s
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as S from './lib/mesa.mjs';
import { codificar } from './lib/mp3.mjs';
import { gravacao } from './fontes-som.mjs';
import { TEMPOS as T, PASSO, SAIDA } from './lib/abertura.mjs';
const { Faixa, nota, db, s3, pontos, limita } = S;

const ROOT = path.resolve(import.meta.dirname, '..'), EMENDA = 6.8, FIM = 16.8, FUNDO = -66;
const acaso = S.sorteador(11), g = (nome) => S.ler(gravacao(nome)), TEATRO = S.lugar(gravacao('teatro'));

// ------------------------------------------------------------------------------------------------------------------- a mesa
// Uma pista tem o som direto, o que vai para a sala e o que só sai do alto-falante da TV
function pista(ini, fim) { const f = () => new Faixa(fim - ini); return { ini, fim, seco: f(), sala: f(), aparelho: f() }; }
function por(p, t, f, { sala = -3, aparelho = false }) { const em = t - p.ini; if (aparelho) p.aparelho.somar(f, 1, em); else { p.seco.somar(f, 1, em); p.sala.somar(f, db(sala), em); } }
const acerto = (som, alvo, gravada = alvo) => 1200 * Math.log2(nota(alvo) / S.altura(som, nota(gravada))); // quantos cents faltam para a nota pedida

/** Uma nota de arco ou de sopro, sustentada. gravada: a nota da gravação, quando está longe da pedida. nivel: o RMS do trecho firme, em dBFS. de: onde entrar na gravação. cents: a afinação no tempo */
function arco(p, t, nome, alvo, nivel, o) {
  const som = g(nome), base = acerto(som, alvo, o.gravada), firme = o.firme ?? [1, 3], v = db(nivel - S.rms(som, ...firme)), solta = o.solta ?? 0.12, fim = o.dur + solta * 5, f = new Faixa(fim);
  S.tocar(f, som, { de: o.de ?? 0, lado: o.lado, largura: o.largura, cents: (x) => base + (o.cents ? o.cents(x) : 0), env: (x) => v * s3(0, o.abre ?? 0.012, x) * (o.env ? o.env(x) : 1) * (x > o.dur ? Math.exp(-(x - o.dur) / solta) * s3(fim, fim - solta, x) : 1) });
  por(p, t, f, o);
}
/** Um golpe: arco curto, dedo na corda, harpa. O ataque dele cai em t. nivel: o pico, em dBFS */
function golpe(p, t, nome, alvo, nivel, o = {}) {
  const som = g(nome), bate = S.ataque(som, 0.3, 0, 1), de = Math.max(0, bate - 0.03), dur = o.dur ?? 1.4, f = new Faixa(dur), base = acerto(som, alvo) + (o.cents ?? 0);
  S.tocar(f, som, { de, lado: o.lado, cents: () => base, env: (x) => s3(0, 0.004, x) * s3(dur, dur - 0.15, x) }); const v = db(nivel) / f.pico(); f.ganho(() => v); por(p, t - (bate - de), f, { sala: -1, ...o });
}
/** Uma peça de aparelho, sem nota: o impacto, que está em `em` na gravação, cai em t. nivel: o pico, em dBFS */
function peca(p, t, nome, em, nivel, o = {}) {
  const som = g(nome), antes = Math.min(o.antes ?? 0.03, em), dur = o.dur ?? 0.5, f = new Faixa(antes + dur);
  S.tocar(f, som, { de: em - antes, lado: o.lado, largura: o.largura }); for (const q of [0.54, 1.31]) S.filtrar(f, 'alta', o.grave ?? 45, q); for (const q of [0.51, 0.6, 0.9, 2.56]) S.filtrar(f, 'baixa', o.agudo ?? 12000, q); // sem o apito do tubo, em 15,7 kHz
  f.ganho((x) => s3(0, 0.004, x) * s3(antes + dur, antes + (o.some ?? dur * 0.5), x)); const v = db(nivel) / f.pico(); f.ganho(() => v); por(p, t - antes, f, { sala: -8, ...o });
}
/** Um músico procurando a nota: sai de c0, chega perto de c1 em `dur` e nunca para de todo */
const procura = (c0, c1, dur, fase, anda = 4) => (x) => c1 + (c0 - c1) * Math.pow(1 - limita(x / dur), 2) + anda * (Math.sin(2 * Math.PI * 0.41 * x + fase) + 0.5 * Math.sin(2 * Math.PI * 1.13 * x + fase * 2.7));
/** Onde cada canal gira na gravação da TV Sharp, na ordem em que o clique do site os toca */
const CANAIS = [19.985, 21.6, 22.87, 24.11, 13.875, 16.85, 15.26], canal = (p, t, i, nivel, o) => peca(p, t, 'tv-sharp', CANAIS[i], nivel, { antes: 0.008, dur: 0.12, some: 0.02, grave: 100, agudo: 11000, sala: -5, ...o });

// ------------------------------------------------------------------------------------------------------- A: da carta ao silêncio
const A = pista(0, EMENDA + 1);
{ // a TV liga: o dedo encosta na chave, ela bate, a estática corre no vidro e o aparelho fica zunindo. Depois vem o tom da carta
  peca(A, T.liga, 'tv-sharp', 0.405, -8, { antes: 0.17, dur: T.vermelha - T.liga, some: T.vermelha - T.liga - 0.12, largura: 0.5, sala: -14 });
  peca(A, T.liga, 'tubo-liga', 0.21, -13, { dur: 0.6, some: 0.1, largura: 0.4, sala: -14 });
  const cai = T.solta - 0.86; // ao perder o sincronismo, o tom escorrega e some
  A.aparelho.somar(S.tom(new Faixa(1.4), { freq: (t) => 1000 * Math.pow(2, (-45 * s3(cai, cai + 0.24, t)) / 1200), env: (t) => db(-27) * s3(0, 0.12, t) * s3(cai + 0.26, cai + 0.05, t), segundo: 0.012 }), 1, 0.86);
  peca(A, T.solta + 0.01, 'tubo-desliga', 0.685, -25, { dur: 0.22, some: 0.05, aparelho: true });
  [[2.04, 0.5], [2.1, 0.56], [2.15, 0.69]].forEach(([t, em]) => peca(A, t, 'tv-sharp', em, -27, { antes: 0.01, dur: 0.07, some: 0.02, grave: 200, aparelho: true })); // o quadro rolando
}
{ // as três lâmpadas são três chaves, e com cada uma entra um naipe procurando a nota da TV, cada um no seu lugar errado
  const f = T.folego, ate = (t, fim) => fim - t;
  peca(A, T.vermelha, 'rotativa-1', S.ataque(g('rotativa-1'), 0.35), -13, { dur: 0.7, lado: -0.45, sala: 0, grave: 38 });
  peca(A, T.verde, 'rotativa-2', S.ataque(g('rotativa-2'), 0.35), -7, { antes: 0.08, dur: 0.9, lado: 0.45, sala: 1, grave: 38 });
  peca(A, T.azul, 'tecla-6', S.ataque(g('tecla-6'), 0.35), 1, { antes: 0.05, dur: 0.5, sala: 2, grave: 38 });
  arco(A, 2.24, 'susvib_B1_v1_1', 'B2', -26, { de: 0.1, dur: ate(2.24, f + 0.02), lado: -0.45, cents: procura(-42, -11, 0.9, 0), solta: 0.07 });
  arco(A, 2.62, 'susvib_B1_v3_1', 'B2', -30, { dur: ate(2.62, f - 0.06), lado: -0.6, cents: procura(24, 5, 0.7, 1.4), solta: 0.05, abre: 0.05 });
  arco(A, 3.09, 'ViolaEns_susvib_B2_v2_1', 'B3', -27, { dur: ate(3.09, f + 0.1), lado: 0.4, cents: procura(-30, 9, 0.6, 2.2), solta: 0.08, abre: 0.05 });
  arco(A, 3.42, 'susvib_B3_v3_1', 'B4', -33, { dur: ate(3.42, f + 0.05), lado: -0.2, cents: procura(35, -7, 0.6, 0.6), solta: 0.06, abre: 0.06 });
  arco(A, 3.5, 'ViolaEns_susvib_B2_v1_1', 'B3', -32, { de: 0.15, dur: ate(3.5, f + 0.16), lado: 0.6, cents: procura(14, -6, 0.6, 4), solta: 0.07 });
  arco(A, 3.94, 'VlnEns_susVib_B2_v2', 'B3', -30, { de: 0.12, dur: ate(3.94, f), lado: 0.05, cents: procura(-38, 12, 0.45, 3), solta: 0.06, firme: [0.8, 3] });
  arco(A, 3.98, 'ViolaEns_susvib_B4_v2_1', 'B5', -34, { de: 0.08, dur: ate(3.98, f + 0.08), lado: 0.3, cents: procura(20, -9, 0.4, 1), solta: 0.05 });
  arco(A, 4.07, 'VlnEns_susVib_B4_v2', 'B5', -35, { de: 0.12, dur: ate(4.07, f + 0.13), lado: -0.1, cents: procura(-26, 14, 0.4, 5), solta: 0.05, firme: [0.8, 3] });
}
{ // o nome sem o acento, de volta dentro da TV: um sopro por canhão. A desafinação se fecha junto com as cores, e um contato assenta
  const q = T.quase, fecha = (c) => (x) => c * Math.pow(1 - limita(x / (T.fecha - q)), 1.4), o = { dur: T.desliga - q + 0.05, abre: 0.04, solta: 0.02, aparelho: true };
  arco(A, q, 'DCClar_susLong_As3_v2_rr1_sum', 'B4', -27, { ...o, de: 0.35, cents: fecha(-31) }); arco(A, q, 'Oboe_Sus_As3_v1_Main', 'B4', -27, { ...o, de: 0.3, cents: fecha(9) });
  arco(A, q, 'LDFlute_susNV_C5_v1_1', 'B5', -31, { ...o, de: 0.4, cents: fecha(27) }); arco(A, q, 'DCClar_susLong_As2_v2_rr1_sum', 'B3', -32, { ...o, de: 0.35, cents: fecha(-14) });
  peca(A, T.fecha, 'tubo-liga', 3.245, -15, { dur: 0.25, some: 0.05, aparelho: true });
}
/** O alto-falante de uma TV pequena: mono, sem grave nem agudo, com a ressonância da caixa. Os cortes vão e voltam no tempo, para não girar a
 *  fase: esta cópia soa junto com a original, e girada ela cancelava o si das violas bem na entrada do verde */
function aparelho(f) { f.largura(() => 0); for (let k = 0; k < 2; k++) { S.filtrar(f, 'alta', 268); S.filtrar(f, 'baixa', 4700); f.inverter(); } S.realce(f, 1150, 5, 1.3); S.realce(f, 2700, 2.5, 1.6); const p = f.pico() || 1; f.ganho(() => 0.8 / p); S.saturar(f, 1.4); return f.ganho(() => p / 0.8); }
/** Junta a pista. fora(t): de 0, tudo dentro do alto-falante da TV, a 1, tudo na sala */
function juntar(p, fora) {
  const m = p.seco.somar(S.sala(p.sala, TEATRO)); if (!fora) return m;
  const tv = aparelho(m.copia()).ganho((t) => Math.sqrt(1 - fora(t)) * 1.25); return m.ganho((t) => Math.sqrt(fora(t))).somar(tv).somar(aparelho(p.aparelho));
}
// O móvel da TV está na sala desde o começo; a orquestra nasce dentro do alto-falante e sai dele enquanto a janela 4:3 se abre
const parteA = juntar(A, pontos([2.17, 1], [2.2, 0.12], [3.05, 0.4], [3.9, 0.85], [4.6, 1]));
parteA.ganho((t) => db(-3) * s3(T.desliga + 0.006, T.desliga, t));
{ // a TV desliga: a chave corta tudo no meio da nota, e a estática morre no vidro
  const D = pista(0, EMENDA + 1); peca(D, T.desliga, 'tv-sharp', 28.35, -10, { antes: 0.02, dur: 0.24, some: 0.1, largura: 0.5, sala: -16 }); peca(D, T.desliga + 0.01, 'tubo-desliga', 0.012, -22, { antes: 0.01, dur: 0.16, some: 0.05, sala: -16 });
  parteA.somar(juntar(D).ganho((t) => s3(6.29, 6.18, t)));
}

// ------------------------------------------------------------------------------------------------- B: o fio de luz, a trava, o descanso
const B = pista(EMENDA, FIM + 0.6), SPIC = { vermelho: ['spic_B1_v2_RR', 'B2', 'spic_B3_v2_RR', 'B4'], verde: ['Violas_spic_B2_v2_rr', 'B3', 'Violas_spic_B4_v2_rr', 'B5'], azul: ['VlnEns_Spic_B4_v2_rr', 'B5', 'VlnEns_Spic_B2_v2_rr', 'B3'] };
const COR = [['vermelho', 'verde', 'azul'], ['vermelho', 'verde'], ['verde', 'azul'], ['verde'], ['vermelho', 'azul'], ['vermelho'], ['azul']]; // do branco ao azul
{ const t = T.trava, d = t - T.feixe;
  // o fio: um violino sozinho, com o arco já andando, pega o tom da TV e vai com a luz até o acento
  arco(B, T.feixe, 'LLVln_ArcoVib_C6_p', 'B5', -25, { de: 0.3, dur: d + 0.3, abre: 0.02, largura: 0.5, sala: -9, lado: (x) => -0.8 + 1.1 * Math.pow(limita(x / d), 1.7), env: (x) => db(-12 * (1 - limita(x / d))) });
  // o acento: o primeiro ataque da peça, a orquestra inteira na mesma nota
  for (const [nome, alvo, nivel, lado, dur] of [['spic_B1_v2_RR1', 'B2', -3, -0.25], ['spic_B3_v2_RR1', 'B4', -6, -0.1], ['Violas_spic_B2_v2_rr1', 'B3', -5, 0.15], ['Violas_spic_B4_v2_rr1', 'B5', -9, 0.2], ['VlnEns_Spic_B2_v2_rr1', 'B3', -7, 0], ['VlnEns_Spic_B4_v2_rr1', 'B5', -8, 0.05], ['pizzT_B1_v2_RR1', 'B2', -4, -0.2, 2.5], ['pizzT_B3_v2_RR1', 'B4', -9, -0.15], ['KSHarp_B3_mf', 'B3', -7, 0.05, 4], ['KSHarp_B5_mf', 'B5', -12, 0.15, 3]]) golpe(B, t, nome, alvo, nivel, { lado, dur });
  // os arcos longos ficam por baixo do golpe e só crescem depois que as sete barras saíram: por cima deles, nem o ataque nem as barras se ouvem
  const cai = (x) => db(-14 + 8 * s3(0.42, 0.8, x) - 5 * s3(0.8, 1.7, x)), o = { abre: 0.02, firme: [0.3, 2.2], env: cai };
  arco(B, t - 0.02, 'BKCtbss_SusNV_As0_v3_rr1', 'B1', -19, { ...o, dur: 9.15 - t, solta: 0.2, sala: -6 });
  [[['susvib_B1_v3_1', 'B2', -17], ['susvib_B3_v3_1', 'B4', -22]], [['ViolaEns_susvib_B2_v2_1', 'B3', -19], ['ViolaEns_susvib_B4_v2_1', 'B5', -25, 0.1]], [['VlnEns_susVib_B2_v2', 'B3', -22, 0.1], ['VlnEns_susVib_B4_v2', 'B5', -24, 0.1]]].forEach((naipe, c) => // param do azul ao vermelho
    naipe.forEach(([nome, alvo, nivel, de = 0], k) => arco(B, t - 0.03, nome, alvo, nivel, { ...o, de, dur: [9.05, 8.65, 8.2][c] - t + k * 0.09, lado: [-0.3, 0.2, 0.05][c], solta: [0.16, 0.14, 0.12][c], cents: procura([-6, 4, 7][c], 0, 0.5, c + k, 1.5) })));
  // as sete barras: um canal gira em cada uma, e quem toca é a soma dos naipes que dá aquela cor
  for (let i = 0; i < 7; i++) {
    const lado = -0.2 + 0.16 * i; canal(B, t + i * PASSO, i, -5 - i * 0.5 + [0, 1, 4, 0, 0, 0, 1][i], { lado });
    if (i) COR[i].forEach((cor, j) => { const [n0, a0, n1, a1] = SPIC[cor], par = i % 2 === 1; golpe(B, t + i * PASSO + j * 0.004, (par ? n0 : n1) + [1, 2, 2, 1, 1, 2, 2][i], par ? a0 : a1, -8 - i * 0.4 - (COR[i].length - 1) * 2, { lado, cents: (acaso() - 0.5) * 14, dur: 0.3, sala: -6 }); }); // a tomada muda para nenhuma voltar em menos de 0,2 s
  }
  // o descanso: um violino só segura a nota, troca o arco uma vez, e deixa a sala vazia
  arco(B, 8.75, 'LLVln_ArcoVib_C5_p', 'B4', -35, { de: 0.25, dur: 3.1, abre: 0.9, solta: 0.09, lado: 0.12, largura: 0.7, sala: -2, env: (x) => 1 - 0.45 * s3(1.6, 3.1, x) });
  arco(B, 11.8, 'LLVln_ArcoVib_C5_p', 'B4', -39, { de: 0.3, dur: 1.85, abre: 0.08, solta: 0.3, lado: 0.12, largura: 0.7, sala: -1, env: (x) => 1 - 0.8 * s3(0.6, 1.85, x) });
}
const parteB = juntar(B); parteB.ganho((t) => s3(FIM, FIM - 1.4, t + EMENDA));

// ------------------------------------------------------------------------------------------------------------------------ a saída
// As sete barras de volta, do azul ao branco e cada vez mais juntas, e na luz cheia o chão muda: o mi, no contrabaixo
const DS = 4.2, X = pista(0, DS + 0.4);
{ const HORA = [0.72, 0.65, 0.57, 0.47, 0.345, 0.19, 0.02].map((t) => (t * SAIDA) / 0.72), abre = (i) => (i & 1 ? -1 : 1) * 0.75 * (1 - HORA[i] / SAIDA);
  for (let i = 5; i > 0; i--) { canal(X, HORA[i], i, i === 5 ? -16 : -12 + (5 - i) * 0.8, { lado: abre(i) }); COR[i].forEach((cor, j) => { const [n0, a0, n1, a1] = SPIC[cor], par = i % 2 === 1; golpe(X, HORA[i] + j * 0.004, (par ? n0 : n1) + [0, 2, 2, 1, 1, 1][i], par ? a0 : a1, -21 + (5 - i) * 1.7 - (COR[i].length - 1) * 2, { lado: abre(i), cents: (acaso() - 0.5) * 12, dur: 1.1 }); }); }
  [['susvib_B1_v3_1', 'B2', -20, 0, -0.3], ['ViolaEns_susvib_B2_v2_1', 'B3', -20, 0, 0.3], ['susvib_B3_v3_1', 'B4', -24, 0, -0.1], ['VlnEns_susVib_B2_v2', 'B3', -24, 0.12, 0.1], ['ViolaEns_susvib_B4_v2_1', 'B5', -27, 0.08, 0.35], ['VlnEns_susVib_B4_v2', 'B5', -27, 0.12, -0.2]].forEach(([nome, alvo, nivel, de, lado], k) => { const t = HORA[Math.max(1, 5 - k)];
    arco(X, t, nome, alvo, nivel, { de, lado, dur: 1.5 - t + k * 0.03, abre: 0.03, solta: 0.13, firme: [0.3, 2.2], env: (x) => db(-7 * (1 - limita((x + t) / SAIDA))) * (1 - 0.5 * s3(SAIDA, 1.5, x + t)) }); });
  for (const [nome, alvo, nivel, lado, dur] of [['BKCtbss_Pizz_E0_v3_rr1', 'E1', -8, 0, 3], ['BKCtbss_Pizz_E1_v3_rr1', 'E2', -10, 0.05, 2.4], ['spic_B1_v2_RR1', 'B2', -12, -0.2], ['Violas_spic_B2_v2_rr1', 'B3', -13, 0.2], ['spic_B3_v2_RR1', 'B4', -14, 0]]) golpe(X, SAIDA, nome, alvo, nivel, { lado, dur }); canal(X, SAIDA, 0, -8, {});
  arco(X, SAIDA - 0.03, 'BKCtbss_SusNV_As0_v3_rr1', 'E1', -17, { gravada: 'A#1', de: 0.3, dur: 1.3, abre: 0.02, solta: 0.25, firme: [0.3, 2.2], sala: -6, env: (x) => 1 - 0.6 * s3(0.2, 1.3, x) }); // as gravações do mi têm pouco grave: o si bemol grave, mais lento e já com o arco andando, dá o peso
  for (const [nome, alvo, nivel, lado, de] of [['BKCtbss_SusNV_E0_v3_rr1', 'E1', -20, 0, 0.02], ['BKCtbss_SusNV_E1_v3_rr1', 'E2', -21, 0.1, 0.02], ['susvib_E1_v3_1', 'E2', -18, -0.25, 0]]) arco(X, SAIDA - 0.03, nome, alvo, nivel, { de, lado, dur: 1.25, abre: 0.02, solta: 0.22, firme: [0.3, 2.2], env: (x) => 1 - 0.6 * s3(0.2, 1.25, x) });
}
const parteS = juntar(X); parteS.ganho((t) => s3(DS - 0.05, 2.6, t));

// -------------------------------------------------------------------------------------------------------------------- acabamento
// Sem compressor: a distância entre o silêncio e a trava é a obra. O mesmo ganho nas duas partes, e um sopro de sala que passa por cima da emenda
const trecho = (f, a, b) => { const r = new Faixa(b - a); r.somar(f, 1, -a); return r; }, junta = new Faixa(FIM + 0.02);
junta.somar(parteA.ganho((t) => s3(EMENDA + 0.02, EMENDA, t))).somar(parteB, 1, EMENDA);
function acabar(f, alvo, teto) { S.filtrar(f, 'alta', 30); S.graveMono(f, 110); S.filtrar(f, 'baixa', 16000); const v = db(alvo - S.volume(f).maximo); f.ganho(() => v); return S.limitador(f, teto); }
const seg1 = acabar(junta, -11.5, -1.8), seg2 = acabar(parteS, -14, -2.5);
// a chave da TV vem sozinha no começo do arquivo da saída, porque responde ao clique; a música vem depois dela, em MUSICA segundos, e segue a imagem
const MUSICA = 0.4, chave = pista(0, 0.4); peca(chave, 0.008, 'tv-sharp', 0.405, -15, { antes: 0.006, dur: 0.3, some: 0.1, grave: 90, agudo: 11000, largura: 0.5, sala: -10 });
const parteC = juntar(chave); { const folga = new Faixa(0.8).somar(parteC, 1, 0.2), v = db(-24.5 - S.volume(folga).maximo); parteC.ganho((t) => v * s3(0.35, 0.28, t)); }
const arquivoS = new Faixa(MUSICA + DS).somar(parteC).somar(parteS, 1, MUSICA);
{ const ar = new Faixa(FIM + 0.02); for (const c of [ar.L, ar.R]) { let y = 0; for (let i = 0; i < ar.n; i++) { y += 0.05 * (acaso() * 2 - 1 - y); c[i] = y; } } const v = db(FUNDO) / Math.sqrt(ar.L.reduce((s, x) => s + x * x, 0) / ar.n); junta.somar(ar.ganho((t) => v * s3(0, 0.02, t) * s3(FIM, FIM - 0.3, t))); }

// ---------------------------------------------------------------------------------------------------------------------- conferência
const V = S.volume(junta), VS = S.volume(parteS), f1 = (x) => x.toFixed(1), falhas = [], quero = (ok, texto) => { console.log(`${ok ? 'ok   ' : 'FALHA'} ${texto}`); if (!ok) falhas.push(texto); };
if (process.argv.includes('--curva')) for (const [f, v, fim] of [[junta, V, FIM], [parteS, VS, DS]]) for (let t = 0; t < fim - 0.2; t += 0.2) console.log(`${t.toFixed(1).padStart(5)} ${f1(v.em(t, t + 0.2)).padStart(6)} ${'#'.repeat(Math.max(0, Math.round((v.em(t, t + 0.2) + 60) / 1.2)))}`);
console.log(`trilha: ${f1(V.integrado)} LUFS, momentâneo até ${f1(V.maximo)}, pico real ${f1(S.picoReal(junta))} dBTP, limitador ${f1(seg1)} dB; saída: momentâneo até ${f1(VS.maximo)}, pico real ${f1(S.picoReal(parteS))}, limitador ${f1(seg2)} dB`);
quero(seg1 > -2 && seg2 > -2, 'o limitador quase não trabalha');
{ const a = V.em(6.3, 6.56), b = V.em(6.62, 6.86); quero(a < -52 && b < -52, `silêncio antes do fio: ${f1(a)} e ${f1(b)} LUFS`); }
// a trava é o maior momento da trilha, também onde o grave não chega (notebook e celular, com corte em 200 Hz)
for (const [onde, x, min] of [['em caixa grande', junta, 7], ['em alto-falante pequeno', S.filtrar(S.filtrar(junta.copia(), 'alta', 200), 'alta', 200), 6]]) { const v = S.volume(x), d = v.em(T.trava, T.trava + 0.4) - S.volume(trecho(x, 0, EMENDA)).maximo; quero(d >= min, `${onde}, a trava fica ${f1(d)} LU acima de tudo o que veio antes`); }
{ const m = S.volume(junta.copia().largura(() => 0)), d = V.em(7.3, 7.7) - m.em(7.3, 7.7); quero(d <= 2, `em mono a trava perde ${f1(d)} LU`); }
{ // a convergência: com as cores juntas, quase tudo o que soa perto de 500 Hz está em 500 Hz; antes, está espalhado
  const perto = (a, b) => S.parcial(junta, 500, a, b) - Math.max(S.parcial(junta, 491, a, b), S.parcial(junta, 509, a, b)); const antes = perto(T.quase, T.quase + 0.2), depois = perto(T.fecha + 0.02, T.desliga - 0.02); quero(depois > 12 && depois > antes + 6, `os sopros se juntam: ${f1(antes)} dB antes, ${f1(depois)} dB depois`); }
{ const mi = (f, a, b) => S.parcial(f, nota('E2'), a, b), antes = Math.max(mi(junta, 2.3, 4.7), mi(junta, 7.4, 9)), sai = mi(parteS, SAIDA, SAIDA + 0.8); quero(sai > antes + 15, `o mi só chega na saída: ${f1(antes)} dBFS antes, ${f1(sai)} no ENTRAR`); }
{ const [x, y] = [S.volume(trecho(parteS, 0, 0.6)).maximo, VS.em(SAIDA, SAIDA + 0.4)]; quero(y > x + 5, `na saída, a luz cheia fica ${f1(y - x)} LU acima da subida`); }

{ // o acento ataca: em 40 ms já está perto do máximo. E cada giro de canal se ouve por cima da orquestra
  const forca = (f, t, dur) => { let e = 0; const a = Math.round(t * S.TAXA), n = Math.round(dur * S.TAXA); for (let i = a; i < a + n; i++) e += f.L[i] ** 2 + f.R[i] ** 2; return 10 * Math.log10(e / n / 2 + 1e-12); };
  let maior = -99; for (let t = T.trava; t < T.trava + 0.6; t += 0.02) maior = Math.max(maior, forca(junta, t, 0.02)); const ja = Math.max(forca(junta, T.trava, 0.02), forca(junta, T.trava + 0.02, 0.02)); quero(ja > maior - 4, `o acento ataca: em 40 ms está a ${f1(maior - ja)} dB do máximo`);
  const fino = S.filtrar(S.filtrar(junta.copia(), 'alta', 2500), 'baixa', 8000), sobe = Array.from({ length: 6 }, (_, k) => { const t = T.trava + (k + 1) * PASSO; return forca(fino, t - 0.002, 0.02) - forca(fino, t - 0.028, 0.02); }); quero(Math.min(...sobe) > 1.5, `os giros das barras se ouvem: ${sobe.map(f1).join(', ')} dB acima do instante anterior`);
}

// ------------------------------------------------------------------------------------------------------------------------- arquivos
if (falhas.length) { console.error(`${falhas.length} conferências falharam; nada foi gravado`); if (!process.env.TRILHA) process.exit(1); process.exitCode = 1; }
fs.mkdirSync(path.join(ROOT, 'public/assets/audio'), { recursive: true });
const arquivos = { 'trilha-a': trecho(junta, 0, EMENDA + 0.02), 'trilha-b': trecho(junta, EMENDA, FIM), 'trilha-saida': arquivoS }, pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'trilha-'));
try {
  if (process.env.TRILHA) { fs.mkdirSync(process.env.TRILHA, { recursive: true }); fs.writeFileSync(path.join(process.env.TRILHA, 'inteira.wav'), S.wav(junta, { sobra: 0 })); }
  for (const [nome, f] of Object.entries(arquivos)) {
    const matriz = path.join(process.env.TRILHA || pasta, nome + '.wav'), mp3 = path.join(pasta, nome + '.mp3'); fs.writeFileSync(matriz, S.wav(f)); if (process.argv.includes('--wav') || falhas.length) continue;
    const info = codificar(matriz, mp3, { taxa: S.TAXA, kbps: 160, canais: 2, segundos: f.n / S.TAXA + 0.4 });
    fs.copyFileSync(mp3, path.join(ROOT, 'public/assets/audio', nome + '.mp3')); console.log(`${nome}.mp3: ${info.segundos.toFixed(2)} s, ${(fs.statSync(mp3).size / 1024).toFixed(0)} KB`);
  }
} finally { fs.rmSync(pasta, { recursive: true, force: true }); }
