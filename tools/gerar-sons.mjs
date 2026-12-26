// Monta os sons de interface em public/assets/audio/ a partir de gravações de televisores e de chaves de verdade. Nada aqui é sintetizado.
//   seletor.mp3      o clique nos botões de ação (EXPLORAR, FECHAR, VOLTAR): o seletor de canais de uma TV portátil Sharp dos anos 70
//                    andando uma posição. São sete giros da mesma gravação, um para cada barra da carta, tocados em ordem.
//   menu-abre.mp3    abrir o menu, a leitura ou o painel de um filme: a tecla do painel de uma TV analógica, apertada. Três tomadas.
//   menu-fecha.mp3   fechar: a mesma tecla, solta. Três tomadas.
//   chave.mp3        COM SOM e SEM SOM: a chave de força da mesma TV Sharp, ligando e desligando.
// Passar o ponteiro não faz som: era o mais repetido e o único que não respondia a uma ação.
// Cada arquivo traz as tomadas em fila. local-som.js toca uma por vez: a quantidade de tomadas em SOM e o PASSO_MS dele têm
// de ser os que este gerador imprime no fim.
// Origem, autor e licença de cada gravação: tools/lib/fontes-som.json. Os arquivos ficam em reference/sons/fontes/ (fora do git);
// node tools/fontes-som.mjs confere quais estão lá e baixa os que não pedem conta. As tomadas prontas, em WAV, ficam em reference/sons/.
//   node tools/gerar-sons.mjs           recorta, confere e grava as matrizes e os MP3
//   node tools/gerar-sons.mjs --wav     só as matrizes
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as S from './lib/mesa.mjs';
import { codificar } from './lib/mp3.mjs';
import { gravacao } from './fontes-som.mjs';
const { Faixa, db, s3 } = S;

const ROOT = path.resolve(import.meta.dirname, '..'), MATRIZES = path.join(ROOT, 'reference/sons'), SAIDA = path.join(ROOT, 'public/assets/audio');
const PASSO = 0.5;         // de quanto em quanto tempo começa uma tomada dentro do arquivo
const ANTES = 0.006;       // o que se ouve antes do impacto: a peça já cedendo. Mais que isto vira atraso no dedo
const VOLUME = -24;        // volume percebido de toda tomada no arquivo (momentâneo, em LUFS): nenhuma salta mais que as outras
const TEATRO = S.lugar(gravacao('teatro'), { some: [0.12, 0.3] }); // só as primeiras reflexões da mesma sala da abertura

// peso: quanto o corpo grave é aliviado, em dB. morre: em quanto tempo caem o grave, o meio e o agudo, porque a TV Sharp estava ligada e o
// chiado dela não pode sobrar depois da peça. estalo: o contato de uma tecla gravada em silêncio, por cima do giro, uma tecla para cada um.
// em: onde a peça bate, em segundos da gravação. dur: até onde vai a tomada. grave: o corte embaixo, em Hz
const SONS = {
  seletor: { fonte: 'tv-sharp', dur: 0.24, some: 0.1, grave: 100, peso: -16, agudo: 11000, sala: -5, morre: [0.06, 0.028, 0.011], estalo: -6, em: [19.985, 21.6, 22.87, 24.11, 13.875, 16.85, 15.26] },
  'menu-abre': { fonte: 'teclas-tv', dur: 0.4, some: 0.3, grave: 85, agudo: 15000, sala: -6, em: [0.35, 2.385, 4.37] },
  'menu-fecha': { fonte: 'teclas-tv', dur: 0.2, some: 0.09, grave: 95, agudo: 15000, sala: -9, em: [1.39, 3.39, 5.43] },
  chave: { fonte: 'tv-sharp', dur: 0.3, some: 0.12, grave: 90, agudo: 11000, sala: -9, morre: [0.09, 0.06, 0.04], em: [0.405, 28.35] },
};

