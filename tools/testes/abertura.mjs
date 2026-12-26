// Abertura da home contra o build em produção: tempos do ENTER e da home, quadros do primeiro carregamento, caminhos de falha
// e visita de volta. Sempre headless. Rode com nada mais usando a máquina: os tempos são a parte que importa aqui.
//   node tools/testes/abertura.mjs [--url=http://localhost:4322] [--canal=msedge] [--n=8] [--partes=tempos,quadros,gestos,falhas,retorno] [--so=regex] [--fila] [--saida=pasta]
// --fila: os gestos um caso por vez, e não todos juntos. Com um jogo aberto, várias cenas ao mesmo tempo caem na reserva em CSS e reprovam.
// --so escolhe casos de quadros e de falhas pelo nome, para dividir a suíte em dois processos.
// Referência dos tempos: o site original da Siena medido nesta máquina em 02/11/2026 (Edge a 1440x900, n=6). O ENTER da visita limpa lá
// depende da rede, então esse fica o do protótipo em reference/fase2/relatorios/preloader.md, seção 5. Em outra máquina, meça de novo.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { ENTER, LER_ABERTURA, SAIDA as MERGULHO, SONDA_ABERTURA, TEMPOS, ordemCerta } from '../lib/abertura.mjs';

const arg = (n, d) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || `--${n}=${d}`).split('=').slice(1).join('=');
const URL_BASE = arg('url', 'http://localhost:4322').replace(/\/$/, '');
const CANAL = arg('canal', 'msedge');
const N = +arg('n', 8);
const FILA = process.argv.includes('--fila');
const PARTES = arg('partes', 'tempos,quadros,gestos,falhas,retorno').split(',');
const SO = new RegExp(arg('so', '.'));
const SAIDA = path.resolve(arg('saida', path.join(os.tmpdir(), 'fhdog-abertura')));
// O ENTRAR vem 8,15 s depois do primeiro quadro da cena (TEMPOS, em local-abertura-cena.js), que precisa aparecer em até 2 s. A home fica visível
// por baixo da luz da saída, que toma a tela 0,7 s depois do clique e começa logo a esfriar; a luz tem de ter ido embora em até 3 s.
const REF = { primeiroQuadro: 2000, homeLimpa: 1709.5, homeCache: 1712.5, luz: 3000 };
const FOLGA = 50;
const CELULAR = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
};
fs.mkdirSync(SAIDA, { recursive: true });

const resultados = [];
function confere(nome, ok, detalhe = '') {
  resultados.push({ nome, ok });
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${nome}${detalhe ? `  ${detalhe}` : ''}`);
}
const mediana = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// Marca em cada quadro quando o ENTER aparece, quando o clique acontece e quando a home fica visível.
const SONDA = () => {
  const m = (window.__m = { longas: [], enter: null, clique: null, home: null, video: [] });
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) m.longas.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
  } catch {}
  document.addEventListener('click', () => { if (m.clique === null) m.clique = performance.now(); }, true);
  // Nada de ler estilo ou layout a cada quadro: durante a carga isso mede a própria sonda. O botão avisa quando o bundle mexe nele.
  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.querySelector('[data-preloader="btn"]');
    if (!btn) return;
    const ver = () => { if (m.enter === null && getComputedStyle(btn).visibility === 'visible') m.enter = performance.now(); };
    new MutationObserver(ver).observe(btn, { attributes: true, attributeFilter: ['style', 'class'] });
    ver();
  });
  const olhar = () => {
    if (m.clique !== null && m.home === null) {
      const c = getComputedStyle(document.querySelector('[data-taxi]'));
      if (c.visibility !== 'hidden' && +c.opacity > 0.01) m.home = performance.now();
    }
    requestAnimationFrame(olhar);
  };
  requestAnimationFrame(olhar);
};

function novosErros(page) {
  const erros = [];
  page.on('pageerror', (e) => erros.push(`exceção: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_ABORTED|ERR_FAILED|Failed to load resource/.test(m.text())) erros.push(m.text()); });
  return erros;
}
const lerM = (page) => page.evaluate(() => window.__m);

async function visita(page, limite = 60000) {
  await page.goto(`${URL_BASE}/`, { waitUntil: 'commit', timeout: limite });
  await page.waitForFunction(() => window.__m && window.__m.enter !== null, null, { timeout: limite });
  // o bundle libera o clique com a transição do botão já em andamento
  await page.waitForFunction(() => { const b = document.querySelector('[data-preloader="btn"]'); return b && b.onclick && +getComputedStyle(b).opacity > 0.5; }, null, { timeout: limite });
  const ordem = await page.evaluate(LER_ABERTURA).catch(() => null);
  await page.click('[data-preloader="btn"]', { timeout: limite });
  await page.waitForFunction(() => window.__m.home !== null, null, { timeout: limite });
  const m = await lerM(page);
  // só a cena tem luz para sair; sem ela a camada some e acabou
  const luz = ordem?.modo === 'gl' ? await page.waitForFunction(() => window.__abertura.marcas.fim, null, { timeout: 15000 }).then(async (h) => (await h.jsonValue()) - m.clique, () => Infinity) : null;
  return { enter: m.enter, desdeAbertura: ordem?.marcas.inicio != null ? m.enter - ordem.marcas.inicio : null, primeiro: ordem?.marcas.inicio ?? null, home: m.home - m.clique, luz, longa: Math.max(0, ...m.longas.filter((l) => l[0] < m.enter).map((l) => l[1])), ordem };
}

const browser = await chromium.launch({ channel: CANAL, headless: true });

