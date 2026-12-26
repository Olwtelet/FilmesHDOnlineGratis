// A mesa de som dos geradores (tools/gerar-sons.mjs e tools/gerar-trilha.mjs), fora do tempo real, em 48 kHz estéreo e sem dependência.
// Lê gravações, muda a afinação delas, põe cada uma num espaço, mistura e mede. Uma Faixa são dois Float32Array. O único som gerado aqui
// é o tom da carta de teste (tom), que na vida real também é um seno.
import fs from 'node:fs';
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
  inverter() { this.L.reverse(); this.R.reverse(); return this; } // ao contrário no tempo: filtrar assim, ida e volta, não gira a fase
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

// ----------------------------------------------------------------------------------------------------------------- o tom da carta
/** Seno com frequência, volume e lado no tempo */
export function tom(f, { freq, env, lado = () => 0, segundo = 0 }) { let a = 0; for (let i = 0; i < f.n; i++) { const t = i / TAXA, [l, r] = lados(lado(t)), y = (sin(a) + segundo * sin(2 * a)) * env(t); a += (TAU * freq(t)) / TAXA; f.L[i] += y * l; f.R[i] += y * r; } return f; }
// ---------------------------------------------------------------------------------------------------------------- as gravações
const guardadas = new Map();
/** Um WAV de 16, 24 ou 32 bits, com um canal ou mais, na taxa dele: { t, n, canais } */
export function ler(caminho) {
  if (guardadas.has(caminho)) return guardadas.get(caminho);
  const b = fs.readFileSync(caminho); let o = 12, f = null, d = null;
  if (b.toString('latin1', 0, 4) !== 'RIFF') throw new Error('não é WAV: ' + caminho);
  while (o + 8 <= b.length) {
    const id = b.toString('latin1', o, o + 4), n = b.readUInt32LE(o + 4);
    if (id === 'fmt ') { f = { tipo: b.readUInt16LE(o + 8), c: b.readUInt16LE(o + 10), t: b.readUInt32LE(o + 12), b: b.readUInt16LE(o + 22) }; if (f.tipo === 0xfffe) f.tipo = b.readUInt16LE(o + 32); }
    if (id === 'data') { d = b.subarray(o + 8, min(b.length, o + 8 + n)); break; }
    o += 8 + n + (n & 1);
  }
  const B = f.b / 8, n = floor(d.length / (f.c * B)), canais = Array.from({ length: f.c }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) for (let c = 0; c < f.c; c++) { const q = (i * f.c + c) * B; canais[c][i] = f.tipo === 3 ? d.readFloatLE(q) : B === 2 ? d.readInt16LE(q) / 32768 : B === 3 ? d.readIntLE(q, 3) / 8388608 : d.readInt32LE(q) / 2147483648; }
  const g = { caminho, t: f.t, n, canais }; guardadas.set(caminho, g); return g;
}
const mono = (g) => { if (!g.mono) { g.mono = new Float32Array(g.n); for (const c of g.canais) for (let i = 0; i < g.n; i++) g.mono[i] += c[i] / g.canais.length; } return g.mono; };
/** Volume RMS de um trecho da gravação, em dBFS */
export function rms(g, de, ate) { const x = mono(g), a = round(de * g.t), z = min(g.n, round(ate * g.t)); let s = 0; for (let i = a; i < z; i++) s += x[i] * x[i]; return 10 * Math.log10(s / max(1, z - a) + 1e-14); }
/** A hora em que o som passa de uma fração do próprio pico: o ataque */
export function ataque(g, fracao = 0.3, de = 0, ate = Infinity) { const x = mono(g), a = round(de * g.t), z = min(g.n, ate === Infinity ? g.n : round(ate * g.t)); let p = 0; for (let i = a; i < z; i++) p = max(p, abs(x[i])); for (let i = a; i < z; i++) if (abs(x[i]) >= p * fracao) return i / g.t; return de; }
/** A altura medida, perto da esperada, por autocorrelação: a mediana de cinco janelas, porque o vibrato anda */
export function altura(g, perto) {
  if (g.hz) return g.hz; const x = mono(g), a = ataque(g, 0.4), L0 = floor(g.t / (perto * 1.25)), L1 = Math.ceil(g.t / (perto / 1.25)), M = max(L1 * 4, round(0.05 * g.t)), v = [];
  const curto = (g.n / g.t - a) < 2.6; for (const d of curto ? [0.05, 0.08, 0.11, 0.14, 0.17] : [0.5, 0.8, 1.1, 1.5, 1.9]) {
    const i0 = round((a + d) * g.t); if (i0 + M + L1 + 2 > g.n) continue; const r = []; let melhor = -1, k = 0;
    for (let l = L0 - 1; l <= L1 + 1; l++) { let s = 0, e = 0, h = 0; for (let i = i0; i < i0 + M; i++) { s += x[i] * x[i + l]; e += x[i] * x[i]; h += x[i + l] * x[i + l]; } r[l] = s / sqrt(e * h + 1e-20); if (l >= L0 && l <= L1 && r[l] > melhor) { melhor = r[l]; k = l; } }
    const q = (r[k - 1] - r[k + 1]) / (2 * (r[k - 1] - 2 * r[k] + r[k + 1])); if (melhor > 0.7) v.push(g.t / (k + q));
  }
  if (!v.length) throw new Error('sem altura clara: ' + g.caminho); v.sort((p, q) => p - q); return (g.hz = v[v.length >> 1]);
}
// sinc com janela de Blackman, em tabela
const MEIA = 16, FINO = 256, NUCLEO = new Float64Array((MEIA + 1) * FINO + 2); for (let i = 0; i < NUCLEO.length; i++) { const x = i / FINO; NUCLEO[i] = x >= MEIA ? 0 : (x ? sin(PI * x) / (PI * x) : 1) * (0.42 + 0.5 * cos((PI * x) / MEIA) + 0.08 * cos((TAU * x) / MEIA)); }
/** Toca a gravação na faixa: a partir de `de` (segundos da gravação), `cents` acima da altura original (função do tempo), com volume, lado (número ou função do tempo) e largura */
export function tocar(f, g, { de = 0, cents = () => 0, env = () => 1, lado = 0, largura = 1 }) {
  const a = g.canais[0], b = g.canais[1] ?? a, onde = typeof lado === 'function' ? lado : () => lado; let p = de * g.t, passo = 0, gl = 1, gr = 1;
  for (let i = 0; i < f.n; i++, p += passo) {
    if (!(i & 15)) { const [l, r] = lados(onde(i / TAXA)); gl = l * Math.SQRT2; gr = r * Math.SQRT2; passo = (g.t / TAXA) * pow(2, cents(i / TAXA) / 1200); } if (p >= g.n + MEIA) break; const e = env(i / TAXA); if (!e) continue;
    const esc = min(1, 1 / passo), W = MEIA / esc, i0 = max(0, Math.ceil(p - W)), i1 = min(g.n - 1, floor(p + W)); let x = 0, y = 0;
    for (let k = i0; k <= i1; k++) { const u = abs(k - p) * esc * FINO, q = floor(u), v = NUCLEO[q] + (NUCLEO[q + 1] - NUCLEO[q]) * (u - q); x += a[k] * v; y += b[k] * v; }
    const m = ((x + y) / 2) * esc, s = ((x - y) / 2) * esc * largura; f.L[i] += (m + s) * e * gl; f.R[i] += (m - s) * e * gr;
  }
  return f;
}

