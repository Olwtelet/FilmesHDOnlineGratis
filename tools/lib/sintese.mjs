// Síntese e mixagem fora do tempo real, em 48 kHz estéreo, para tools/gerar-trilha.mjs. Sem dependência e sem amostra de terceiros.
// Uma Faixa são dois Float32Array. Os instrumentos pintam numa faixa, a partir do zero dela; os efeitos devolvem outra ou mudam a que recebem.
export const TAXA = 48000;
const { PI, sin, cos, exp, tanh, floor, max, min, abs, pow, sqrt, round } = Math, TAU = 2 * PI;
export const db = (v) => pow(10, v / 20);
export const limita = (x, a = 0, b = 1) => max(a, min(b, x));
export const s3 = (a, b, x) => { x = limita((x - a) / (b - a)); return x * x * (3 - 2 * x); };
/** Reta entre pontos [t, valor] */
export const pontos = (...p) => (t) => { if (t <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (t < p[i][0]) return p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * (t - p[i - 1][0])) / (p[i][0] - p[i - 1][0]); return p[p.length - 1][1]; };

/** Afinada pelo tom da carta de teste: o si5 tem 1000 Hz exatos, e o lá4, 445,45 Hz. nota('G#3') */
export function nota(n) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n), midi = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1);
  return 1000 * pow(2, (midi - 83) / 12);
}
/** Acaso com semente: a trilha sai sempre igual */
export function sorteador(semente) { let s = semente >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Faixa {
  constructor(seg) { this.n = round(seg * TAXA); this.L = new Float32Array(this.n); this.R = new Float32Array(this.n); }
  somar(f, ganho = 1, em = 0) { const d = round(em * TAXA); for (let i = max(0, -d), n = min(f.n, this.n - d); i < n; i++) { this.L[i + d] += f.L[i] * ganho; this.R[i + d] += f.R[i] * ganho; } return this; }
  /** volume no tempo */
  ganho(g) { for (let i = 0; i < this.n; i++) { const v = g(i / TAXA); this.L[i] *= v; this.R[i] *= v; } return this; }
  /** quanto do estéreo sobra: 0 é mono, 1 é tudo */
  largura(g) { for (let i = 0; i < this.n; i++) { const m = (this.L[i] + this.R[i]) / 2, s = ((this.L[i] - this.R[i]) / 2) * g(i / TAXA); this.L[i] = m + s; this.R[i] = m - s; } return this; }
  inverter() { this.L.reverse(); this.R.reverse(); return this; }
  copia() { const f = new Faixa(0); f.n = this.n; f.L = this.L.slice(); f.R = this.R.slice(); return f; }
  pico() { let p = 0; for (let i = 0; i < this.n; i++) p = max(p, abs(this.L[i]), abs(this.R[i])); return p; }
}
const lados = (p) => { const a = ((limita(p, -1, 1) + 1) * PI) / 4; return [cos(a), sin(a)]; }; // potência constante

// -------------------------------------------------------------------------------------------------------------------- filtros
/** Filtro de estado, dois polos: 'baixa', 'alta' ou 'faixa' */
export class Estado {
  constructor() { this.x = this.y = 0; }
  passa(v, f, q, tipo) {
    const g = Math.tan((PI * min(f, TAXA * 0.45)) / TAXA), k = 1 / q, v3 = v - this.y, v1 = (this.x + g * v3) / (1 + g * (g + k)), v2 = this.y + g * v1;
    this.x = 2 * v1 - this.x; this.y = 2 * v2 - this.y; return tipo === 'baixa' ? v2 : tipo === 'faixa' ? k * v1 : v - k * v1 - v2;
  }
}
/** freq pode ser uma função do tempo */
export function filtrar(f, tipo, freq, q = 0.707) { const A = new Estado(), B = new Estado(), fx = typeof freq === 'function' ? freq : () => freq; let v = fx(0); for (let i = 0; i < f.n; i++) { if (!(i & 15)) v = fx(i / TAXA); f.L[i] = A.passa(f.L[i], v, q, tipo); f.R[i] = B.passa(f.R[i], v, q, tipo); } return f; }
/** Realce em volta de freq, em dB */
export function realce(f, freq, ganhoDb, q) { const A = new Estado(), B = new Estado(), g = db(ganhoDb) - 1; for (let i = 0; i < f.n; i++) { f.L[i] += g * A.passa(f.L[i], freq, q, 'faixa'); f.R[i] += g * B.passa(f.R[i], freq, q, 'faixa'); } return f; }
export function saturar(f, forca) { const k = tanh(forca); for (let i = 0; i < f.n; i++) { f.L[i] = tanh(f.L[i] * forca) / k; f.R[i] = tanh(f.R[i] * forca) / k; } return f; }
/** Abaixo de freq, mono: o grave não anda pelo estéreo */
export function graveMono(f, freq) { const A = new Estado(); for (let i = 0; i < f.n; i++) { const m = (f.L[i] + f.R[i]) / 2, s = A.passa((f.L[i] - f.R[i]) / 2, freq, 0.707, 'alta'); f.L[i] = m + s; f.R[i] = m - s; } return f; }

// ---------------------------------------------------------------------------------------------------------------- instrumentos
/** Seno com frequência, volume e lado no tempo */
export function tom(f, { freq, env, lado = () => 0, segundo = 0 }) { let a = 0; for (let i = 0; i < f.n; i++) { const t = i / TAXA, [l, r] = lados(lado(t)), y = (sin(a) + segundo * sin(2 * a)) * env(t); a += (TAU * freq(t)) / TAXA; f.L[i] += y * l; f.R[i] += y * r; } return f; }
/** Ruído filtrado, com corte, volume e lado no tempo */
export function sopro(f, { tipo = 'faixa', corte, q = 0.8, env, lado = () => 0, largo = false }, acaso) { const A = new Estado(), B = new Estado(); let fc = 0, l = 0, r = 0; for (let i = 0; i < f.n; i++) { const t = i / TAXA; if (!(i & 15)) { fc = corte(t); [l, r] = lados(lado(t)); } const e = env(t), x = acaso() * 2 - 1; f.L[i] += A.passa(x, fc, q, tipo) * e * l; f.R[i] += B.passa(largo ? acaso() * 2 - 1 : x, fc, q, tipo) * e * r; } return f; }

/** Martelo de feltro numa corda dupla: até 36 parciais um pouco esticados, os agudos morrendo antes, cada um com o som pronto e a cauda de um piano, e a batida surda do feltro */
export function martelo(f, { f0, lado = 0, brilho = 1 }, acaso) {
  const P = [], [l, r] = lados(lado); const fecha = 0.28 * brilho * min(1, pow(f0 / 330, 0.7)), K = min(36, floor(6500 / f0)); for (let k = 1; k <= max(6, K); k++) { const fk = k * f0 * sqrt(1 + 0.00035 * k * k); if (fk < 16000) for (const c of [-0.7, 0.7]) P.push([fk * pow(2, c / 1200), exp(-fecha * k) * abs(sin((PI * k) / 8.3)) + 0.001, (2.6 / (1 + 0.35 * k * min(1, f0 / 250))) * pow(250 / f0, 0.3), acaso() * 0.6, c < 0 ? 1.15 : 0.85]); }
  const F = new Estado(); let soma = 0; for (const p of P) soma += p[1];
  for (let i = 0; i < f.n; i++) {
    const t = i / TAXA; let a = 0, b = 0; for (const p of P) { const y = p[1] * (0.7 * exp(-t / (p[2] * 0.3)) + 0.3 * exp(-t / (p[2] * 1.3))) * sin(TAU * p[0] * t + p[3] * (1 - exp(-t * 400))); a += y * p[4]; b += y * (2 - p[4]); }
    const e = min(1, t / 0.0025), n = F.passa((acaso() * 2 - 1) * exp(-t / 0.008), 600, 0.7, 'baixa') * soma * 0.25; f.L[i] += (a * e + n) * l; f.R[i] += (b * e + n) * r;
  }
  return f;
}
/** Uma barra de vidro tocada. brilho segue o da barra na carta: o branco brilha, o azul é fosco. desvios: um por canhão que forma a cor, em cents no tempo */
export function vidro(f, { f0, T, lado = 0, brilho = 1, ligada = false, desvios = [() => 0] }, acaso) {
  const R = [1, 2.32, 4.25, 6.63], A = [1, 0.34, 0.17, 0.07], Q = [1, 0.45, 0.22, 0.1], [l, r] = lados(lado), toque = new Estado(), fases = desvios.map(() => 0), k = 1 / desvios.length, mole = ligada ? 0.014 : 0.0012; let raz = desvios.map(() => 1);
  for (let i = 0; i < f.n; i++) {
    const t = i / TAXA; if (!(i & 15)) raz = desvios.map((d) => pow(2, d(t) / 1200)); let a = 0, b = 0;
    fases.forEach((fase, j) => {
      let y = 0; for (let p = 0; p < 4; p++) if (f0 * R[p] < 17000) y += A[p] * (p ? brilho : 1) * exp(-t / (T * Q[p])) * sin(TAU * R[p] * fase); // cada parcial na própria razão
      y += 0.35 * exp(-t / (T * 0.7)) * sin(TAU * fase + (0.1 + 0.5 * exp(-t / 0.15)) * sin(TAU * fase)); const abre = 0.06 * sin(TAU * 0.9 * t + j * 2); a += y * (1 + abre); b += y * (1 - abre); fases[j] = fase + (f0 * raz[j]) / TAXA;
    });
    const e = k * min(1, t / mole), n = ligada ? 0 : toque.passa((acaso() * 2 - 1) * exp(-t / 0.0015), 3000, 1, 'faixa') * 0.3; f.L[i] += (a * e + n) * l; f.R[i] += (b * e + n) * r;
  }
  return f;
}
const blep = (t, dt) => (t < dt ? ((t /= dt), t + t - t * t - 1) : t > 1 - dt ? ((t = (t - 1) / dt), t * t + t + t + 1) : 0), serra = (p, dt) => 2 * p - 1 - blep(p, dt);
/** Cordas: cinco arcos por nota, cada um andando sozinho na afinação e entrando na sua hora; o vibrato só nasce depois. env(t) é também a força do arco */
export function cordas(f, { notas, ataque = 0.09, dur, solta = 0.3, env = () => 1, claro = 1, centro = 0 }, acaso) {
  for (const f0 of notas) for (let v = 0; v < 5; v++) {
    const [l, r] = lados(centro + (v - 2) * 0.42), entra = acaso() * 0.035, h1 = 0.1 + acaso() * 0.5, h2 = 0.1 + acaso() * 0.5, p1 = acaso() * TAU, p2 = acaso() * TAU, F = new Estado(), G = new Estado(), arco = new Estado(); let fase = acaso(), raz = 1, forca = 0;
    for (let i = 0; i < f.n; i++) {
      const t = i / TAXA - entra; if (t < 0) continue;
      if (!(i & 15)) { raz = pow(2, (4 * (sin(TAU * h1 * t + p1) + 0.6 * sin(TAU * h2 * t + p2)) + 7 * s3(0.5, 1.3, t) * sin(TAU * (5.2 + v * 0.07) * t + p1)) / 1200); forca = env(t) * s3(0, ataque * 1.6, t) * (t > dur ? exp(-(t - dur) / solta) : 1); if (t > dur && forca < 1e-4) break; }
      const dt = (f0 * raz) / TAXA; fase += dt; if (fase >= 1) fase -= 1;
      const y = G.passa(F.passa(serra(fase, dt), (700 + 2700 * min(1, forca)) * claro, 0.6, 'baixa'), 5200, 0.7, 'baixa') + arco.passa(acaso() * 2 - 1, 2.2 * f0, 2, 'faixa') * 0.05; f.L[i] += y * forca * l * 0.2; f.R[i] += y * forca * r * 0.2;
    }
  }
  realce(f, 290, 4, 2.5); realce(f, 480, 3, 3); realce(f, 2600, 5, 1.1); return f;
}
/** Baixo redondo, com segundo e terceiro harmônicos para existir em alto-falante pequeno */
export function baixo(f, { f0, dur, solta = 0.12, queda = 0, tau = 1e9, ataque = 0.012 }) { let a = 0; const k = tanh(1.8); for (let i = 0; i < f.n; i++) { const t = i / TAXA; a += (TAU * f0 * (1 + queda * exp(-t / 0.022))) / TAXA; const y = tanh(1.8 * (sin(a) + 0.35 * sin(2 * a) + 0.18 * sin(3 * a))) / k, e = s3(0, ataque, t) * exp(-t / tau) * (t > dur ? exp(-(t - dur) / solta) : 1); f.L[i] += y * e; f.R[i] += y * e; } return f; }
/** Um relé: três modos da lâmina, o baque da caixa e o repique do contato */
export function rele(f, { baque = [140, 70, 0.04], modos = [[420, 0.009], [910, 0.006], [1730, 0.003]], repique = 0.028 }, acaso) { const N = new Estado(); let a = 0; for (let i = 0; i < f.n; i++) { const t = i / TAXA, bate = (x) => (x < 0 ? 0 : modos.reduce((y, [m, tau], k) => y + (exp(-x / tau) * sin(TAU * m * x)) / (1 + k * 0.4), 0) + N.passa(acaso() * 2 - 1, 2600, 0.8, 'faixa') * exp(-x / 0.0025)); a += (TAU * (baque[1] + (baque[0] - baque[1]) * exp(-t / baque[2]))) / TAXA; const y = 0.5 * bate(t) + 0.2 * bate(t - repique) + 0.9 * sin(a) * exp(-t / (baque[2] * 1.6)) * min(1, t / 0.002); f.L[i] += y; f.R[i] += y; } return f; }

// -------------------------------------------------------------------------------------------------------------------- espaço
/** Eco que alterna os lados, cada volta mais escura */
export function eco(f, seg, volta) {
  const s = new Faixa(0), N = round(seg * TAXA), bl = new Float32Array(N), br = new Float32Array(N), A = [0, 1, 2, 3].map(() => new Estado()); s.n = f.n; s.L = new Float32Array(f.n); s.R = new Float32Array(f.n);
  for (let i = 0; i < f.n; i++) { const k = i % N, l = bl[k], r = br[k]; s.L[i] = l; s.R[i] = r; bl[k] = A[1].passa(A[0].passa((f.L[i] + f.R[i]) * 0.7 + r * volta, 2400, 0.7, 'baixa'), 300, 0.7, 'alta'); br[k] = A[3].passa(A[2].passa(l * volta, 2400, 0.7, 'baixa'), 300, 0.7, 'alta'); }
  return s;
}
/** Sala: difusão na entrada e 16 atrasos realimentados por uma matriz de Hadamard, com modulação lenta. rt e agudos: segundos até -60 dB em 500 Hz e em 4 kHz. Normalizada: um estalo sai com a energia que entrou */
export function sala(f, { rt, agudos, pre = 0.028, tamanho = 1 }) {
  const s = new Faixa(0), M = 16, D = [1433, 1601, 1759, 1867, 2053, 2161, 2251, 2399, 2521, 2617, 2749, 2903, 3061, 3203, 3373, 3527].map((d) => round(d * tamanho)), linhas = D.map((d) => new Float32Array(d + 32)), lp = new Float32Array(M), y = new Float32Array(M); s.n = f.n; s.L = new Float32Array(f.n); s.R = new Float32Array(f.n);
  // por linha: o ganho no grave, e o polo que leva o agudo ao decaimento pedido em 4 kHz
  const g0 = D.map((d) => pow(10, (-3 * d) / (rt * TAXA))), polo = D.map((d, k) => { const alvo = pow(10, (-3 * d) / (agudos * TAXA)) / g0[k], c = cos((TAU * 4000) / TAXA), q = alvo * alvo, b = (2 * q * c - 2) / (1 - q); return -b / 2 - sqrt(max(0, (b * b) / 4 - 1)); });
  const dif = [142, 107, 379, 277].map((d) => [0, 1].map((c) => ({ b: new Float32Array(d + c * 13), i: 0 }))), difundir = (x, c) => { for (const p of dif) { const o = p[c], z = o.b[o.i], v = x - z * 0.62; o.b[o.i] = v; o.i = (o.i + 1) % o.b.length; x = z + v * 0.62; } return x; };
  const np = round(pre * TAXA), norma = sqrt(1 - pow(10, (-6 * 2400 * tamanho) / (rt * TAXA))) * 1.42;
  for (let i = 0; i < f.n; i++) {
    const xl = difundir(i >= np ? f.L[i - np] : 0, 0), xr = difundir(i >= np ? f.R[i - np] : 0, 1); let l = 0, r = 0;
    for (let k = 0; k < M; k++) { const b = linhas[k], N = b.length, m = k < 8 ? 6 * (1 + sin((TAU * (0.3 + k * 0.085) * i) / TAXA + k)) : 0; let p = i - D[k] - m; p = ((p % N) + N) % N; const q = floor(p), u = p - q, v = b[q] * (1 - u) + b[(q + 1) % N] * u; lp[k] = v * (1 - polo[k]) + lp[k] * polo[k]; y[k] = lp[k] * g0[k]; if (k & 1) r += (k & 2 ? 1 : -1) * v; else l += (k & 2 ? 1 : -1) * v; }
    for (let h = 1; h < M; h <<= 1) for (let a = 0; a < M; a += h << 1) for (let j = a; j < a + h; j++) { const p = y[j], q = y[j + h]; y[j] = p + q; y[j + h] = p - q; }
    for (let k = 0; k < M; k++) linhas[k][i % linhas[k].length] = y[k] * 0.25 + (k & 1 ? xr : xl) * 0.35;
    s.L[i] = l * norma; s.R[i] = r * norma;
  }
  return s;
}

// ---------------------------------------------------------------------------------------------------------- acabamento e medida
/** Limitador que olha 3 ms à frente. Devolve quantos dB segurou no pior ponto */
export function limitador(f, tetoDb) {
  const T = db(tetoDb), N = round(0.003 * TAXA), alvo = new Float32Array(f.n), m = new Float32Array(f.n), jan = new Float32Array(N).fill(1), fila = [], sobe = 1 - exp(-1 / (0.12 * TAXA)); let g = 1, soma = N, pior = 1;
  for (let i = 0; i < f.n; i++) alvo[i] = min(1, T / max(abs(f.L[i]), abs(f.R[i]), 1e-9));
  for (let i = f.n - 1, ini = 0; i >= 0; i--) { while (fila.length > ini && alvo[fila[fila.length - 1]] >= alvo[i]) fila.pop(); fila.push(i); while (fila[ini] > i + N) ini++; m[i] = alvo[fila[ini]]; }
  for (let i = 0; i < f.n; i++) { g = m[i] < g ? m[i] : g + sobe * (m[i] - g); soma += g - jan[i % N]; jan[i % N] = g; const v = min(soma / N, alvo[i]); pior = min(pior, v); f.L[i] *= v; f.R[i] *= v; }
  return 20 * Math.log10(pior);
}
const K = (x) => { const bq = (b0, b1, b2, a1, a2, e) => { const o = new Float32Array(e.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < e.length; i++) { const v = b0 * e[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = e[i]; y2 = y1; y1 = v; o[i] = v; } return o; }; return bq(1, -2, 1, -1.99004745483398, 0.99007225036621, bq(1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585, x)); };
const L = (p) => -0.691 + 10 * Math.log10(p + 1e-12);
/** Volume segundo a BS.1770: integrado, com as duas portas, e o momentâneo (400 ms) por instante */
export function volume(f) {
  const a = K(f.L), b = K(f.R), N = round(0.4 * TAXA), P = round(0.05 * TAXA), bl = [], ac = new Float64Array(f.n + 1); for (let i = 0; i < f.n; i++) ac[i + 1] = ac[i] + a[i] * a[i] + b[i] * b[i];
  for (let i = 0; i + N <= f.n; i += P) bl.push((ac[i + N] - ac[i]) / N); const md = (v) => v.reduce((x, y) => x + y, 0) / max(1, v.length), g1 = bl.filter((p) => L(p) > -70), rel = L(md(g1)) - 10;
  return { integrado: L(md(g1.filter((p) => L(p) > rel))), maximo: L(bl.reduce((x, y) => max(x, y), 0)), em: (t0, t1) => L((ac[min(f.n, round(t1 * TAXA))] - ac[round(t0 * TAXA)]) / max(1, round((t1 - t0) * TAXA))) };
}
/** Pico entre as amostras, por interpolação de 4 vezes */
export function picoReal(f) { let p = f.pico(); for (const x of [f.L, f.R]) for (let i = 1; i < f.n - 2; i++) if (abs(x[i]) > 0.5) for (const u of [0.25, 0.5, 0.75]) { const c1 = 0.5 * (x[i + 1] - x[i - 1]), c2 = x[i - 1] - 2.5 * x[i] + 2 * x[i + 1] - 0.5 * x[i + 2], c3 = 0.5 * (x[i + 2] - x[i - 1]) + 1.5 * (x[i] - x[i + 1]); p = max(p, abs(((c3 * u + c2) * u + c1) * u + x[i])); } return 20 * Math.log10(p); }
/** Amplitude de uma frequência num trecho, em dBFS (Goertzel com janela de Hann) */
export function parcial(f, freq, t0, t1) { const a = round(t0 * TAXA), n = round((t1 - t0) * TAXA), w = (TAU * freq) / TAXA, c = 2 * cos(w); let s1 = 0, s2 = 0; for (let i = 0; i < n; i++) { const v = ((f.L[a + i] + f.R[a + i]) / 2) * (0.5 - 0.5 * cos((TAU * i) / n)) + c * s1 - s2; s2 = s1; s1 = v; } return 20 * Math.log10((sqrt(max(0, s1 * s1 + s2 * s2 - c * s1 * s2)) * 4) / n + 1e-9); }
