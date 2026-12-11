// Prévia da faixa do alto das páginas de sessão (imagens.topo), sem abrir o site, a partir dos arquivos que
// `npm run imagens` gerou em public/assets/img/sessoes/<slug>/.
//   node tools/previa-topo.mjs [regex-do-slug] [--saida=pasta]
// Grava topo-previa-N.jpg, com 8 sessões por folha, na pasta de saída (padrão: a pasta temporária do sistema).
//
// Simula o que o navegador desenha: object-fit cover centrado na caixa, o aumento de 1,2 vez e a subida de 10% do
// parallax do app.js com a página no alto. Sobra visível da caixa: x de 1/12 a 11/12 e y de 1/6 até o fim. Conferido
// contra o navegador em 10/12/2026: a 2000x825, com título de duas linhas, a faixa mostra as linhas 0,338 a 0,744 do
// recorte deitado, como aqui.
// A altura da faixa depende das linhas do título (linhasTitulo). Cada sessão é simulada nas faixas que ela tem, medidas
// no Edge em 10/12/2026 (BANDAS): janela de 2000x825 e de 1440x900, celular 390x844 e tablet 768x1024.
// As caixas cinza marcam o logo, o botão Programação e o ingresso, que ficam por cima da imagem no computador.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

// altura da faixa por linhas do título, em cada tela; a largura é a da janela
const BANDAS = {
  1: { 2000: 558, 1440: 633, 390: 655, 768: 787 },
  2: { 2000: 450, 1440: 525, 390: 601, 768: 709 },
  3: { 2000: 406, 1440: 481, 390: 548, 768: 631 },
  4: { 2000: 361, 1440: 436, 390: 495, 768: 553 },
};
const RAIZ = path.resolve(import.meta.dirname, '..');
const IMAGENS = path.join(RAIZ, 'public/assets/img/sessoes');
const args = process.argv.slice(2);
const saida = (args.find((a) => a.startsWith('--saida=')) || `--saida=${os.tmpdir()}`).slice(8);
const filtro = args.find((a) => !a.startsWith('--'));
const re = filtro ? new RegExp(filtro) : null;
const slugs = fs
  .readdirSync(path.join(RAIZ, 'src/data/sessoes'))
  .filter((f) => f.endsWith('.json') && !f.startsWith('_'))
  .map((f) => f.slice(0, -5))
  .filter((s) => !re || re.test(s))
  .sort();

/** O maior arquivo gerado de um lado do topo. */
function maior(slug, nome) {
  const r = new RegExp(`^${nome}-(\\d+)\\.webp$`);
  const ls = fs.readdirSync(path.join(IMAGENS, slug)).map((a) => r.exec(a)).filter(Boolean).map((m) => Number(m[1]));
  if (!ls.length) throw new Error(`${slug}: sem ${nome}-*.webp. Rode npm run imagens.`);
  return path.join(IMAGENS, slug, `${nome}-${Math.max(...ls)}.webp`);
}

async function vista(arquivo, W, H, largura, ui) {
  const caixa = await sharp(arquivo).resize(W, H, { fit: 'cover', position: 'centre' }).toBuffer();
  let v = await sharp(caixa)
    .extract({ left: Math.floor(W / 12), top: Math.floor(H / 6), width: Math.floor(W / 1.2), height: H - Math.floor(H / 6) })
    .resize(W, H)
    .toBuffer();
  if (ui) {
    const svg = `<svg width="${W}" height="${H}"><rect x="20" y="25" width="90" height="36" fill="#000" fill-opacity=".55"/><rect x="20" y="125" width="115" height="26" fill="#000" fill-opacity=".55"/><rect x="${W - 293}" y="25" width="266" height="80" fill="#222" fill-opacity=".8"/></svg>`;
    v = await sharp(v).composite([{ input: Buffer.from(svg) }]).toBuffer();
  }
  return sharp(v).resize({ width: largura }).toBuffer({ resolveWithObject: true });
}

const LB = 740;
const ALTO = 160;
fs.mkdirSync(saida, { recursive: true });
for (let k = 0, n = 1; k < slugs.length; k += 8, n++) {
  const grupo = slugs.slice(k, k + 8);
  const camadas = [];
  let y = 0;
  for (const slug of grupo) {
    const linhas = JSON.parse(fs.readFileSync(path.join(RAIZ, 'src/data/sessoes', `${slug}.json`), 'utf8')).linhasTitulo ?? 2;
    const b = BANDAS[Math.min(4, Math.max(1, linhas))];
    const p = maior(slug, 'topo');
    const q = maior(slug, 'topo-retrato');
    camadas.push({ input: Buffer.from(`<svg width="${2 * LB}" height="18"><text x="0" y="14" font-family="Arial" font-size="14" fill="#fff">${slug}  ${linhas} linha(s) no título  2000x${b[2000]}  1440x${b[1440]}  ${path.basename(p)}  ${path.basename(q)}</text></svg>`), left: 0, top: y });
    y += 20;
    const larga = await vista(p, 2000, b[2000], LB, true);
    camadas.push({ input: larga.data, left: 0, top: y });
    const media = await vista(p, 1440, b[1440], Math.round((1440 * ALTO) / b[1440]), true);
    camadas.push({ input: media.data, left: LB + 12, top: y });
    let x = LB + 12 + media.info.width + 8;
    for (const [W, H] of [[390, b[390]], [768, b[768]]]) {
      const v = await vista(q, W, H, Math.round((W * ALTO) / H), false);
      camadas.push({ input: v.data, left: x, top: y });
      x += v.info.width + 8;
    }
    y += Math.max(larga.info.height, ALTO) + 14;
  }
  const arquivo = path.join(saida, `topo-previa-${n}.jpg`);
  await sharp({ create: { width: 2 * LB + 200, height: y, channels: 3, background: '#111' } }).composite(camadas).jpeg({ quality: 80 }).toFile(arquivo);
  console.log(arquivo, grupo.length);
}