// -------------------------------------------------------------------------------------------------------------------- espaço
function fft(re, im, volta) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  const C = new Float64Array(n / 2), Z = new Float64Array(n / 2); for (let i = 0; i < n / 2; i++) { C[i] = cos((TAU * i) / n); Z[i] = (volta ? 1 : -1) * sin((TAU * i) / n); }
  for (let L = 2, st = n >> 1; L <= n; L <<= 1, st >>= 1) for (let i = 0; i < n; i += L) for (let k = 0, w = 0, h = L >> 1; k < h; k++, w += st) { const p = i + k, q = p + h, u = re[q] * C[w] - im[q] * Z[w], v = re[q] * Z[w] + im[q] * C[w]; re[q] = re[p] - u; im[q] = im[p] - v; re[p] += u; im[p] += v; }
  if (volta) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
/** Convolução de um canal com uma resposta, por transformada; o resultado tem o tamanho da entrada */
function convoluir(x, h) { let N = 1; while (N < x.length + h.length) N <<= 1; const re = new Float64Array(N), im = new Float64Array(N); re.set(x); im.set(h); fft(re, im); // os dois reais numa transformada só
  const A = new Float64Array(N), B = new Float64Array(N); for (let k = 0; k < N; k++) { const j = (N - k) & (N - 1), xr = (re[k] + re[j]) / 2, xi = (im[k] - im[j]) / 2, hr = (im[k] + im[j]) / 2, hi = (re[j] - re[k]) / 2; A[k] = xr * hr - xi * hi; B[k] = xr * hi + xi * hr; }
  fft(A, B, true); return Float32Array.from(A.subarray(0, x.length)); }
