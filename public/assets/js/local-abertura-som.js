// A trilha da abertura "Convergência". Só é carregado no primeiro gesto com som, ou quando o mouse chega ao ENTRAR, por
// local-abertura.js, que diz quando cada parte toca.
// As três partes saem de tools/gerar-trilha.mjs, na mesma grade de tempo da imagem (TEMPOS, em local-abertura-cena.js):
//   abertura-a      do começo até o silêncio, depois que a TV desliga;
//   abertura-b      do silêncio em diante: o fio de luz, a trava e o descanso;
//   abertura-saida  o ENTRAR: começa SAIDA segundos antes de a luz tomar a tela.
// A abertura vem em duas porque quem pula cai direto na segunda, e porque a cena, se atrasar algum quadro, acerta o relógio da trava no silêncio.
(function () {
  'use strict';
  var EMENDA = 6.8, LIGA = 0.5, TRAVA = 0.5, SAIDA = 0.72; // onde a parte b entra na cena; e, dentro de cada parte, onde estão a TV que liga, a trava e a luz cheia
  var ATRASO = 0.011;          // o codificador põe 529 amostras antes do som, e o navegador não as tira
  var ALTO = 1, BAIXO = 0.28;  // quando a pessoa pediu o som; quando ele só acompanha um clique, perto do volume dos outros sons do site
  var TARDE = 0.12;            // o que passou disto do ponto que importa não toca mais
  var ctx = null, foiPedido = false, tocando = [], vez = 0, adiante = false, bytes = {}, sons = {};

  function baixar(nome) {
    if (!bytes[nome]) { bytes[nome] = fetch('/assets/audio/' + nome + '.mp3').then(function (r) { if (!r.ok) throw new Error('som ' + r.status); return r.arrayBuffer(); }); bytes[nome].catch(function () { bytes[nome] = null; }); }
    return bytes[nome];
  }
  function abrir(nome) {
    if (!sons[nome]) { sons[nome] = baixar(nome).then(function (b) { return new Promise(function (ok, erro) { ctx.decodeAudioData(b.slice(0), ok, erro); }); }); sons[nome].catch(function () { sons[nome] = null; }); }
    return sons[nome];
  }
  // hora: quando o zero da parte cai no relógio da página. O som sai da caixa depois de passar pelo sistema (num fone Bluetooth, bem depois)
  function noContexto(hora) { return ctx.currentTime + (hora - performance.now()) / 1000 - Math.min(0.25, ctx.outputLatency || ctx.baseLatency || 0); }
  // ponto: o instante da parte que não pode se perder. Se ele já passou, ela não toca; se ainda vem, entra no meio, sem estalo. O volume é de
  // cada tomada: pedir o som não aumenta o que já está tocando. E um arquivo que não veio é só silêncio
  function tocar(nome, hora, ponto) {
    var minha = vez, alto = foiPedido ? ALTO : BAIXO;
    return abrir(nome).then(function (som) {
      if (minha !== vez || ctx.state === 'closed') return;
      var a = noContexto(hora), agora = ctx.currentTime + 0.005, pula = Math.max(0, agora - a), fonte = ctx.createBufferSource(), g = ctx.createGain();
      if (pula > ponto + TARDE) return;
      fonte.buffer = som; fonte.connect(g); g.connect(ctx.destination); g.gain.value = alto;
      if (pula) { g.gain.setValueAtTime(0, agora); g.gain.linearRampToValueAtTime(alto, agora + 0.012); }
      fonte.start(Math.max(a, agora), pula + ATRASO); tocando.push({ fonte: fonte, g: g });
      fonte.onended = function () { g.disconnect(); };
    }).catch(function () {});
  }
  function parar(dur) {
    vez++;
    tocando.splice(0).forEach(function (x) { var t = ctx.currentTime, v = x.g.gain.value; x.g.gain.cancelScheduledValues(t); x.g.gain.setValueAtTime(v, t); x.g.gain.linearRampToValueAtTime(0, t + dur); try { x.fonte.stop(t + dur + 0.01); } catch (e) {} });
  }
  function fechar(ms) { var c = ctx; setTimeout(function () { if (c.state !== 'closed') c.close().catch(function () {}); }, ms); }
  // a cena para com a aba escondida; o som para e volta junto, senão a trava cairia fora do lugar
  document.addEventListener('visibilitychange', function () { if (ctx && ctx.state !== 'closed') (document.hidden ? ctx.suspend() : ctx.resume()).catch(function () {}); });

  window.__aberturaSom = {
    EMENDA: EMENDA, ATRASO: ATRASO,
    baixar: baixar,
    // devolve quando a primeira parte está pronta para tocar, se foi ela a pedida
    ligar: function (contexto, pedido) {
      ctx = contexto; foiPedido = foiPedido || !!pedido;
      if (document.hidden) ctx.suspend().catch(function () {}); // o arquivo chegou com a aba já escondida: o ouvinte acima retoma na volta
      if (!pedido) return null;
      // uma de cada vez, na ordem em que tocam: numa rede lenta, a segunda e a saída não atrasam a primeira
      var a = abrir('abertura-a').catch(function () {});
      if (!adiante) { adiante = true; a.then(function () { return abrir('abertura-b'); }).catch(function () {}).then(function () { return baixar('abertura-saida'); }).catch(function () { adiante = false; }); }
      return a;
    },
    /** a cena recomeçou: zero é a hora do primeiro quadro */
    tocar: function (zero) { parar(0.12); tocar('abertura-a', zero, LIGA); },
    /** a parte b, com a cena no instante t na hora dada: no silêncio depois que a TV desliga, ou quando a pessoa pulou para lá */
    emendar: function (hora, t, pulou) { if (pulou) parar(0.05); tocar('abertura-b', hora + (EMENDA - t) * 1000, TRAVA); },
    /** faltam falta segundos para a luz tomar a tela */
    sair: function (hora, falta) { parar(0.35); tocar('abertura-saida', hora + (falta - SAIDA) * 1000, SAIDA); fechar(9000); },
    calar: function () { parar(0.12); fechar(400); },
  };
})();
