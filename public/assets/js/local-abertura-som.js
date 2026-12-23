// O som da abertura "Convergência", feito na hora com Web Audio: nenhum arquivo é baixado. Só é carregado depois de um gesto, por
// local-abertura.js, que diz quando cada parte toca. Tudo sai do conceito da imagem:
//   - cada lâmpada é um relé que bate e uma voz em ré; fora de lugar, as três vozes desafinam e batem uma contra a outra;
//   - enquanto as lâmpadas se juntam, o batimento fica mais lento; no fôlego as vozes quase somem; quando as cores fecham, elas
//     afinam e se calam;
//   - no escuro, o acento do Á é uma nota só, a mais aguda; a luz corre dele com um sopro, e na última letra entra o acorde inteiro;
//   - na saída as vozes se separam de novo e sobem com a câmera, até a luz tomar a tela.
// Os tempos são os de TEMPOS em local-abertura-cena.js. No kit, criar() recebe um OfflineAudioContext.
(function () {
  'use strict';
  var T = { lampadas: [0.45, 1.6, 2.7], folego: 5.0, quase: 5.9, fecha: 6.25, acento: 6.75, trava: 7.3 };
  var RE = 73.416, NOTAS = [1, 1.5, 2], LADO = [-0.6, 0.6, 0], DESVIO = [-0.021, 0.017, 0.029];
  var suave = function (a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10); };

  function criar(ctx, volume) {
    var limite = ctx.createDynamicsCompressor(), saidaGeral, seco, sala, vivos, i;
    limite.threshold.value = -12; limite.ratio.value = 8; limite.attack.value = 0.004; limite.release.value = 0.25; limite.connect(ctx.destination);
    var chiado = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = chiado.getChannelData(0), sem = 11;
    var sorte = function () { sem = (Math.imul(sem, 1664525) + 1013904223) >>> 0; return sem / 2147483648 - 1; };
    for (i = 0; i < d.length; i++) d[i] = sorte();
    // a sala: uma cauda de 3,2 s, mais escura a cada instante
    var n = Math.floor(ctx.sampleRate * 3.2), eco = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var e = eco.getChannelData(c), y = 0; for (i = 0; i < n; i++) { var u = i / n; y += (sorte() - y) * (0.5 * (1 - u) + 0.04); e[i] = y * Math.pow(1 - u, 2.6); } }

    // cada tomada tem a própria saída: parar uma apaga também o eco dela, sem encostar na seguinte
    function montar() {
      var molhado = no('Gain', { gain: 0.55 });
      saidaGeral = no('Gain', { gain: volume }); seco = no('Gain'); sala = no('Convolver', { buffer: eco }); vivos = [];
      seco.connect(saidaGeral); sala.connect(molhado); molhado.connect(saidaGeral); saidaGeral.connect(limite);
    }
    function no(tipo, p) { var x = ctx['create' + tipo](); for (var k in p) { if (x[k] && x[k].setValueAtTime) x[k].value = p[k]; else x[k] = p[k]; } return x; }
    function ligarEm(x, quanto) { x.connect(seco); if (quanto) { var g = no('Gain', { gain: quanto }); x.connect(g); g.connect(sala); } }
    function osc(tipo, f, a, b, alvo) { var o = no('Oscillator', { type: tipo, frequency: f }); o.connect(alvo); o.start(a); o.stop(b); vivos.push(o); return o; }
    function sopro(a, dur, alvo) { var s = no('BufferSource', { buffer: chiado, loop: true }); s.connect(alvo); s.start(a, 0.3); s.stop(a + dur); vivos.push(s); return s; }
    // rampas exponenciais: [instante, valor]; a primeira âncora o começo, senão a rampa partiria de quando foi agendada
    function curva(p, pontos) { p.setValueAtTime(pontos[0][1], pontos[0][0]); for (var i = 1; i < pontos.length; i++) p.exponentialRampToValueAtTime(pontos[i][1], pontos[i][0]); }
    function golpe(g, a, pico, ataque, queda) { curva(g.gain, [[a, 0.0001], [a + ataque, pico], [a + ataque + queda, 0.0001]]); }

    function rele(a, lado) {
      var pan = no('StereoPanner', { pan: lado }), g = no('Gain'), f = no('BiquadFilter', { type: 'bandpass', frequency: 1900, Q: 1.4 }), g2 = no('Gain');
      sopro(a, 0.2, f); f.connect(g); golpe(g, a, 0.5, 0.002, 0.07); g.connect(pan);
      var o = osc('sine', 120, a, a + 0.6, g2); curva(o.frequency, [[a, 120], [a + 0.14, 46]]); golpe(g2, a, 0.5, 0.004, 0.42); g2.connect(pan); ligarEm(pan, 0.5);
    }
    function vozes(a) { // a: o instante zero da cena
      T.lampadas.forEach(function (t0, k) {
        rele(a + t0, LADO[k]);
        var pan = no('StereoPanner', { pan: LADO[k] }), filtro = no('BiquadFilter', { type: 'lowpass', frequency: 260, Q: 0.8 }), g = no('Gain'), ini = a + t0, fim = a + T.acento;
        var N = 200, dur = T.fecha + 0.46 - t0, f1 = new Float32Array(N), f2 = new Float32Array(N), f3 = new Float32Array(N), v = new Float32Array(N), abre = new Float32Array(N);
        for (var j = 0; j < N; j++) {
          var t = t0 + (dur * j) / (N - 1), des = 1 + DESVIO[k] * (1 - 0.95 * suave(1.8, T.quase - 0.2, t)) * (1 - suave(T.fecha, T.fecha + 0.28, t));
          f1[j] = RE * des; f2[j] = RE * NOTAS[k] * des; f3[j] = RE * 2 * des;
          // a voz bate com a lâmpada e assenta; some no fôlego, volta baixa no "quase" e se cala quando as cores fecham
          var corpo = suave(0, 0.5, t - t0) * (1 + 0.5 * Math.exp((t0 - t) / 0.5));
          v[j] = 0.13 * corpo * (1 - 0.95 * suave(T.folego, T.folego + 0.6, t) + 0.38 * suave(T.quase - 0.25, T.quase + 0.1, t) + 0.2 * suave(T.fecha, T.fecha + 0.28, t)) * (1 - suave(T.fecha + 0.26, T.fecha + 0.46, t)) + 0.0001;
          abre[j] = 240 + 520 * suave(t0, t0 + 1.4, t) - 380 * suave(T.folego, T.folego + 0.6, t) + 260 * suave(T.quase - 0.25, T.quase + 0.1, t);
        }
        var o1 = osc('sawtooth', RE, ini, fim, filtro), o2 = osc('sawtooth', RE * NOTAS[k], ini, fim, filtro), o3 = osc('triangle', RE * 2, ini, fim, filtro);
        o1.frequency.setValueCurveAtTime(f1, ini, dur); o2.frequency.setValueCurveAtTime(f2, ini, dur); o3.frequency.setValueCurveAtTime(f3, ini, dur);
        filtro.frequency.setValueCurveAtTime(abre, ini, dur); g.gain.setValueCurveAtTime(v, ini, dur);
        filtro.connect(g); g.connect(pan); ligarEm(pan, 0.3);
      });
    }
    function acento(a) {
      [[12, 0.15, 3.2], [24.05, 0.05, 1.8], [33.1, 0.02, 0.8]].forEach(function (x) { var s = no('Gain'); osc('sine', RE * x[0], a, a + 3.4, s); golpe(s, a, x[1], 0.004, x[2]); ligarEm(s, 0.8); });
    }
    function trava(a) {
      if (a - 0.28 > ctx.currentTime) { var vem = no('Gain'), fv = no('BiquadFilter', { type: 'bandpass', frequency: 400, Q: 0.7 }); sopro(a - 0.28, 0.32, fv); curva(fv.frequency, [[a - 0.28, 400], [a, 4200]]); curva(vem.gain, [[a - 0.28, 0.0001], [a, 0.22], [a + 0.03, 0.0001]]); fv.connect(vem); ligarEm(vem, 0.4); } // a onda
      var sub = no('Gain'), o = osc('sine', 62, a, a + 6.6, sub); curva(o.frequency, [[a, 78], [a + 0.18, RE / 2]]); golpe(sub, a, 0.95, 0.01, 6.2); ligarEm(sub, 0.15);
      var ar = no('Gain'), fa = no('BiquadFilter', { type: 'lowpass', frequency: 5200 }); sopro(a, 1.2, fa); curva(fa.frequency, [[a, 5200], [a + 0.9, 300]]); fa.connect(ar); golpe(ar, a, 0.17, 0.006, 0.9); ligarEm(ar, 0.9);
      var g = no('Gain'), f = no('BiquadFilter', { type: 'lowpass', frequency: 400, Q: 0.5 });
      curva(f.frequency, [[a, 500], [a + 0.1, 3800], [a + 4.5, 900]]); curva(g.gain, [[a, 0.0001], [a + 0.03, 0.12], [a + 0.6, 0.085], [a + 2.8, 0.05], [a + 7, 0.0001]]);
      [2, 3, 4, 5.0397, 6, 8].forEach(function (m, k) { [-1, 1].forEach(function (s) { var p = no('StereoPanner', { pan: s * 0.12 * k }); osc('sawtooth', RE * m * (1 + s * 0.0011), a, a + 7.1, p); p.connect(f); }); });
      f.connect(g); ligarEm(g, 0.7);
    }
    function saida(a, dur) { // dur: quanto falta para a luz tomar a tela
      var g = no('Gain'), f = no('BiquadFilter', { type: 'bandpass', frequency: 260, Q: 0.9 });
      sopro(a, dur + 0.6, f); curva(f.frequency, [[a, 260], [a + dur, 5200], [a + dur + 0.53, 420]]);
      curva(g.gain, [[a, 0.0001], [a + dur, 0.34], [a + dur + 0.53, 0.0001]]); f.connect(g); ligarEm(g, 0.8);
      DESVIO.forEach(function (x, k) {
        var v = no('Gain'), p = no('StereoPanner', { pan: LADO[k] }), lp = no('BiquadFilter', { type: 'lowpass', frequency: 500 }), o = osc('sawtooth', RE * 2 * NOTAS[k], a, a + dur + 0.5, lp);
        curva(o.frequency, [[a, RE * 2 * NOTAS[k]], [a + dur, RE * 4 * NOTAS[k] * (1 + x * 2)]]); curva(lp.frequency, [[a, 500], [a + dur, 3800]]);
        curva(v.gain, [[a, 0.0001], [a + dur * 0.95, 0.075], [a + dur + 0.4, 0.0001]]); lp.connect(v); v.connect(p); ligarEm(p, 0.7);
      });
      var b = no('Gain'), s = osc('sine', 74, a + dur - 0.02, a + dur + 2.3, b); curva(s.frequency, [[a + dur - 0.02, 74], [a + dur + 0.3, 34]]); golpe(b, a + dur - 0.02, 0.75, 0.02, 1.7); ligarEm(b, 0.3);
    }
    // apaga a tomada atual, com o eco, em em..em+dur, e deixa outra pronta
    function parar(em, dur) {
      var velha = saidaGeral, tocando = vivos; dur = dur || 0.12;
      velha.gain.setValueAtTime(volume, em); velha.gain.linearRampToValueAtTime(0, em + dur);
      tocando.forEach(function (o) { try { o.stop(em + dur + 0.01); } catch (x) {} });
      setTimeout(function () { velha.disconnect(); }, (dur + 0.5) * 1000); montar();
    }
    volume = volume || 0.6; montar();
    return { volume: function (v) { if (v !== volume) { parar(ctx.currentTime); volume = v; saidaGeral.gain.value = v; } }, vozes: vozes, acento: acento, trava: trava, saida: saida, parar: parar };
  }

  // Na página. As horas chegam no relógio dela (performance.now), já com a resposta do worker: o que passou do ponto não toca.
  var TARDE = 0.12, ctx = null, som = null, foiPedido = false;
  var ate = function (hora) { return (hora - performance.now()) / 1000; };
  var fechar = function (ms) { var c = ctx; setTimeout(function () { if (c.state !== 'closed') c.close().catch(function () {}); }, ms); };
  // a cena para com a aba escondida; o som para e volta junto, senão o acorde cairia fora da trava
  document.addEventListener('visibilitychange', function () { if (ctx && ctx.state !== 'closed') (document.hidden ? ctx.suspend() : ctx.resume()).catch(function () {}); });
  window.__aberturaSom = {
    T: T, criar: criar,
    // volume: 0,6 quando a pessoa pediu o som; 0,26 quando ele só acompanha um clique, perto do volume dos outros sons do site
    ligar: function (contexto, pedido) { ctx = contexto; foiPedido = foiPedido || !!pedido; var v = foiPedido ? 0.6 : 0.26; if (som) som.volume(v); else som = criar(ctx, v);
      if (document.hidden) ctx.suspend().catch(function () {}); }, // o arquivo chegou com a aba já escondida: o ouvinte acima retoma na volta
    tocar: function (zero) {
      var a = ctx.currentTime + ate(zero) + 0.02; som.parar(ctx.currentTime);
      if (a + T.lampadas[0] > ctx.currentTime) som.vozes(a);
      if (a + T.acento > ctx.currentTime) som.acento(a + T.acento);
      if (a + T.trava > ctx.currentTime) som.trava(a + T.trava);
    },
    trava: function (hora) {
      var falta = ate(hora), a = ctx.currentTime + Math.max(0.01, falta), antes = T.trava - T.acento; som.parar(ctx.currentTime); if (falta < -TARDE) return;
      if (falta > antes) som.acento(a - antes);
      som.trava(a);
    },
    sair: function (hora, falta) { var dur = falta + ate(hora); som.parar(ctx.currentTime, 0.5); if (dur > 0.2) som.saida(ctx.currentTime + 0.005, dur); fechar(6000); },
    calar: function () { if (som) { som.parar(ctx.currentTime); fechar(400); } },
  };
})();