const ESTALOS = ['tecla-1', 'tecla-2', 'tecla-3', 'rotativa-1', 'tecla-4', 'tecla-5', 'rotativa-2'];
function tomada(som, em) {
  // primeiro limpa um trecho largo, e só nele procura o impacto: com o apito do tubo e o ronco da rede por cima, a procura se engana
  const g = S.ler(gravacao(som.fonte)), INI = Math.min(em, 0.15), bruto = S.tocar(new Faixa(INI + 0.75), g, { de: em - INI });
  for (const q of [0.54, 1.31]) S.filtrar(bruto, 'alta', som.grave, q); // 24 dB por oitava: some o ronco da sala, fica o corpo do móvel
  for (const q of [0.51, 0.6, 0.9, 2.56]) S.filtrar(bruto, 'baixa', som.agudo, q); // 48 dB por oitava: o apito do tubo, em 15,7 kHz
  if (som.peso) bruto.somar(S.filtrar(bruto.copia(), 'baixa', 330, 0.6), db(som.peso) - 1); // alivia o corpo grave, que num notebook nem existe e numa caixa grande engole o estalo
  const i0 = Math.round(Math.max(0, INI - 0.04) * S.TAXA), i1 = Math.round((INI + 0.05) * S.TAXA), alto = (i) => Math.max(Math.abs(bruto.L[i]), Math.abs(bruto.R[i])); let p = 0, k = i0; for (let i = i0; i < i1; i++) p = Math.max(p, alto(i)); while (alto(k) < p * 0.35) k++;
  const bate = k / S.TAXA, forca = (de, ate) => { let e = 0, n = 0; for (let i = Math.max(0, Math.round(de * S.TAXA)); i < Math.round(ate * S.TAXA); i++, n++) e += bruto.L[i] ** 2 + bruto.R[i] ** 2; return 10 * Math.log10(e / Math.max(1, n) + 1e-12); };
  const f = new Faixa(PASSO - 0.05).somar(bruto, 1, ANTES - bate);
  if (som.morre) {
    const cai = (tau) => (t) => (t < ANTES + 0.012 ? 1 : Math.exp(-(t - ANTES - 0.012) / tau)), baixo = S.filtrar(f.copia(), 'baixa', 450, 0.5), alto2 = S.filtrar(f.copia(), 'alta', 2200, 0.5), meio = f.copia().somar(baixo, -1).somar(alto2, -1);
    f.ganho(() => 0).somar(baixo.ganho(cai(som.morre[0]))).somar(meio.ganho(cai(som.morre[1]))).somar(alto2.ganho(cai(som.morre[2])));
  }
  if (som.estalo) {
    const t = S.ler(gravacao(ESTALOS[som.em.indexOf(em)])), contato = S.tocar(new Faixa(0.12), t, { de: S.ataque(t, 0.35) - ANTES, env: (x) => s3(0, 0.003, x) * s3(0.11, 0.03, x) }); S.filtrar(contato, 'alta', 1400); S.filtrar(contato, 'alta', 900);
    f.somar(contato, (f.pico() / contato.pico()) * db(som.estalo));
  }
  f.ganho((t) => s3(0, 0.003, t) * s3(som.dur, som.some, t));
  f.largura(() => 0.6).somar(S.sala(f, TEATRO), db(som.sala)); f.ganho((t) => s3(f.n / S.TAXA, f.n / S.TAXA - 0.06, t));
  const v = db(VOLUME - S.volume(new Faixa(0.8).somar(f, 1, 0.2)).maximo); f.ganho(() => v);
  return { f, sobra: forca(bate, bate + 0.03) - forca(bate - 0.09, bate - 0.025) }; // quanto a peça fica acima do fundo da gravação
}
/** em quantas faixas de 25 Hz cabem 80% da energia: um bipe cabe em duas ou três, uma peça batendo ocupa muitas. Os quatro sons
 *  sintetizados que estes substituíram davam 1, 2, 1 e 10 */
