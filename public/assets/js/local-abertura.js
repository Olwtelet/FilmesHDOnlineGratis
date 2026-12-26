// Abertura da home, "Convergência": decide como ela toca, avisa a hora do ENTRAR e cuida da saída. Roda deferido, antes do app.js.
// A cena em si fica em local-abertura-cena.js (worker), o som em local-abertura-som.js, e o conceito em docs/TEMA.md, "Abertura".
//
// Um dos quatro modos, em window.__abertura.modo:
//   vista   a abertura já foi vista há menos de 1 h: nada toca, e o app.js só faz o fade do fundo;
//   calma   movimento reduzido ou cores forçadas: o nome branco aparece devagar, em CSS, e o ENTRAR vem 3,5 s depois do app.js;
//   gl      a cena em WebGL2, desenhada pelo worker;
//   css     a reserva, em três cópias do nome: quando não há WebGL2 no worker, a placa é lenta demais ou a cena não veio a tempo.
// O html recebe a classe do modo (abertura-gl, abertura-css), abertura-pronta quando o ENTRAR pode aparecer, abertura-revendo no
// "rever com som" e abertura-fim quando a reserva deve ir direto ao último quadro.
//
// O app.js pede a hora do ENTRAR por aoEnter (tools/patch-bundle.mjs). local-preloader.js continua sendo a rede de segurança.
(function () {
  'use strict';
  var raiz = document.documentElement;
  var camada = document.querySelector('[data-preloader="w"]');
  var caixa = document.querySelector('[data-abertura="cena"]');
  if (!camada || !caixa) return;

  var ESPERA_MS = 2800;       // à vista, sem o primeiro quadro da cena: passa para a reserva
  var RESERVA_MS = 5800;      // duração da reserva em CSS até o ENTRAR (bloco 7 do tema)
  var CALMA_MS = 3500;        // depois do app.js, como no original
  var PULO_MS = 900;          // de um pulo ao ENTRAR: o acento abre, a luz corre pelo nome, e só então o botão
  var LUZ_MS = 4000;          // a luz da saída segura a tela até a home aparecer, e nunca mais do que isto
  var BRASA_MS = 700;         // se ainda faltam texturas da home, a luz cede até uma brasa, em vez de ficar branca
  var BRASA_MAX_MS = 20000;   // e a brasa espera a home até aqui
  var PRESA_MS = 3000;        // à vista, sem a cena responder na saída: a camada não pode ficar cobrindo a home
  var CLARO_MS = 1200;        // se a cena travar no meio do mergulho, a home não espera mais do que isto
  var DPR_MAX = 2;

  var fila = null, fechar = null, claro = false, firme = false, entrou = false, pulou = false, revendo = false;
  var trabalhador = null, comecou = false, cheio = 0, saindo = false, espera = 0, relogio = null;
  var esperando = false, reviuEm = 0, volta = 0, limite = 0, devolver = false; // o "rever com som"
  var api = (window.__abertura = {
    modo: 'vista', motivo: null, marcas: {}, medidas: null,
    get entrou() { return entrou; },
    get comMusica() { return !!ligado; }, // algum gesto já ligou a trilha: então a saída também vai tocar, venha de onde vier o ENTRAR
    aoEnter: function (fn) {
      if (api.modo === 'vista' || api.modo === 'calma') setTimeout(fn, CALMA_MS);
      else if (entrou) setTimeout(fn, 400); // o app.js chegou depois do fim: dá a ele um instante para montar a home
      else fila = fn;
    },
    // o app.js entrega a função que tira a camada e acende a home. Com a cena no ar, ela espera a luz tomar a tela: na primeira
    // visita o navegador compila os shaders da home ao pintá-la, e a placa para por quase 1 s, que então cai num quadro parado
    aoFechar: function (fn) {
      if (!trabalhador || !saindo) return false;
      var feito = false, ir = function () { if (!feito) { feito = true; fechar = null; fn(); } };
      if (claro) ir(); else { fechar = ir; setTimeout(ir, CLARO_MS); }
      return true;
    },
    sair: sair,
  });
  var agora = function () { return Math.round(performance.now()); };

  function entrar() {
    raiz.classList.add('abertura-pronta');
    if (revendo) {
      revendo = false; clearTimeout(volta); clearTimeout(limite); raiz.classList.remove('abertura-revendo'); botoes.inert = false;
      if (devolver && (!document.activeElement || document.activeElement === document.body)) { // quem pediu pelo teclado volta ao ENTRAR
        var b = Array.prototype.find.call(botoes.querySelectorAll('.explore-btn-w'), function (x) { return x.getClientRects().length; });
        if (b) b.focus({ preventScroll: true });
      }
      devolver = false;
    }
    if (entrou) return;
    entrou = true; api.marcas.enter = agora();
    if (fila) { var fn = fila; fila = null; fn(); }
  }

  if (raiz.classList.contains('abertura-vista')) { caixa.remove(); return; }
  var botoes = camada.querySelector('.preloader-cont');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || matchMedia('(forced-colors: active)').matches) { api.modo = 'calma'; caixa.remove(); return; }

  // ---------------------------------------------------------------------------------------------------------------- a reserva
  function reserva(fim) {
    api.modo = 'css';
    raiz.classList.remove('abertura-gl'); raiz.classList.add('abertura-css');
    if (fim) { raiz.classList.add('abertura-fim'); return entrar(); }
    // o tempo conta da animação, e não daqui: a tarefa longa do app.js pode segurar o primeiro quadro dela
    var contando = false, contar = function () { if (!contando) { contando = true; api.marcas.inicio = agora(); setTimeout(entrar, RESERVA_MS); } };
    camada.addEventListener('animationstart', contar); setTimeout(contar, 1500);
  }
  // A cena caiu: antes do primeiro quadro, a reserva toca inteira; no meio, o nome aparece pronto; na saída, só libera a home
  function cair(motivo) {
    if (!trabalhador) return;
    api.motivo = motivo; clearInterval(relogio); trabalhador.terminate(); trabalhador = null; caixa.remove(); calar();
    if (fechar) fechar();
    if (camada.isConnected) reserva(comecou); else limpar();
  }

  // ------------------------------------------------------------------------------------------------------------------- a cena
  function medir() {
    var dpr = Math.min(window.devicePixelRatio || 1, DPR_MAX);
    // livre: onde o ENTRAR começa, em fração da altura. O lugar dele já existe antes de ele aparecer, e em pé a carta precisa acabar antes
    var topo = Array.prototype.reduce.call(botoes.querySelectorAll('.explore-btn-w'), function (y, x) { return x.getClientRects().length ? x.getBoundingClientRect().top : y; }, 0);
    return { largura: Math.max(1, Math.round(caixa.clientWidth * dpr)), altura: Math.max(1, Math.round(caixa.clientHeight * dpr)), livre: topo / (caixa.clientHeight || 1) };
  }
  var hora = function (m) { return m.quando - performance.timeOrigin; }; // a hora do worker, no relógio da página
  function limpar() { raiz.classList.remove('abertura-ativa', 'abertura-gl', 'abertura-css', 'abertura-pronta', 'abertura-fim', 'abertura-revendo', 'abertura-saindo', 'abertura-luz'); }
  var OUVIR = {
    inicio: function (m) {
      clearInterval(relogio); comecou = true; api.marcas.inicio = Math.round(m.quando - performance.timeOrigin); api.medidas = m.medidas;
    },
    trava: function () { if (!api.marcas.trava) api.marcas.trava = agora(); },
    desliga: function (m) { tocarNaHora(function (som) { som.emendar(hora(m), m.t); }); },
    saltou: function (m) { tocarNaHora(function (som) { som.emendar(hora(m), m.t, true); }); },
    reviu: function (m) { reviuEm = agora(); tocarNaHora(function (som) { som.tocar(hora(m)); }); },
    saiu: function (m) { tocarNaHora(function (som) { som.sair(hora(m), m.falta); }); },
    enter: function () { if (!saindo) entrar(); },
    claro: function () { claro = true; if (fechar) fechar(); },
    cheio: function () { cheio = agora(); },
    fim: function (m) { api.marcas.fim = agora(); api.medidas = m.medidas; trabalhador.terminate(); trabalhador = null; caixa.remove(); limpar(); },
    caiu: function (m) { cair(m.motivo); },
  };
  // O worker e o canvas nascem no script do head (pages/index.astro) e já estão se preparando; aqui o canvas entra na página
  function comecar() {
    var cena = window.__cena, ouvir = function (m) { if (OUVIR[m.tipo]) OUVIR[m.tipo](m); };
    // rede muito lenta: o nome já acendeu sozinho, pelo CSS. Recomeçar do preto o apagaria; a tela fica como está, e o botão vem
    var nome = camada.querySelector('.ab-nome');
    if (nome && +getComputedStyle(nome).opacity > 0) { if (cena && cena.worker) cena.worker.terminate(); caixa.remove(); api.modo = 'css'; api.motivo = 'o nome já estava na tela'; return setTimeout(function () { reserva(true); }, 800); }
    if (!cena || !cena.worker || cena.erro) { caixa.remove(); api.motivo = (cena && cena.erro) || 'sem worker'; return reserva(); }
    if (getComputedStyle(caixa).position !== 'fixed') { cena.worker.terminate(); caixa.remove(); api.motivo = 'sem o tema'; return reserva(); } // sem o CSS, o canvas não cobriria a tela
    trabalhador = cena.worker; caixa.appendChild(cena.tela); api.modo = 'gl';
    raiz.classList.add('abertura-gl'); // já: a mensagem do primeiro quadro só chega depois da tarefa longa do app.js
    trabalhador.onmessage = function (e) { ouvir(e.data); };
    trabalhador.onerror = function (e) { e.preventDefault(); cair('worker: ' + (e.message || 'não carregou')); };
    var m = medir();
    trabalhador.postMessage({ tipo: 'valendo', largura: m.largura, altura: m.altura, livre: m.livre, oculta: document.hidden });
    relogio = setInterval(function () { if (!document.hidden && (espera += 100) >= ESPERA_MS) cair('sem quadro em ' + ESPERA_MS + ' ms'); }, 100);
    cena.avisos.splice(0).forEach(ouvir);
  }
  var redimensionar;
  addEventListener('resize', function () {
    clearTimeout(redimensionar);
    redimensionar = setTimeout(function () { if (trabalhador && caixa.isConnected) { var m = medir(); trabalhador.postMessage({ tipo: 'tamanho', largura: m.largura, altura: m.altura, livre: m.livre }); } }, 120);
  });

  document.addEventListener('visibilitychange', function () { if (trabalhador) trabalhador.postMessage({ tipo: 'oculta', sim: document.hidden }); });

  // --------------------------------------------------------------------------------------------------------------- pular e rever
  // Letra, número, espaço e as teclas de seguir ou sair, clique ou toque: antes do ENTRAR, levam ao clímax. Nunca entram no site,
  // porque o botão ainda não existe. Volume, mídia, Tab e atalhos não contam.
  var PULA = /^(.|Enter|Escape|Backspace|Arrow\w+|Page\w+|Home|End)$/;
  function pular(e) {
    if (saindo || pulou || (entrou && !revendo) || (api.modo === 'gl' && !comecou)) return;
    if (revendo && (!reviuEm || agora() - reviuEm < 500)) return; // a reprise ainda não começou, ou é o segundo clique de um clique duplo
    if (e.type === 'keydown' ? e.repeat || e.ctrlKey || e.altKey || e.metaKey || !PULA.test(e.key) : !e.isPrimary || e.button !== 0) return;
    pulou = true; api.marcas.pulo = agora();
    if (trabalhador) {
      if (comSom(e)) ligarSom(false); // só carrega; quem toca é a resposta do worker, se a cena de fato saltou
      trabalhador.postMessage({ tipo: 'pular' });
    } else raiz.classList.add('abertura-fim');
    clearTimeout(volta); volta = setTimeout(entrar, trabalhador ? PULO_MS : 450);
  }
  document.addEventListener('keydown', pular, true);
  document.addEventListener('pointerdown', pular, true);

  // O botão só some no instante em que a reprise começa: se o som demorar ou não vier, ela toca muda, mas ninguém fica sem o ENTRAR
  var botaoRever = camada.querySelector('[data-abertura="rever"]');
  if (botaoRever) botaoRever.addEventListener('click', function (e) {
    if (!trabalhador || saindo || revendo || esperando || !entrou) return;
    esperando = true; var foi = false;
    var ir = function () {
      if (foi) return;
      foi = true; esperando = false; if (!trabalhador || saindo) return;
      revendo = true; pulou = false; reviuEm = 0; devolver = e.detail === 0;
      raiz.classList.remove('abertura-pronta'); raiz.classList.add('abertura-revendo'); botoes.inert = true;
      clearTimeout(volta); clearTimeout(limite); limite = setTimeout(function () { if (!reviuEm) entrar(); }, 1500);
      trabalhador.postMessage({ tipo: 'rever' });
    };
    ligarSom(true).then(ir, ir); setTimeout(ir, 2500);
  });

  // -------------------------------------------------------------------------------------------------------------------- o som
  // As regras de local-som.js: nada antes de um gesto, nada no toque (a não ser que a pessoa peça o som) e nada com SEM SOM. O
  // contexto nasce no próprio gesto, porque fora dele o Safari o deixa mudo; o resto vem depois, e o que chega tarde não toca.
  var arquivo = null, ligado = null, contexto = null;
  // O click do Safari não diz com que ponteiro foi feito: vale o do último aperto (detail 0 é o teclado, que não toca nada)
  var ponteiro = ''; document.addEventListener('pointerdown', function (e) { ponteiro = e.pointerType; }, true);
  function comSom(e) { return (e.pointerType || (e.type === 'click' && e.detail > 0 ? ponteiro : '')) === 'mouse' && matchMedia('(hover: hover) and (pointer: fine)').matches && !raiz.classList.contains('sons-desligados'); }
  function baixarSom() {
    return arquivo || (arquivo = new Promise(function (ok, erro) { var s = document.createElement('script'); s.src = '/assets/js/local-abertura-som.js'; s.onload = function () { ok(window.__aberturaSom); }; s.onerror = erro; document.head.appendChild(s); }));
  }
  function ligarSom(pedido) {
    var acordou;
    try { contexto = contexto || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); acordou = contexto.state === 'running' ? null : contexto.resume(); } catch (x) { return Promise.reject(x); }
    ligado = Promise.all([baixarSom(), acordou]).then(function (r) { return Promise.resolve(r[0].ligar(contexto, pedido)).then(function () { return r[0]; }); });
    ligado.catch(function () {});
    return ligado;
  }
  // se um gesto novo já trocou o pedido, o que esperava pelo antigo não vale mais: chegando tarde, cortaria a música que está tocando
  function tocarNaHora(fn) { var meu = ligado; if (meu) meu.then(function (som) { if (meu === ligado) fn(som); }).catch(function () {}); }
  function calar() { tocarNaHora(function (som) { som.calar(); }); }
  function prepararSaida() { baixarSom().then(function (som) { return som.baixar('trilha-saida'); }).catch(function () {}); }
  botoes.addEventListener('pointerover', function (e) { if (trabalhador && entrou && comSom(e) && e.target.closest('.explore-btn-w')) prepararSaida(); }); // o mouse chegou ao ENTRAR: a música da saída precisa estar aqui no clique

  // ------------------------------------------------------------------------------------------------------------------- a saída
  // No aperto do ENTRAR a câmera se inclina para o nome; se o aperto não virar clique, volta (quem avisa é local-preloader.js). No
  // clique, ela mergulha no acento, a luz toma a tela e só começa a esfriar quando a home está à vista por baixo.
  function sair(sim, e) {
    var clique = sim && !!e && e.type === 'click';
    if (firme || (sim === saindo && !clique)) return;
    saindo = sim; firme = clique;
    if (trabalhador && sim && e && comSom(e)) { if (clique) ligarSom(false); else prepararSaida(); }
    if (trabalhador) trabalhador.postMessage({ tipo: 'sair', sim: sim, firme: clique });
    if (!clique) return;
    raiz.classList.add('abertura-saindo'); api.marcas.saida = agora();
    if (!trabalhador) return;
    var semCamada = 0, quadros = 0, antes = 0, parada = 0, brasa = false, abriu = false, limpa = false;
    requestAnimationFrame(function vigiar(q) {
      if (!trabalhador) return; // 'fim' ou cair() já cuidaram de tudo
      parada += antes ? Math.min(100, q - antes) : 0; antes = q;
      if (parada > PRESA_MS && (!cheio || abriu)) return cair('saída parada');
      requestAnimationFrame(vigiar);
      if (abriu || camada.isConnected) return;
      semCamada = semCamada || agora();
      if (!cheio) return;
      if (!limpa) { limpa = true; limpar(); raiz.classList.add('abertura-luz'); } // a luz cobre a tela: a faixa do topo e o monitor voltam por baixo dela
      // com as texturas prontas, a fita da home acende 0,4 s depois de a camada sair, e a luz já pode ceder para ela passar
      var taxi = document.querySelector('[data-taxi]'), escura = taxi && getComputedStyle(taxi).visibility === 'hidden';
      var faltam = !!(window.__imagens && window.__imagens.pendentes), prontas = window.__imagens && !faltam && agora() - semCamada >= 380 && ++quadros > 6;
      if (escura && (brasa || !prontas) && agora() - cheio < (faltam || brasa ? BRASA_MAX_MS : LUZ_MS)) {
        if (faltam && !brasa && agora() - cheio > BRASA_MS) { brasa = true; api.marcas.brasa = agora(); trabalhador.postMessage({ tipo: 'abrir', ate: 0.6 }); }
        return;
      }
      abriu = true; parada = 0; api.marcas.abrir = agora(); trabalhador.postMessage({ tipo: 'abrir' });
    });
  }

  comecar();
})();
