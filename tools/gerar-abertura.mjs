// Gera as máscaras do nome que a abertura recorta na luz (public/assets/js/local-abertura-cena.js), a partir de PRELOADER.nome em
// src/data/home.ts e da fonte do tema. Uma por formato:
//   larga: duas linhas centralizadas, para a tela deitada;
//   alta: três linhas da mesma largura, como um cartaz, para o celular em pé. As duas de baixo crescem até a largura da primeira e
//   perdem peso, para a haste das letras continuar com a mesma espessura.
// Canal vermelho: o nome sem o acento do Á; canal verde: só o acento, que a cena abre no clímax. O azul fica vazio.
//   npm run abertura   (ou node tools/gerar-abertura.mjs [--canal=msedge])
// Rode de novo se o nome ou a fonte mudarem. Os quatro cantos do acento saem no fim, em fração da máscara: a câmera mergulha por ele
// na saída, então a cena o desenha por fórmula. O comando reprova se FORMATOS, no arquivo da cena, estiver com outros valores.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { FORMATOS } from './lib/abertura.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const CANAL = (process.argv.find((a) => a.startsWith('--canal=')) || '--canal=msedge').split('=')[1];
const CORPO = 320; // px da primeira linha no navegador, antes de reduzir
const MARGEM = 0.025; // em volta do nome, em fração da largura: a penumbra da lâmpada lê um pouco fora da letra
const FOLGA_RA = 0.045; // em, entre o R e o Á: sem ela a perna do R encosta no pé do Á quando a luz vaza
const ACENTUADA = 'Á', LISA = 'A';

const dados = fs.readFileSync(path.join(ROOT, 'src/data/home.ts'), 'utf8');
const lista = dados.match(/\bnome:\s*\[([^\]]+)\]/);
if (!lista) throw new Error('PRELOADER.nome não encontrado em src/data/home.ts');
const [a, b, c] = [...lista[1].matchAll(/'([^']+)'/g)].map((m) => m[1].toLocaleUpperCase('pt-BR'));
if (!c || !c.includes(ACENTUADA)) throw new Error(`a abertura conta com três partes e com o ${ACENTUADA} na última: ${lista[1]}`);
const fonte = fs.readFileSync(path.join(ROOT, 'public/assets/fonts/tema/archivo-latin-wdth-normal.woff2')).toString('base64');

const navegador = await chromium.launch({ channel: CANAL, headless: true });
const pagina = await navegador.newPage({ viewport: { width: 2600, height: 1500 } });
await pagina.setContent(`<style>@font-face{font-family:Nome;src:url(data:font/woff2;base64,${fonte});font-weight:100 900;font-stretch:62% 125%}
  body{margin:0;background:#000;color:#fff}div{position:absolute;white-space:pre;line-height:1;font-family:Nome;font-stretch:77%;font-kerning:none}</style>`);
if (!(await pagina.evaluate((c) => document.fonts.load(`800 ${c}px Nome`).then((f) => f.length > 0), CORPO))) throw new Error('a fonte do tema não carregou');
/** Fotografa linhas soltas: { texto, x, y, corpo, peso } em px. */
async function fotografar(linhas) {
  await pagina.evaluate(([linhas, folga]) => {
    document.body.replaceChildren(...linhas.map(({ texto, x, y, corpo, peso }) => {
      const d = document.createElement('div');
      Object.assign(d.style, { left: `${x}px`, top: `${y}px`, fontSize: `${corpo}px`, fontWeight: peso });
      for (const parte of texto.split(/(R(?=[AÁ]))/)) {
        const s = document.createElement('span');
        s.textContent = parte;
        if (parte === 'R') s.style.letterSpacing = `${folga}em`;
        d.append(s);
      }
      return d;
    }));
    return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  }, [linhas, FOLGA_RA]);
  const { data, info } = await sharp(await pagina.screenshot()).greyscale().raw().toBuffer({ resolveWithObject: true });
  return { px: data, w: info.width, h: info.height };
}
function tinta({ px, w, h }) {
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[y * w + x] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x0, x1, y0, y1, larg: x1 - x0 + 1 };
}
const lisa = (t) => t.replaceAll(ACENTUADA, LISA);
// a caixa de tinta de uma linha sozinha e o topo e a base das maiúsculas, em unidades do corpo
async function medirLinha(texto, peso) {
  const t = tinta(await fotografar([{ texto: lisa(texto), x: 100, y: 100, corpo: CORPO, peso }]));
  const m = tinta(await fotografar([{ texto: 'H', x: 100, y: 100, corpo: CORPO, peso }]));
  return { esq: (t.x0 - 100) / CORPO, larg: t.larg / CORPO, topo: (m.y0 - 100) / CORPO, alt: (m.y1 - m.y0 + 1) / CORPO };
}