if (PARTES.includes('tempos')) {
  const limpa = [];
  const cache = [];
  for (let i = 0; i < N; i++) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(SONDA);
    await ctx.addInitScript(SONDA_ABERTURA);
    const page = await ctx.newPage();
    const erros = novosErros(page);
    limpa.push(await visita(page));
    await ctx.clearCookies();
    await page.waitForTimeout(1500); // deixa o cache gravar as respostas
    const pagina2 = await ctx.newPage();
    await page.close();
    cache.push(await visita(pagina2));
    if (erros.length) confere(`tempos ${i}: console limpo`, false, erros.slice(0, 2).join(' | '));
    await ctx.close();
  }
  const fmt = (a, k) => `${mediana(a.map((x) => x[k])).toFixed(1)} (${Math.min(...a.map((x) => x[k])).toFixed(0)} a ${Math.max(...a.map((x) => x[k])).toFixed(0)})`;
  const gate = (nome, a, k, ref) => {
    const m = mediana(a.map((x) => x[k]));
    confere(`${nome}: dentro de ${FOLGA} ms de ${ref}`, Math.abs(m - ref) <= FOLGA, `${fmt(a, k)} ms, n=${a.length}`);
  };
  for (const [rotulo, lista] of [['limpa', limpa], ['com cache', cache]]) {
    gate(`${CANAL} ${rotulo}: ENTRAR depois do primeiro quadro da cena`, lista, 'desdeAbertura', ENTER.gl);
    confere(`${CANAL} ${rotulo}: primeiro quadro da cena em até ${REF.primeiroQuadro} ms da navegação`, lista.every((v) => v.primeiro !== null && v.primeiro <= REF.primeiroQuadro), `${fmt(lista, 'primeiro')} ms`);
    confere(`${CANAL} ${rotulo}: a luz da saída acaba em até ${REF.luz} ms do clique`, lista.every((v) => v.luz !== null && v.luz <= REF.luz), `${fmt(lista, 'luz')} ms`);
  }
  // A home: o risco é travar, então só reprova a mais lenta; chegar mais cedo que a Siena não é defeito
  const ateh = (nome, a, k, ref) => {
    const m = mediana(a.map((x) => x[k]));
    confere(`${nome}: até ${FOLGA} ms acima de ${ref}`, m <= ref + FOLGA, `${fmt(a, k)} ms, n=${a.length}`);
  };
  ateh(`${CANAL} limpa: home depois do clique`, limpa, 'home', REF.homeLimpa);
  ateh(`${CANAL} com cache: home depois do clique`, cache, 'home', REF.homeCache);
  console.log(`info  tarefa longa antes do ENTER, limpa ${fmt(limpa, 'longa')} ms; com cache ${fmt(cache, 'longa')} ms`);
  for (const [rotulo, lista] of [['limpa', limpa], ['com cache', cache]]) {
    const r = lista.map((v) => ordemCerta(v.ordem, v.enter, 'gl'));
    const ruins = r.filter((x) => !x.ok);
    confere(`${CANAL} ${rotulo}: preto, TV, trava e ENTRAR, nessa ordem, em todas as visitas`, !ruins.length, ruins.length ? ruins[0].texto : `preto ${Math.min(...r.map((x) => x.preto))} a ${Math.max(...r.map((x) => x.preto))} ms; nome pronto ${Math.min(...r.map((x) => x.folga))} a ${Math.max(...r.map((x) => x.folga))} ms antes do ENTRAR, n=${r.length}`);
  }
}