/** A acústica de um lugar real, da resposta em B-Format (W, X, Y, Z): dois microfones cardioides virtuais abertos em 55 graus. O som direto sai,
 *  porque ele já está na mistura; ficam as primeiras reflexões e a cauda. O ganho é 1 entre 200 e 2000 Hz, onde as notas vivem: medido na banda inteira, uma sala grave como esta sairia 10 dB
 *  mais alta do que o número pede. `some`: onde a cauda acaba, antes do ruído da medição */
export function lugar(caminho, { some = [1.1, 1.9] } = {}) {
  const g = ler(caminho), [W, X, Y] = g.canais, ang = (55 * PI) / 180, faz = (s) => { const c = new Float32Array(g.n); for (let i = 0; i < g.n; i++) c[i] = 0.5 * (Math.SQRT2 * W[i] + cos(ang) * X[i] + s * sin(ang) * Y[i]); return c; };
  let d = 0, p = 0; for (let i = 0; i < g.n; i++) if (abs(W[i]) > p) { p = abs(W[i]); d = i / g.t; }
  const f = tocar(new Faixa(some[1]), { t: g.t, n: g.n, canais: [faz(1), faz(-1)] }, { de: d, env: (t) => s3(0.0025, 0.0045, t) * s3(some[1], some[0], t) }); const meio = (x) => { filtrar(filtrar(x, 'alta', 200), 'baixa', 2000); let e = 0; for (let i = 0; i < x.n; i++) e += x.L[i] ** 2 + x.R[i] ** 2; return e; }, um = new Faixa(0.2); um.L[0] = um.R[0] = 1;
  const k = sqrt(meio(um) / meio(f.copia())); return f.ganho(() => k);
}
export function sala(f, resposta) { const s = f.copia(); s.L = convoluir(f.L, resposta.L); s.R = convoluir(f.R, resposta.R); return s; }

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

// ------------------------------------------------------------------------------------------------------------------- arquivo
/** WAV de 16 bits com dither, em mono ou estéreo, e com silêncio de sobra no fim: o codificador de MP3 pode largar os últimos quadros */
export function wav(f, { sobra = 0.4, canais = 2, acaso = sorteador(3) } = {}) {
  const N = f.n + round(sobra * TAXA), Q = canais * 2, b = Buffer.alloc(44 + N * Q); b.write('RIFF', 0); b.writeUInt32LE(36 + N * Q, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(canais, 22); b.writeUInt32LE(TAXA, 24); b.writeUInt32LE(TAXA * Q, 28); b.writeUInt16LE(Q, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * Q, 40);
  const q = (x) => round(limita(x + (acaso() + acaso() - 1) / 32768, -1, 1) * 32767); for (let i = 0; i < f.n; i++) { if (canais === 1) b.writeInt16LE(q((f.L[i] + f.R[i]) / 2), 44 + i * 2); else { b.writeInt16LE(q(f.L[i]), 44 + i * 4); b.writeInt16LE(q(f.R[i]), 46 + i * 4); } } return b;
}