async function compor(nome) {
  const X = 120, Y = 220;
  if (nome === 'larga') {
    const linhas = [{ texto: a, peso: 800 }, { texto: `${b} ${c}`, peso: 800 }], m = await Promise.resolve().then(async () => [await medirLinha(linhas[0].texto, 800), await medirLinha(linhas[1].texto, 800)]);
    const meio = X + (Math.max(...m.map((x) => x.larg)) * CORPO) / 2;
    return linhas.map((l, i) => ({ ...l, corpo: CORPO, x: meio - (m[i].larg * CORPO) / 2 - m[i].esq * CORPO, y: Y + i * CORPO }));
  }
  const PESO = 650, VAO = [0, 0.22, 0.35]; // entre as linhas, em unidades do corpo da primeira; o maior é o do acento
  const m = [await medirLinha(a, 800), await medirLinha(b, PESO), await medirLinha(c, PESO)];
  let y = Y;
  return [a, b, c].map((texto, i) => {
    const corpo = i ? (CORPO * m[0].larg) / m[i].larg : CORPO;
    y += VAO[i] * CORPO;
    const linha = { texto, corpo, peso: i ? PESO : 800, x: X - m[i].esq * corpo, y: y - m[i].topo * corpo };
    y += m[i].alt * corpo;
    return linha;
  });
}

// os quatro cantos do acento, que na Archivo tem o topo e a base horizontais: cada lado é uma reta pelas bordas de 50%
function cantos(px, L, A) {
  const v = (x, y) => px[(y * L + x) * 3 + 1], bordas = [];
  for (let y = 0; y < A; y++) {
    let esq = null, dir = null;
    for (let x = 1; x < L; x++) {
      const p = v(x - 1, y), q = v(x, y);
      if (esq === null && p < 128 && q >= 128) esq = x - 1 + (128 - p) / (q - p);
      if (p >= 128 && q < 128) dir = x - 1 + (p - 128) / (p - q);
    }
    if (esq !== null && dir !== null) bordas.push([y, esq, dir]);
  }
  const n = bordas.length, meio = bordas.slice(Math.round(n * 0.15), Math.round(n * 0.85)), yT = bordas[0][0] - 0.5, yB = bordas[n - 1][0] + 0.5;
  const reta = (k) => {
    const my = meio.reduce((s, p) => s + p[0], 0) / meio.length, mx = meio.reduce((s, p) => s + p[k], 0) / meio.length;
    const i = meio.reduce((s, p) => s + (p[0] - my) * (p[k] - mx), 0) / meio.reduce((s, p) => s + (p[0] - my) ** 2, 0);
    return (y) => mx + i * (y - my);
  };
  const e = reta(1), d = reta(2), f = (x) => (x + 0.5) / L;
  return { x: [f(e(yT)), f(d(yT)), f(d(yB)), f(e(yB))], y: [(yT + 0.5) / A, (yB + 0.5) / A] };
}

let certo = true;
for (const [nome, largura] of [['larga', 2048], ['alta', 1280]]) {
  const linhas = await compor(nome);
  const com = await fotografar(linhas), sem = await fotografar(linhas.map((l) => ({ ...l, texto: lisa(l.texto) })));
  const { w } = com;
  let { x0, x1, y0, y1 } = tinta(com);
  const m = Math.round((x1 - x0) * MARGEM);
  x0 -= m; x1 += m; y0 -= m; y1 += m;
  const L = x1 - x0 + 1, A = y1 - y0 + 1, rgb = Buffer.alloc(L * A * 3);
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const de = (y + y0) * w + x + x0, para = (y * L + x) * 3;
    rgb[para] = Math.min(sem.px[de], com.px[de]);
    rgb[para + 1] = Math.max(0, com.px[de] - sem.px[de]);
  }
  const destino = path.join(ROOT, `public/assets/img/site/abertura-${nome}.webp`);
  const r = await sharp(rgb, { raw: { width: L, height: A, channels: 3 } }).resize({ width: largura, kernel: 'lanczos3' }).webp({ lossless: true, effort: 6 }).toFile(destino);
  const medido = cantos(rgb, L, A), atual = FORMATOS[nome].acento, texto = (q) => `{ x: [${q.x.map((v) => v.toFixed(4)).join(', ')}], y: [${q.y.map((v) => v.toFixed(4)).join(', ')}] }`;
  const bate = !!atual.x && [...medido.x, ...medido.y].every((v, i) => Math.abs(v - [...atual.x, ...atual.y][i]) < 0.0006);
  certo &&= bate;
  console.log(`${bate ? 'ok   ' : 'FALHA'} ${path.relative(ROOT, destino)}  ${r.width}x${r.height}, ${(r.size / 1024).toFixed(1)} KB\n      acento medido ${texto(medido)}${bate ? '' : `\n      FORMATOS.${nome} usa ${atual.x ? texto(atual) : JSON.stringify(atual)}`}`);
  if (nome === 'alta') console.log(`      para a reserva em CSS (bloco 7 do tema), em relação ao corpo da primeira linha: ${linhas.map((l, i) => `${(l.corpo / CORPO).toFixed(3)} na altura ${((l.y - linhas[0].y) / CORPO).toFixed(3)}`).join(', ')}; largura ${((x1 - x0 + 1 - 2 * m) / CORPO).toFixed(3)}`);
}
await navegador.close();
if (!certo) process.exit(1);