// Quadros reais do primeiro carregamento, para conferir com os olhos: nenhum quadro da marca antiga, retângulo ou tela sem estilo.
async function folhaDeQuadros(rotulo, opcoes, atrasar, { espera = 1500, cache = false, depois, modo = 'gl', bloquear } = {}) {
  if (!SO.test(rotulo)) return;
  const ctx = await browser.newContext(opcoes);
  await ctx.addInitScript(SONDA);
  await ctx.addInitScript(SONDA_ABERTURA);
  if (cache) {
    // uma visita inteira antes, no mesmo perfil, e os cookies da abertura apagados: a captura é a da visita com cache
    const antes = await ctx.newPage();
    await antes.goto(`${URL_BASE}/`, { waitUntil: 'commit', timeout: 60000 });
    await antes.waitForFunction(() => { const b = document.querySelector('[data-preloader="btn"]'); return b && b.onclick; }, null, { timeout: 60000 });
    await antes.waitForTimeout(1500);
    await antes.close();
    await ctx.clearCookies();
  }
  const page = await ctx.newPage();
  if (bloquear) await page.route(bloquear, (r) => r.abort());
  if (atrasar) await page.route(atrasar, async (r) => { await new Promise((f) => setTimeout(f, espera)); await r.continue(); });
  const cdp = await ctx.newCDPSession(page);
  const quadros = [];
  cdp.on('Page.screencastFrame', async (f) => {
    quadros.push({ t: f.metadata.timestamp, data: f.data });
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, everyNthFrame: 1, maxWidth: 480, maxHeight: 480 });
  await page.goto(`${URL_BASE}/`, { waitUntil: 'commit', timeout: 60000 });
  const commit = Date.now() / 1000;
  await page.waitForFunction(() => { const b = document.querySelector('[data-preloader="btn"]'); return b && b.onclick && +getComputedStyle(b).opacity > 0.9; }, null, { timeout: 60000 });
  const ordem = await page.evaluate(LER_ABERTURA).catch(() => null);
  const enter = await page.evaluate(() => window.__m.enter);
  // o primeiro quadro desenhado pelo documento, no relógio dos quadros: antes dele a tela ainda é a do about:blank, branca
  const pintado = await page.evaluate(() => performance.timeOrigin + (performance.getEntriesByType('paint').find((e) => e.name === 'first-paint')?.startTime ?? 0));
  await cdp.send('Page.stopScreencast');
  if (depois) await depois(page, confere);
  await ctx.close();
  // Pelos pixels: do primeiro quadro do documento até o primeiro com alguma luz, tudo preto, por pelo menos 400 ms
  const doc = quadros.filter((q) => q.t * 1000 >= Math.max(commit * 1000, pintado) - 20);
  const luz = await Promise.all(doc.map(async (q) => (await sharp(Buffer.from(q.data, 'base64')).greyscale().stats()).channels[0].max));
  const aceso = luz.findIndex((v) => v > 12); // 12: o ruído do monitor sobre o preto fica em 3
  // desde o primeiro quadro pintado: com a tela parada o screencast não manda quadro nenhum, então o primeiro que chega pode ser tardio
  const escuro = aceso > 0 ? Math.round(doc[aceso].t * 1000 - pintado) : 0;
  confere(`quadros ${rotulo}: começa preto`, aceso > 0 && escuro >= 400 , `${aceso} quadros pretos, ${escuro} ms; luz máxima até ali ${aceso > 0 ? Math.max(...luz.slice(0, aceso)) : '-'}`);
  const o = ordemCerta(ordem, enter, modo);
  confere(`quadros ${rotulo}: a ordem da abertura`, o.ok, o.texto);
  // Sequência curta, com o tempo desde o primeiro quadro do documento
  if (doc.length > 8) {
    const t0 = pintado / 1000; // os tempos da sequência contam do primeiro quadro pintado
    const alvos = [0, 500, 900, 1300, 1800, 2300, 2800, 3300, 3900, 4500, 5000, 5400, 5700, 6000, 6400, 6700, 6950, 7150, 7350, 8000].map((ms) => ms + (modo === 'gl' ? ordem?.marcas.inicio - ordem?.pintura || 0 : 0));
    const idx = alvos.map((ms) => doc.reduce((m, q, i) => (Math.abs((q.t - t0) * 1000 - ms) < Math.abs((doc[m].t - t0) * 1000 - ms) ? i : m), 0));
    idx.push(doc.length - 1);
    const L = 300, A = Math.round((L * opcoes.viewport.height) / opcoes.viewport.width);
    const blocos = await Promise.all(idx.map(async (i) => {
      const legenda = Buffer.from(`<svg width="${L}" height="24"><rect width="100%" height="100%" fill="#222"/><text x="6" y="17" font-family="monospace" font-size="15" fill="#fff">${Math.round((doc[i].t - t0) * 1000)} ms</text></svg>`);
      const img = await sharp(Buffer.from(doc[i].data, 'base64')).resize(L, A, { fit: 'contain', background: '#333' }).toBuffer();
      return sharp({ create: { width: L, height: A + 24, channels: 3, background: '#111' } }).composite([{ input: legenda, top: 0, left: 0 }, { input: img, top: 24, left: 0 }]).jpeg().toBuffer();
    }));
    const col = A > L ? 7 : 5;
    await sharp({ create: { width: col * (L + 4), height: Math.ceil(blocos.length / col) * (A + 28), channels: 3, background: '#000' } })
      .composite(blocos.map((input, i) => ({ input, left: (i % col) * (L + 4), top: Math.floor(i / col) * (A + 28) })))
      .jpeg({ quality: 85 }).toFile(path.join(SAIDA, `sequencia-${rotulo}.jpg`));
  }
  if (quadros.length < 8) {
    confere(`quadros ${rotulo}: capturados`, false, `${quadros.length}`);
    return;
  }
  const t0 = quadros[0].t;
  const passo = Math.max(1, Math.floor(quadros.length / 24));
  const escolhidos = quadros.filter((_, i) => i % passo === 0).slice(0, 24);
  const blocos = await Promise.all(escolhidos.map((q) => sharp(Buffer.from(q.data, 'base64')).resize(240, 240, { fit: 'contain', background: '#333' }).jpeg().toBuffer()));
  const composicao = blocos.map((input, i) => ({ input, left: (i % 6) * 244, top: Math.floor(i / 6) * 244 }));
  const destino = path.join(SAIDA, `quadros-${rotulo}.jpg`);
  await sharp({ create: { width: 6 * 244, height: Math.ceil(blocos.length / 6) * 244, channels: 3, background: '#111' } }).composite(composicao).jpeg({ quality: 80 }).toFile(destino);
  confere(`quadros ${rotulo}: folha gerada`, true, `${quadros.length} quadros em ${(quadros.at(-1).t - t0).toFixed(1)} s, ${destino}`);
}
if (PARTES.includes('quadros')) {
  await folhaDeQuadros('1440', { viewport: { width: 1440, height: 900 } });
  await folhaDeQuadros('390', CELULAR);
  await folhaDeQuadros('1440-movimento-reduzido', { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }, null, { modo: 'calma' });
  await folhaDeQuadros('1440-css-lento', { viewport: { width: 1440, height: 900 } }, '**/tema-sinal.css');
  // sem a cena, a reserva em CSS toca inteira: as três cópias do nome, no computador, no celular e com a fonte lenta
  await folhaDeQuadros('1440-reserva', { viewport: { width: 1440, height: 900 } }, null, { modo: 'css', bloquear: '**/local-abertura-cena.js' });
  await folhaDeQuadros('390-reserva', CELULAR, null, { modo: 'css', bloquear: '**/local-abertura-cena.js' });
  await folhaDeQuadros('1440-reserva-fonte-lenta', { viewport: { width: 1440, height: 900 } }, '**/archivo-*.woff2', { modo: 'css', bloquear: '**/local-abertura-cena.js' });
  await folhaDeQuadros('1440-cache', { viewport: { width: 1440, height: 900 } }, null, { cache: true });
  await folhaDeQuadros('390-cache', CELULAR, null, { cache: true });
  // Na reserva, com a fonte chegando depois dos 3 s de bloqueio: ela fica na reserva do começo ao fim, sem trocar com o ENTER na tela
  await folhaDeQuadros('1440-reserva-fonte-muito-lenta', { viewport: { width: 1440, height: 900 } }, '**/archivo-*.woff2', {
    espera: 4500,
    modo: 'css',
    bloquear: '**/local-abertura-cena.js',
    depois: async (page, conf) => {
      const ver = () => page.evaluate(() => ({ reserva: document.documentElement.classList.contains('abertura-reserva'), familia: getComputedStyle(document.querySelector('.ab-nome')).fontFamily, visivel: +getComputedStyle(document.querySelector('.ab-nome')).opacity }));
      const noEnter = await ver();
      await page.waitForTimeout(2500);
      const depois = await ver();
      conf('quadros 1440-reserva-fonte-muito-lenta: nome à vista na reserva, sem troca depois do ENTER', noEnter.reserva && /^"?Sinal Reserva/.test(noEnter.familia) && noEnter.visivel === 1 && depois.familia === noEnter.familia, JSON.stringify({ noEnter, depois }));
    },
  });
}

async function caminhoDeFalha(nome, { bloquear, navegador = browser, opcoes = {}, depois, modo }) {
  if (!SO.test(nome)) return;
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, ...opcoes });
  await ctx.addInitScript(SONDA);
  await ctx.addInitScript(SONDA_ABERTURA);
  const page = await ctx.newPage();
  const erros = novosErros(page);
  if (bloquear) await page.route(bloquear, (r) => r.abort());
  let chegou = true, feita = null;
  try {
    feita = await visita(page, 45000);
  } catch (e) {
    chegou = false;
    console.log(`info  ${nome}: ${String(e).split('\n')[0]}`);
  }
  const estado = await page.evaluate(() => ({
    log: (window.__localPreloader?.log || []).map((l) => l[1]),
    overlay: !!document.querySelector('[data-preloader="w"]') && document.querySelector('[data-preloader="w"]').getClientRects().length > 0,
  })).catch(() => ({ log: [], overlay: null }));
  confere(`falha, ${nome}: ENTER aparece e a home abre`, chegou, estado.log.join(', '));
  if (modo) confere(`falha, ${nome}: a abertura toca em ${modo}`, feita?.ordem?.modo === modo, `modo ${feita?.ordem?.modo}, motivo ${feita?.ordem?.motivo}`);
  if (depois) await depois(page, estado);
  const reais = erros.filter((e) => !/WebGL|renderer|context/i.test(e));
  if (reais.length) console.log(`info  ${nome}: console ${reais.slice(0, 2).join(' | ')}`);
  await ctx.close();
}
if (PARTES.includes('falhas')) {
  await caminhoDeFalha('máscara do WebGL abortada', {
    bloquear: '**/all-masks.webp',
    depois: async (page) => {
      const falhou = await page.evaluate(() => window.__imagens.falhas.some((s) => /all-masks/.test(s)));
      confere('falha, máscara: registrada e trocada', falhou);
    },
  });
  await caminhoDeFalha('uma textura abortada', { bloquear: '**/assets/img/sessoes/pulp-fiction-1994/hero-1600.webp' });
  await caminhoDeFalha('app.js bloqueado', { bloquear: '**/assets/js/app.js' });
  await caminhoDeFalha('movimento reduzido', { opcoes: { reducedMotion: 'reduce' }, modo: 'calma' });
  await caminhoDeFalha('cores forçadas', { opcoes: { forcedColors: 'active' }, modo: 'calma' });
  await caminhoDeFalha('cena bloqueada', { bloquear: '**/local-abertura-cena.js', modo: 'css' });
  await caminhoDeFalha('máscara do nome bloqueada', { bloquear: '**/abertura-larga.webp', modo: 'css' });
  await caminhoDeFalha('local-abertura.js bloqueado', { bloquear: '**/local-abertura.js' });
  await caminhoDeFalha('tema-sinal.css bloqueado', { bloquear: '**/tema-sinal.css', modo: 'css' });
  if (SO.test('tema-sinal.css bloqueado')) {
    // Sem o tema, o nome não aparece sem estilo no começo, mas aparece sozinho depois: a tela nunca fica só preta
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.route('**/tema-sinal.css', (r) => r.abort());
    await page.goto(`${URL_BASE}/`, { waitUntil: 'commit', timeout: 60000 });
    await page.waitForTimeout(2000);
    const cedo = await page.evaluate(() => +getComputedStyle(document.querySelector('.ab-nome')).opacity);
    await page.waitForTimeout(5000);
    const tarde = await page.evaluate(() => {
      const n = document.querySelector('.ab-nome');
      const vistas = [...document.querySelectorAll('.ab-canal')].filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0);
      const r = vistas[0]?.querySelector('span')?.getBoundingClientRect();
      return { opacidade: +getComputedStyle(n).opacity, copias: vistas.length, dentro: !!r && r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight };
    });
    confere('falha, tema bloqueado: o nome fica escondido no começo e aparece sozinho depois, uma vez só e na tela', cedo === 0 && tarde.opacidade === 1 && tarde.copias === 1 && tarde.dentro, JSON.stringify({ cedo, tarde }));
    await ctx.close();
  }
  if (SO.test('aba de fundo')) {
    // Aberta numa aba de fundo: a prova da placa já desenhou, mas a tela espera preta, e a abertura começa do zero quando a aba aparece
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(() => { let oculta = true; Object.defineProperty(document, 'hidden', { get: () => oculta }); window.__mostrar = () => { oculta = false; document.dispatchEvent(new Event('visibilitychange')); }; });
    const page = await ctx.newPage();
    await page.goto(`${URL_BASE}/`, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => window.__abertura?.modo === 'gl', null, { timeout: 20000 });
    await page.waitForTimeout(2500);
    const luz = (await sharp(await page.screenshot()).greyscale().stats()).channels[0].max;
    const antes = await page.evaluate(() => window.__abertura.marcas.inicio || null);
    await page.evaluate(() => window.__mostrar());
    const veio = await page.waitForFunction(() => window.__abertura.marcas.enter - window.__abertura.marcas.inicio, null, { timeout: 20000 }).then((h) => h.jsonValue(), () => 0);
    confere('falha, aba de fundo: a tela espera preta e a abertura toca inteira quando a aba aparece', luz <= 12 && antes === null && Math.abs(veio - ENTER.gl) < 700, JSON.stringify({ luz, antes, veio: Math.round(veio) }));
    await ctx.close();
  }
  if (SO.test('controle atrasado')) {
    // O controle chega depois de o nome acender sozinho: a tela não volta ao preto
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.route('**/local-abertura.js', async (r) => { await new Promise((f) => setTimeout(f, 6000)); await r.continue(); });
    await page.goto(`${URL_BASE}/`, { waitUntil: 'commit', timeout: 60000 });
    const r = await page.evaluate(() => new Promise((ok) => {
      let subiu = 0, menor = 1, chegou = 0; const t0 = performance.now();
      (function ver() {
        const n = document.querySelector('.ab-nome'), a = window.__abertura, op = n && n.getClientRects().length ? +getComputedStyle(n).opacity : 0;
        if (op > 0.99) subiu = subiu || performance.now(); if (subiu) menor = Math.min(menor, op);
        if (a && a.modo) chegou = chegou || performance.now();
        if ((a && a.entrou && performance.now() - chegou > 1800) || performance.now() - t0 > 20000) return ok({ subiu: Math.round(subiu), chegou: Math.round(chegou), menor, modo: a?.modo, motivo: a?.motivo, entrou: a?.entrou });
        requestAnimationFrame(ver);
      })();
    }));
    await page.waitForFunction(() => { const b = document.querySelector('[data-preloader="btn"]'); return b && b.onclick && +getComputedStyle(b).opacity > 0.9; }, null, { timeout: 20000 });
    await page.screenshot({ path: path.join(SAIDA, 'falha-controle-atrasado.jpg'), type: 'jpeg', quality: 85 });
    await page.click('[data-preloader="btn"]');
    const saiu = await page.waitForFunction(() => !document.querySelector('[data-preloader="w"]') && getComputedStyle(document.querySelector('[data-taxi]')).visibility !== 'hidden', null, { timeout: 15000 }).then(() => true, () => false);
    confere('falha, controle atrasado: o nome que já acendeu fica na tela, e o ENTRAR vem em seguida', r.subiu > 0 && r.chegou > r.subiu && r.menor > 0.99 && r.entrou && saiu, JSON.stringify({ ...r, saiu }));
    await ctx.close();
  }
  // --disable-3d-apis tira o WebGL da página, mas no Edge o worker ainda o consegue: a cena toca e a home fica sem ele.
  // --disable-gpu tira a placa dos dois: a cena recusa o WebGL por software, e a reserva em CSS assume.
  for (const [nome, argumento, modo] of [['WebGL indisponível na página', '--disable-3d-apis'], ['sem placa de vídeo', '--disable-gpu', 'css']]) {
    if (!SO.test(nome)) continue;
    const outro = await chromium.launch({ channel: CANAL, headless: true, args: [argumento] });
    await caminhoDeFalha(nome, { navegador: outro, modo });
    await outro.close();
  }
}

