// O que o gerador das máscaras e os testes da abertura têm em comum: os tempos e formatos lidos do próprio arquivo da cena, a sonda
// que entra na página antes dela e a conferência da ordem, uma por modo (docs/TEMA.md, "Abertura").
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const mundo = {};
mundo.self = mundo.window = mundo; // fora de um worker o arquivo só publica self.Abertura
vm.runInNewContext(fs.readFileSync(path.resolve(import.meta.dirname, '../../public/assets/js/local-abertura-cena.js'), 'utf8'), mundo);
export const { FORMATOS, TEMPOS, SAIDA, ESFRIA } = mundo.Abertura;
/** ms do primeiro quadro da abertura até o ENTRAR: na cena e na reserva em CSS. Com movimento reduzido, conta do app.js. */
export const ENTER = { gl: TEMPOS.enter * 1000, css: 5800, calma: 3500 };

/** Vai por addInitScript. Anota em window.__ab o que só existe num instante: a fonte quando o nome aparece e a faixa do topo antes da hora. */
export const SONDA_ABERTURA = () => {
  const m = (window.__ab = { fonteNoNome: null, topoCedo: false, vista: false });
  document.addEventListener('animationstart', (e) => { if (e.animationName !== 'ab-reserva' && e.target.classList?.contains('ab-nome') && m.fonteNoNome == null) m.fonteNoNome = document.fonts.check('800 100px "Sinal Abertura"'); }, true);
  setInterval(() => {
    const r = document.documentElement.classList;
    if ([...document.querySelectorAll('.abertura, .ab-cena canvas')].some((e) => e.getClientRects().length > 0)) m.vista = true;
    if (r.contains('abertura-ativa') && window.__abertura && ['gl', 'css'].includes(window.__abertura.modo) && !r.contains('abertura-pronta') && +getComputedStyle(document.body, '::before').opacity > 0.02) m.topoCedo = true;
  }, 300);
};

/** Lido uma vez, na hora do ENTRAR: nada de ler estilo a cada quadro durante a carga. */
export const LER_ABERTURA = () => {
  const r = (x) => (x == null ? null : Math.round(x));
  const a = window.__abertura || {};
  const nome = document.getAnimations().filter((x) => x.animationName && x.animationName !== 'ab-reserva' && x.startTime !== null && !x.effect.pseudoElement && x.effect.target?.matches?.('.ab-nome, .ab-canal'));
  const aparece = nome.filter((x) => x.animationName === 'ab-vem').map((x) => x.startTime + x.effect.getTiming().delay);
  const fins = nome.map((x) => x.startTime + x.effect.getComputedTiming().endTime);
  const raiz = document.documentElement.classList;
  return {
    pintura: r(performance.getEntriesByType('paint').find((e) => e.name === 'first-paint')?.startTime),
    modo: a.modo ?? null, motivo: a.motivo ?? null, marcas: { ...a.marcas }, nivel: a.medidas?.nivel ?? null,
    cena: !!document.querySelector('.ab-cena canvas'),
    copias: [...document.querySelectorAll('.ab-canal')].filter((e) => e.getClientRects().length > 0).length,
    nome: aparece.length ? r(Math.min(...aparece)) : null,
    parado: fins.length ? r(Math.max(...fins)) : null,
    ativa: raiz.contains('abertura-ativa'), reserva: raiz.contains('abertura-reserva'),
    fonte: window.__ab?.fonteNoNome ?? null, topoCedo: window.__ab?.topoCedo ?? null,
  };
};

/**
 * A ordem certa em cada modo, com `enter` em ms da navegação. Em todos: preto por pelo menos 400 ms depois do primeiro quadro.
 *   gl: a cena à vista e nenhuma cópia do nome em HTML; as lâmpadas travam e o ENTRAR vem nos tempos do roteiro;
 *   css: três cópias, paradas pelo menos 0,4 s antes do ENTRAR; calma: só a branca, parada pelo menos 1 s antes.
 * A faixa do topo espera o ENTRAR (menos em calma, em que ela corre pelo relógio do CSS), e a fonte está pronta quando o nome em
 * HTML aparece, ou a abertura inteira fica na de reserva.
 */
export function ordemCerta(o, enter, modo = 'gl') {
  const ruim = (texto) => ({ ok: false, preto: null, folga: null, texto: `${texto} ${JSON.stringify(o)}` });
  if (!o || o.pintura === null) return ruim('sem leitura:');
  if (o.modo !== modo) return ruim(`modo ${o.modo}, esperado ${modo}:`);
  const { inicio, trava } = o.marcas;
  if (modo === 'gl' && (inicio == null || trava == null)) return ruim('sem as marcas da cena:');
  if (modo !== 'gl' && (o.nome === null || o.parado === null)) return ruim('sem as animações do nome:');
  const preto = Math.round((modo === 'gl' ? inicio + TEMPOS.vermelha * 1000 : o.nome) - o.pintura);
  const folga = Math.round(enter - (modo === 'gl' ? trava : o.parado));
  const perto = (x, alvo) => x >= alvo - 60 && x <= alvo + 250; // o aviso do worker espera a tarefa longa do app.js, se ela estiver no meio
  const tempo = modo === 'gl' ? perto(trava - inicio, TEMPOS.trava * 1000) && perto(enter - inicio, ENTER.gl) : modo === 'css' ? perto(enter - inicio, ENTER.css) : true;
  const copias = o.copias === { gl: 0, css: 3, calma: 1 }[modo] && o.cena === (modo === 'gl');
  const fonte = modo === 'gl' || o.reserva || o.fonte === true;
  const ok = o.ativa && preto >= 400 && tempo && copias && fonte && folga >= { gl: 700, css: 400, calma: 1000 }[modo] && !o.topoCedo;
  const d = (x) => (x == null ? '-' : Math.round(x - o.pintura));
  return { ok, preto, folga, texto: `modo ${o.modo}${o.nivel === null ? '' : `, nível ${o.nivel}`}: preto ${preto} ms, ${modo === 'gl' ? `cena ${d(inicio)}, trava ${d(trava)}` : `nome ${d(o.nome)}, parado ${d(o.parado)}`}, ENTRAR ${d(enter)} ms depois do primeiro quadro; ${o.copias} cópias em HTML; faixa do topo ${o.topoCedo ? 'antes da hora' : 'espera'}${modo === 'gl' ? '' : `; fonte ${o.reserva ? 'na reserva' : o.fonte === true ? 'pronta' : 'atrasada e sem reserva'}`}` };
}
