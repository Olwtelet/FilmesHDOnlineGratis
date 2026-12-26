// Efeitos sonoros do site, no lugar da classe de som do app.js (desligada em tools/patch-bundle.mjs). Usa o Howler que o
// app.js expõe em window. São peças de televisores e contatos de chaves, gravados de verdade; quem monta os arquivos é tools/gerar-sons.mjs.
//   acionar  seletor      o clique num botão de ação ([data-sound-hover="0"]: EXPLORAR, FECHAR, VOLTAR): a TV anda um canal
//   abrir    menu-abre    o menu passa de fechado a aberto (evento fhd:menu de local-menu.js, pelo estado real dos painéis)
//   fechar   menu-fecha   o menu fecha por ação do visitante; não toca quando ele fecha porque a página está mudando
//   chave    chave        COM SOM liga a chave da mesma TV; SEM SOM desliga, e ela é a última coisa que se ouve
// Regras:
//   - só em computador com mouse ((hover: hover) e (pointer: fine)); no toque nada é baixado nem tocado;
//   - passar o ponteiro não faz som: só o que o visitante aciona;
//   - cada arquivo traz várias tomadas do mesmo gesto, e elas se revezam: o mesmo som nunca toca duas vezes seguidas. Os sete canais
//     do seletor vêm em ordem, como num seletor de verdade;
//   - nada é baixado antes de um gesto que libera o áudio (clique ou tecla comum; Alt, Ctrl, Shift e Esc não liberam);
//   - nunca acumula: sem gesto, nada entra na fila do Howler; com o áudio suspenso depois do gesto (o Howler suspende depois de
//     30 s sem som e retoma no próximo toque), só um toque por som fica à espera; um som que não carregou não toca depois;
//   - o ENTRAR da abertura em WebGL não toca aqui quando a música da saída vai tocar: ela já traz a chave da TV (local-abertura-som.js);
//   - falha de arquivo ou de áudio desliga os sons em silêncio; o site segue igual;
//   - o botão COM SOM / SEM SOM do menu silencia tudo, inclusive a música da saída da abertura. A escolha vale até recarregar a página:
//     fica na classe do <html>, que o Taxi não troca, e não em cookie nem em armazenamento (as páginas legais dizem que o site não usa outros).
// Ouve em window e em document, então a navegação do Taxi não duplica nada. A hora do último gesto é gravada em window, na
// captura, antes de local-menu.js transformar a tecla do gatilho em clique e o menu mudar de estado.
(function () {
  'use strict';

  // nome do arquivo, quantas tomadas há nele e o volume. Toda tomada tem o mesmo volume percebido no arquivo; a diferença entre os gestos é aqui
  var SOM = { acionar: ['seletor', 7, 0.28], abrir: ['menu-abre', 3, 0.26], fechar: ['menu-fecha', 3, 0.2], chave: ['chave', 2, 0.2] };
  var PASSO_MS = 500, DURA_MS = 440; // de quanto em quanto começa uma tomada (PASSO, em gerar-sons.mjs), e o quanto dela se toca
  var ATRASO_MS = 11;                // o codificador põe 529 amostras antes do som, e o navegador não as tira
  var DESPEDIDA_MS = 340;            // SEM SOM: o tempo de a chave desligar antes do silêncio
  var mouse = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : { matches: false };
  var ativacao = navigator.userActivation || null;
  var raiz = document.documentElement;

  var sons = null;
  var falhou = false;
  var pendente = {};
  var vez = {};
  var silenciar = 0;
  var ultimaAcao = -1e9;
  var navegando = -1e9;

  function desligados() { return raiz.classList.contains('sons-desligados'); }
  function mudo(sim) { if (window.Howler && typeof window.Howler.mute === 'function') window.Howler.mute(sim); }

  function carregar() {
    if (sons || falhou || desligados() || !mouse.matches || typeof window.Howl !== 'function') return;
    try {
      sons = {};
      Object.keys(SOM).forEach(function (chave) {
        var tomadas = {};
        for (var i = 0; i < SOM[chave][1]; i++) tomadas['t' + i] = [i * PASSO_MS + ATRASO_MS, DURA_MS];
        sons[chave] = new window.Howl({
          src: ['/assets/audio/' + SOM[chave][0] + '.mp3'],
          sprite: tomadas,
          volume: SOM[chave][2],
          preload: true,
          onloaderror: function () { falhou = true; },
          onplayerror: function () { pendente[chave] = false; },
          onplay: function () { pendente[chave] = false; },
        });
      });
    } catch (erro) {
      falhou = true;
      sons = null;
    }
  }

  // qual: a tomada pedida; sem ela, a próxima da fila
  function tocar(chave, qual) {
    if (!sons || falhou || desligados() || document.hidden) return;
    var som = sons[chave];
    // um som que ainda não carregou não entra na fila: tocar depois, fora de hora, é pior que não tocar
    if (!som || som.state() !== 'loaded') return;
    try {
      var ctx = window.Howler && window.Howler.ctx;
      // parado de fato ou suspendendo (o Howler marca Howler.state antes de o contexto parar)
      if (ctx && (ctx.state !== 'running' || (window.Howler.state && window.Howler.state !== 'running'))) {
        if (ativacao && !ativacao.hasBeenActive) return; // sem gesto o áudio não volta: nada na fila
        if (pendente[chave]) return; // já há um esperando a retomada
        pendente[chave] = true;
      }
      if (qual === undefined) { qual = vez[chave] || 0; vez[chave] = (qual + 1) % SOM[chave][1]; }
      som.play('t' + qual);
    } catch (erro) {
      pendente[chave] = false;
    }
  }

  // Gesto: grava a hora e, se o gesto libera o áudio, baixa os arquivos (só em computador com mouse)
  function gesto(e) {
    ultimaAcao = performance.now();
    if (e.type === 'wheel') return;
    if (e.type === 'pointerdown' && e.pointerType && e.pointerType !== 'mouse') return;
    if (e.type === 'keydown' && (ativacao ? !ativacao.isActive : /^(Control|Shift|Alt|AltGraph|Meta|OS|CapsLock|Escape|Fn|Tab)$/.test(e.key))) return;
    carregar();
  }
  window.addEventListener('pointerdown', gesto, true);
  window.addEventListener('keydown', gesto, true);
  window.addEventListener('wheel', gesto, { capture: true, passive: true });

  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var botaoSom = e.target.closest('[data-som-alternar]');
    if (botaoSom) {
      var desligar = !desligados();
      clearTimeout(silenciar);
      if (desligar) {
        // com o áudio parado há 30 s (o Howler o suspende) a chave chegaria tarde e cortada: aí o silêncio vem direto
        var H = window.Howler, vivo = !!(H && H.ctx && H.ctx.state === 'running' && (!H.state || H.state === 'running'));
        if (vivo) tocar('chave', 1); // antes da classe, que cala todos os outros já neste instante
        raiz.classList.add('sons-desligados');
        if (window.__aberturaSom) window.__aberturaSom.calar();
        silenciar = setTimeout(function () { mudo(true); }, vivo ? DESPEDIDA_MS : 0);
      } else {
        raiz.classList.remove('sons-desligados');
        mudo(false); carregar(); tocar('chave', 0);
      }
      return;
    }
    // só conta como navegação o link para outra página do site, aberto na mesma aba; o da página atual só fecha o menu, e
    // e-mail, outro site ou Ctrl+clique não trocam a página
    var link = e.target.closest('a[href]:not([target])');
    if (link && link.origin === location.origin && link.pathname !== location.pathname && !e.ctrlKey && !e.metaKey && !e.shiftKey) navegando = performance.now();
    if (!e.target.closest('[data-sound-hover="0"]')) return;
    // com o mouse a música sempre vem; pelo teclado, só se um gesto anterior já a ligou
    var ab = window.__abertura;
    if (e.target.closest('[data-preloader="btn"]') && ab && ab.modo === 'gl' && (e.detail > 0 || ab.comMusica)) return;
    tocar('acionar');
  }, true);

  document.addEventListener('fhd:menu', function (e) {
    var agora = performance.now();
    if (agora - ultimaAcao > 800) return; // só o que o visitante fez
    if (e.detail && e.detail.aberto) tocar('abrir');
    else if (agora - navegando > 1500) tocar('fechar');
  });
})();