// O som contra a imagem: anota quando cada parte da trilha começa e o que o worker avisa, no mesmo relógio
const SONDA_SOM = () => {
  const m = (window.__som = []), comeca = AudioBufferSourceNode.prototype.start, W = Worker;
  AudioBufferSourceNode.prototype.start = function (...a) {
    const [quando = 0, pula = 0, dura] = a; // com duração é um trecho: a chave do ENTRAR ou uma tomada do Howler
    const c = this.context; // zero: a hora em que o começo do arquivo soaria, já com o atraso do sistema
    if (dura !== undefined) m.push({ trecho: dura, em: performance.now() });
    else if (this.buffer?.duration > 2) m.push({ parte: this.buffer.duration, zero: performance.now() + (Math.max(quando, c.currentTime) - c.currentTime - pula + Math.min(0.25, c.outputLatency || c.baseLatency || 0)) * 1000 });
    return comeca.apply(this, a);
  };
  window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener('message', (e) => { if (e.data.quando) m.push({ aviso: e.data.tipo, hora: e.data.quando - performance.timeOrigin }); }); } };
};
// Os gestos: pular, rever com som, desistir do ENTRAR, mudar o tamanho da janela, esconder a aba e a cena que cai no meio
if (PARTES.includes('gestos')) {
  const nova = async (opcoes = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opcoes });
    await ctx.addInitScript(SONDA);
    await ctx.addInitScript(SONDA_ABERTURA);
    await ctx.addInitScript(SONDA_SOM);
    const page = await ctx.newPage();
    page.erros = novosErros(page);
    page.pedidos = [];
    page.on('request', (r) => page.pedidos.push(r.url()));
    await page.goto(`${URL_BASE}/`, { waitUntil: 'commit', timeout: 60000 });
    await page.waitForFunction(() => window.__abertura?.marcas.inicio, null, { timeout: 60000 });
    return page;
  };
  const estado = (page) => page.evaluate(() => ({ modo: __abertura.modo, motivo: __abertura.motivo, marcas: { ...__abertura.marcas }, classes: document.documentElement.className, camada: !!document.querySelector('[data-preloader="w"]'), cena: !!document.querySelector('.ab-cena') }));
  const pronto = (page) => page.waitForFunction(() => { const b = document.querySelector('[data-preloader="btn"]'); return document.documentElement.classList.contains('abertura-pronta') && b.onclick && +getComputedStyle(b).opacity > 0.9; }, null, { timeout: 30000 });
  const BOTAO = '[data-preloader="btn"]';
  let antes = Promise.resolve();
  const caso = FILA ? (fn) => (antes = antes.then(fn)) : (fn) => fn();
  await Promise.all([
    caso(async () => {
      const page = await nova();
      await page.waitForTimeout(1500);
      await page.keyboard.press('Tab');
      for (const key of ['AudioVolumeUp', 'MediaPlayPause', 'NumLock']) await page.evaluate((key) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })), key);
      confere('gestos: Tab, volume e mídia não pulam a abertura', !(await estado(page)).marcas.pulo);
      await page.keyboard.press('Space');
      await pronto(page);
      const e = await estado(page);
      confere('gestos: uma tecla leva ao clímax, e o ENTRAR vem em seguida, sem entrar no site', e.marcas.enter - e.marcas.pulo < 1150 && e.marcas.trava < e.marcas.enter && e.camada && !e.marcas.saida, JSON.stringify(e.marcas));
      confere('gestos: sem mouse, nenhum som é pedido', !page.pedidos.some((u) => /(abertura-som|trilha-(a|b|saida))\./.test(u)));
      // o ENTRAR pelo teclado, sem trilha ligada, tem o clique comum dos outros botões
      await page.evaluate(() => { window.__som.length = 0; [...document.querySelectorAll('[data-preloader="btn"] .explore-btn-w')].find((x) => x.getClientRects().length).focus(); });
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => __abertura.marcas.saida, null, { timeout: 5000 });
      await page.waitForTimeout(500);
      const teclado = await page.evaluate(() => ({ partes: window.__som.filter((x) => x.parte).length, trechos: window.__som.filter((x) => x.trecho).map((x) => x.trecho) }));
      confere('gestos: pelo teclado, o ENTRAR soa como os outros botões', teclado.partes === 0 && teclado.trechos.join() === '0.44', JSON.stringify(teclado));
      confere('gestos, tecla: console limpo', !page.erros.length, page.erros.slice(0, 2).join(' | '));
      await page.context().close();
    }),
    caso(async () => {
      const page = await nova();
      await page.waitForTimeout(1500);
      await page.mouse.click(700, 500);
      await pronto(page);
      const e = await estado(page);
      confere('gestos: um clique leva ao clímax', e.marcas.enter - e.marcas.pulo < 1150 && e.camada && !e.marcas.saida, JSON.stringify(e.marcas));
      // cada parte da trilha tem um instante que precisa cair junto com o da imagem; 60 ms é o que ainda se percebe como junto
      const juntos = async (rotulo, qual, aviso, ponto) => {
        const m = await page.evaluate(() => window.__som.splice(0));
        const partes = m.filter((x) => x.parte), a = m.find((x) => x.aviso === aviso), p = partes[qual];
        const erro = p && a ? Math.round(p.zero + (ponto + atraso) * 1000 - a.hora) : null;
        confere(`gestos: ${rotulo}`, erro !== null && Math.abs(erro) <= 60, erro === null ? JSON.stringify(m) : `${erro} ms`);
      };
      const { EMENDA, MUSICA, ATRASO: atraso } = await page.evaluate(() => ({ ...window.__aberturaSom })), TRAVA_NA_B = TEMPOS.trava - EMENDA;
      await juntos('o clique que pula traz o som, e a trava soa junto com a imagem', 0, 'trava', TRAVA_NA_B);
      // rever com som: a abertura toca de novo, inteira, e o ENTRAR volta no fim dela
      await page.waitForTimeout(1600);
      await page.dblclick('[data-abertura="rever"]'); // o segundo clique não pode pular a reprise que o primeiro pediu
      await page.waitForFunction(() => document.documentElement.classList.contains('abertura-revendo'));
      const t0 = Date.now();
      confere('gestos: rever esconde o ENTRAR', await page.evaluate(() => document.querySelector('.preloader-cont').inert));
      await page.waitForFunction(() => !document.documentElement.classList.contains('abertura-revendo'), null, { timeout: 15000 });
      const levou = Date.now() - t0;
      confere('gestos: rever toca a abertura inteira e devolve o ENTRAR', levou > ENTER.gl - 400 && levou < ENTER.gl + 1500 && !(await page.evaluate(() => document.querySelector('.preloader-cont').inert)), `${levou} ms`);
      await juntos('rever toca a trilha inteira, e a trava soa junto com a imagem', 1, 'trava', TRAVA_NA_B);
      // aperta, sai de cima e solta: nada acontece; depois entra
      const b = await page.locator(BOTAO).boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(400);
      await page.mouse.move(300, 300);
      await page.mouse.up();
      await page.waitForTimeout(500);
      const d = await estado(page);
      confere('gestos: soltar fora do ENTRAR não entra', d.camada && !d.marcas.saida, d.classes);
      await page.click(BOTAO);
      const saiu = await page.waitForFunction(() => __abertura.marcas.fim, null, { timeout: 10000 }).then(() => true, () => false);
      const tocou = await page.evaluate(() => ({ partes: window.__som.filter((x) => x.parte).length, trechos: window.__som.filter((x) => x.trecho).map((x) => [x.trecho, Math.round(x.em - __abertura.marcas.saida)]) }));
      confere('gestos: o ENTRAR responde ao clique com a chave da TV e toca a música uma vez, sem o clique comum por cima', tocou.partes === 1 && tocou.trechos.length === 1 && tocou.trechos[0][0] === 0.35 && tocou.trechos[0][1] < 120, JSON.stringify(tocou));
      await juntos('o fim da música cai quando a luz toma a tela', 0, 'cheio', MUSICA + MERGULHO);
      const f = await estado(page);
      confere('gestos: depois de desistir, o ENTRAR ainda entra, e nada da abertura fica na página', saiu && !f.camada && !f.cena && !/abertura-/.test(f.classes), JSON.stringify(f));
      confere('gestos, mouse: console limpo', !page.erros.length, page.erros.slice(0, 2).join(' | '));
      await page.context().close();
    }),
    caso(async () => {
      const page = await nova();
      await page.waitForTimeout(2500);
      await page.setViewportSize({ width: 600, height: 1000 }); // troca de formato no meio: duas linhas por três
      await pronto(page);
      await page.waitForTimeout(1200);
      const e = await estado(page);
      const medida = await page.evaluate(() => { const c = document.querySelector('.ab-cena canvas').getBoundingClientRect(); return { l: c.width, a: c.height, il: innerWidth, ia: innerHeight }; });
      await page.screenshot({ path: path.join(SAIDA, 'gestos-janela-mudada.jpg'), type: 'jpeg', quality: 80 });
      confere('gestos: a janela muda de formato no meio e a cena segue', e.modo === 'gl' && !e.motivo && medida.l === medida.il && medida.a === medida.ia, JSON.stringify({ ...medida, motivo: e.motivo }));
      await page.context().close();
    }),
  ]);
  await Promise.all([
    caso(async () => {
      // rever pelo teclado: no fim, o foco volta para o ENTRAR, e o Enter entra
      const page = await nova();
      await page.keyboard.press('Space');
      await pronto(page);
      await page.waitForTimeout(1600);
      await page.focus('[data-abertura="rever"]');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.documentElement.classList.contains('abertura-revendo'));
      await page.waitForTimeout(900);
      await page.keyboard.press('Space');
      await page.waitForFunction(() => !document.documentElement.classList.contains('abertura-revendo'), null, { timeout: 15000 });
      const foco = await page.evaluate(() => document.activeElement.className);
      await page.keyboard.press('Enter');
      const entrou = await page.waitForFunction(() => __abertura.marcas.fim, null, { timeout: 10000 }).then(() => true, () => false);
      confere('gestos: depois de rever pelo teclado, o foco volta ao ENTRAR, e o Enter entra', /explore-btn-w/.test(foco) && entrou, foco);
      await page.context().close();
    }),
    caso(async () => {
      // em repouso a cena para de desenhar, mudar a janela não a deixa preta, e ela acorda para sair
      const page = await nova();
      const medidas = () => page.evaluate(() => new Promise((ok) => { const w = window.__cena.worker, antes = w.onmessage; w.onmessage = (e) => { if (e.data.tipo === 'medidas') { w.onmessage = antes; ok(e.data.medidas.intervalos.length); } else antes(e); }; w.postMessage({ tipo: 'medidas' }); }));
      await page.keyboard.press('Space');
      await pronto(page);
      await page.waitForTimeout(16500);
      const a = await medidas();
      await page.waitForTimeout(700);
      const b = await medidas();
      await page.setViewportSize({ width: 1200, height: 800 });
      await page.waitForTimeout(700);
      const claro = (await sharp(await page.screenshot({ clip: { x: 0, y: 200, width: 1200, height: 200 } })).greyscale().stats()).channels[0].max;
      await page.click(BOTAO);
      const saiu = await page.waitForFunction(() => __abertura.marcas.fim, null, { timeout: 10000 }).then(() => true, () => false);
      confere('gestos: em repouso a cena para de desenhar, sobrevive à janela mudada e acorda para sair', a === b && claro > 230 && saiu, JSON.stringify({ a, b, claro, saiu }));
      await page.context().close();
    }),
    caso(async () => {
      // o worker emudece na saída, sem erro nenhum: a camada não pode ficar cobrindo a home
      const page = await nova();
      await page.keyboard.press('Space');
      await pronto(page);
      await page.evaluate(() => document.querySelector('[data-preloader="btn"]').addEventListener('click', () => window.__cena.worker.terminate(), true));
      await page.click(BOTAO);
      const abriu = await page.waitForFunction(() => !document.querySelector('.ab-cena') && getComputedStyle(document.querySelector('[data-taxi]')).visibility !== 'hidden', null, { timeout: 8000 }).then(() => true, () => false);
      confere('gestos: a cena emudece na saída e a home abre', abriu, (await estado(page)).motivo);
      await page.context().close();
    }),
    caso(async () => {
      // faltam texturas da home no clique: a luz cede até uma brasa e só acaba com a home à vista
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      await ctx.addInitScript(SONDA);
      const page = await ctx.newPage();
      let soltar; const presa = new Promise((ok) => { soltar = ok; });
      await page.route('**/assets/img/sessoes/pulp-fiction-1994/hero-1600.webp', async (r) => { await presa; await r.continue(); });
      await page.goto(`${URL_BASE}/`, { waitUntil: 'commit' });
      await page.waitForFunction(() => window.__abertura?.marcas.inicio, null, { timeout: 60000 });
      await page.keyboard.press('Space');
      await pronto(page);
      await page.click(BOTAO);
      await page.waitForTimeout(6000);
      const meio = await page.evaluate(() => ({ ...__abertura.marcas }));
      const brilho = await sharp(await page.screenshot({ path: path.join(SAIDA, 'gestos-brasa.jpg'), type: 'jpeg', quality: 85 })).stats();
      soltar();
      const saiu = await page.waitForFunction(() => __abertura.marcas.fim, null, { timeout: 10000 }).then(() => true, () => false);
      const casa = await page.evaluate(() => getComputedStyle(document.querySelector('[data-taxi]')).visibility);
      confere('gestos: com texturas faltando, a luz espera como brasa e a home abre quando elas chegam', !!meio.brasa && !meio.fim && brilho.channels[0].mean > 20 && brilho.channels[0].mean < 170 && saiu && casa !== 'hidden', JSON.stringify({ meio, vermelho: +brilho.channels[0].mean.toFixed(0), azul: +brilho.channels[2].mean.toFixed(0), saiu, casa }));
      await ctx.close();
    }),
  ]);
  // a cena cai no meio: o nome aparece pronto, com o ENTRAR; cai na saída: a home abre do mesmo jeito
  for (const quando of ['no meio', 'na saída']) {
    const page = await nova();
    if (quando === 'no meio') await page.waitForTimeout(2500);
    else { await pronto(page); await page.evaluate(() => { document.querySelector('[data-preloader="btn"]').addEventListener('click', () => setTimeout(() => window.__cena.worker.onmessage({ data: { tipo: 'caiu', motivo: 'teste' } }), 200), true); }); await page.click(BOTAO); }
    if (quando === 'no meio') {
      await page.evaluate(() => window.__cena.worker.onmessage({ data: { tipo: 'caiu', motivo: 'teste' } }));
      await pronto(page);
      await page.waitForTimeout(600); // o nome aparece em 0,4 s
      const e = await page.evaluate(() => ({ modo: __abertura.modo, nome: +getComputedStyle(document.querySelector('.ab-nome')).opacity, copias: [...document.querySelectorAll('.ab-canal')].filter((x) => x.getClientRects().length).length }));
      confere('gestos: a cena cai no meio e o nome aparece pronto', e.modo === 'css' && e.nome > 0.9 && e.copias === 3, JSON.stringify(e));
      await page.click(BOTAO);
    }
    const abriu = await page.waitForFunction(() => !document.querySelector('[data-preloader="w"]') && !document.querySelector('.ab-cena') && getComputedStyle(document.querySelector('[data-taxi]')).visibility !== 'hidden', null, { timeout: 15000 }).then(() => true, () => false);
    confere(`gestos: a cena cai ${quando} e a home abre`, abriu, (await estado(page)).classes);
    await page.context().close();
  }
}