function riqueza(f) { const e = []; for (let hz = 75; hz < 12000; hz += 25) e.push(db(S.parcial(f, hz, 0, 0.2)) ** 2); const tudo = e.reduce((x, y) => x + y, 0); e.sort((x, y) => y - x); let s = 0, n = 0; while (s < 0.8 * tudo) s += e[n++]; return n; }
/** o quanto duas tomadas são a mesma: a maior correlação entre elas, com até 2 ms de folga */
function iguais(a, b) { let m = 0; const n = Math.round(0.12 * S.TAXA); for (let d = -96; d <= 96; d += 2) { let s = 0, x = 0, y = 0; for (let i = 100; i < n; i++) { const p = a.L[i], q = b.L[i + d]; s += p * q; x += p * p; y += q * q; } m = Math.max(m, Math.abs(s) / Math.sqrt(x * y)); } return m; }

const falhas = [], quero = (ok, texto) => { console.log(`${ok ? 'ok   ' : 'FALHA'} ${texto}`); if (!ok) falhas.push(texto); }, prontos = {}, f1 = (x) => x.toFixed(1);
for (const [nome, som] of Object.entries(SONS)) {
  const T = som.em.map((em) => tomada(som, em)), fila = new Faixa(PASSO * T.length); T.forEach(({ f }, i) => fila.somar(f, 1, i * PASSO));
  const picos = T.map(({ f }) => 20 * Math.log10(f.pico())), chega = T.map(({ f }) => { const p = f.pico(); let i = 0; while (Math.abs(f.L[i]) < p * 0.3 && Math.abs(f.R[i]) < p * 0.3) i++; return (1000 * i) / S.TAXA; });
  console.log(`${nome}: ${T.length} tomadas, pico ${picos.map(f1).join(' ')} dBFS, impacto em ${chega.map(f1).join(' ')} ms, acima do fundo ${T.map((t) => t.sobra.toFixed(0)).join(' ')} dB`);
  quero(Math.max(...picos) < -1, `${nome}: nenhum pico passa de -1 dBFS`);
  quero(Math.max(...chega) <= 12, `${nome}: o impacto chega em até 12 ms`);
  const rica = Math.min(...T.map(({ f }) => riqueza(f))); quero(rica >= 11, `${nome}: nenhuma tomada é um bipe (80% da energia ocupa ${rica} faixas de 25 Hz ou mais)`);
  const perde = Math.max(...T.map(({ f }) => { const m = (x) => S.volume(new Faixa(0.8).somar(x, 1, 0.2)).maximo; return m(f) - m(S.filtrar(S.filtrar(f.copia(), 'alta', 250), 'alta', 250)); })); quero(perde <= 4, `${nome}: num alto-falante de notebook perde ${f1(perde)} LU`);
  let par = 0; for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) par = Math.max(par, iguais(T[i].f, T[j].f)); quero(par < 0.9, `${nome}: as tomadas são diferentes entre si (semelhança máxima ${par.toFixed(2)})`);
  prontos[nome] = { fila, tomadas: T.length };
}
if (falhas.length) { console.error(`${falhas.length} conferências falharam; nada foi gravado`); process.exit(1); }

for (const p of [MATRIZES, SAIDA]) fs.mkdirSync(p, { recursive: true });
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sons-'));
try {
  for (const [nome, { fila }] of Object.entries(prontos)) {
    fs.writeFileSync(path.join(MATRIZES, `${nome}.wav`), S.wav(fila, { sobra: 0, canais: 1 })); if (process.argv.includes('--wav')) continue;
    const w = path.join(pasta, `${nome}.wav`), mp3 = path.join(pasta, `${nome}.mp3`); fs.writeFileSync(w, S.wav(fila, { canais: 1 }));
    const info = codificar(w, mp3, { taxa: S.TAXA, kbps: 128, canais: 1, segundos: fila.n / S.TAXA + 0.4 });
    fs.copyFileSync(mp3, path.join(SAIDA, `${nome}.mp3`)); console.log(`${nome}.mp3: ${info.segundos.toFixed(2)} s, ${(fs.statSync(mp3).size / 1024).toFixed(0)} KB`);
  }
} finally { fs.rmSync(pasta, { recursive: true, force: true }); }
console.log(`para local-som.js: ${Object.entries(prontos).map(([n, p]) => `${n} ${p.tomadas}`).join(', ')}, uma a cada ${PASSO} s`);