if (PARTES.includes('retorno')) {
  // Cookie de 5 minutos: nada da abertura aparece em quadro nenhum
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addCookies([{ name: 'preloader_shown', value: String(Date.now() - 3e5), url: URL_BASE }, { name: 'tutorial_shown', value: 'true', url: URL_BASE }]);
    await ctx.addInitScript(SONDA);
    await ctx.addInitScript(SONDA_ABERTURA);
    const page = await ctx.newPage();
    await page.goto(`${URL_BASE}/`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => { const t = document.querySelector('[data-taxi]'); return t && getComputedStyle(t).visibility !== 'hidden'; }, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    const m = await lerM(page);
    const ab = await page.evaluate(() => ({ ...window.__ab, worker: !!window.__cena }));
    confere('volta dentro da hora: sem abertura, sem worker e sem ENTRAR', !ab.vista && !ab.worker && m.enter === null, JSON.stringify({ ...ab, enter: m.enter }));
    await ctx.close();
  }
  // Cookie de 2 horas: a abertura toca de novo
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addCookies([{ name: 'preloader_shown', value: String(Date.now() - 72e5), url: URL_BASE }, { name: 'tutorial_shown', value: 'true', url: URL_BASE }]);
    await ctx.addInitScript(SONDA);
    await ctx.addInitScript(SONDA_ABERTURA);
    const page = await ctx.newPage();
    await page.goto(`${URL_BASE}/`, { waitUntil: 'commit', timeout: 60000 });
    await page.waitForFunction(() => window.__m && window.__m.enter !== null, null, { timeout: 60000 });
    const m = await lerM(page);
    confere('volta depois da hora: a abertura toca', await page.evaluate(() => window.__ab.vista), `ENTER em ${m.enter.toFixed(0)} ms`);
    await ctx.close();
  }
  // Primeira visita: cookies gravados pelo clique, tutorial com vídeo só depois do ENTER
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(SONDA);
    await ctx.addInitScript(SONDA_ABERTURA);
    const page = await ctx.newPage();
    const videos = [];
    let cliqueEm = null;
    page.on('request', (r) => { if (/\.(mp4|webm)(\?|$)/.test(r.url())) videos.push({ url: r.url(), depoisDoClique: cliqueEm !== null }); });
    await page.goto(`${URL_BASE}/`, { waitUntil: 'commit', timeout: 60000 });
    await page.waitForFunction(() => { const b = document.querySelector('[data-preloader="btn"]'); return window.__m && b && b.onclick && +getComputedStyle(b).opacity > 0.5; }, null, { timeout: 60000 });
    confere('primeira visita: nenhum vídeo pedido antes do ENTER', videos.length === 0, videos.map((v) => v.url).join());
    cliqueEm = Date.now();
    await page.click('[data-preloader="btn"]');
    await page.waitForTimeout(4500);
    const cookies = await ctx.cookies();
    const nomes = cookies.map((c) => c.name);
    confere('primeira visita: o clique grava preloader_shown', nomes.includes('preloader_shown'), nomes.join());
    confere('primeira visita: o tutorial grava tutorial_shown', nomes.includes('tutorial_shown'));
    confere('primeira visita: só o vídeo do tutorial é pedido', videos.every((v) => /assets\/video\/tutorial\./.test(v.url) && v.depoisDoClique), videos.map((v) => v.url.split('/').pop()).join());
    await ctx.close();
  }
  // Nada dos vídeos antigos no que é publicado
  {
    const DIST = path.resolve(import.meta.dirname, '../../dist');
    const andar = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? andar(path.join(d, e.name)) : [path.join(d, e.name)]));
    const achados = andar(DIST).filter((f) => /\.(html|js|css|json|xml)$/.test(f) && /logo_intro|intro_mobile|animated_logo|tutorial-final/.test(fs.readFileSync(f, 'utf8')));
    confere('dist sem os vídeos antigos', achados.length === 0, achados.join());
  }
}

await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length} de ${resultados.length} aprovados. Folhas em ${SAIDA}`);
if (falhas.length) process.exit(1);
