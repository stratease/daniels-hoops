// Pure sample maths: no WebAudio here, so every sound can also be rendered and measured in Node.
export const SR = 48000;
export type Sig = Float32Array;
export type Chs = Sig[];                       // 1 (mono) or 2 (stereo) channels
const TAU = Math.PI * 2;

export interface Rng { (): number; r(a: number, b: number): number; pick<T>(a: readonly T[]): T; gauss(): number }
export function rng(seed: number): Rng {
  let a = (seed * 2654435761) >>> 0;
  const f = (() => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }) as Rng;
  f.r = (x, y) => x + (y - x) * f();
  f.pick = (arr) => arr[Math.min(arr.length - 1, Math.floor(f() * arr.length))];
  f.gauss = () => (f() + f() + f() + f() - 2) * 0.86;
  return f;
}
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
export const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const db = (d: number) => 10 ** (d / 20);

// Table lookups: a third of a million sines and decays per second of sound add up.
const SN = new Float32Array(4098), EX = new Float32Array(4102);
for (let i = 0; i < SN.length; i++) SN[i] = Math.sin(TAU * i / 4096);
for (let i = 0; i < EX.length; i++) EX[i] = Math.exp(-i / 200);
/** sin(2*pi*p), p in turns. */
export const sn = (p: number) => { const x = (p - Math.floor(p)) * 4096, i = x | 0; return SN[i] + (SN[i + 1] - SN[i]) * (x - i); };
/** exp(-x) for x >= 0. */
export const ex = (x: number) => { if (x > 20) return 0; const y = x * 200, i = y | 0; return EX[i] + (EX[i + 1] - EX[i]) * (y - i); };
export const tanh = (x: number) => { if (x > 3) return 1; if (x < -3) return -1; const q = x * x; return x * (27 + q) / (27 + 9 * q); };

export const buf = (sec: number): Sig => new Float32Array(Math.max(8, Math.round(sec * SR)));
export function fill(sec: number, f: (t: number, i: number) => number): Sig { const o = buf(sec); for (let i = 0; i < o.length; i++) o[i] = f(i / SR, i); return o; }
export function noise(sec: number, r: Rng): Sig { const o = buf(sec); for (let i = 0; i < o.length; i++) o[i] = r() * 2 - 1; return o; }
export function pink(sec: number, r: Rng): Sig {
  const o = buf(sec); let a = 0, b = 0, c = 0;
  for (let i = 0; i < o.length; i++) { const w = r() * 2 - 1; a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; o[i] = (a + b + c + w * 0.1848) * 0.22; }
  return o;
}

export type FilterType = 'lp' | 'hp' | 'bp' | 'pk' | 'ls' | 'hs';
/** RBJ biquad, in place. */
export function bq(x: Sig, type: FilterType, f: number, q = 0.7071, gain = 0): Sig {
  const w = TAU * Math.min(f, SR * 0.48) / SR, cs = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (gain / 40);
  let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  if (type === 'lp') { b1 = 1 - cs; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  else if (type === 'hp') { b0 = b2 = (1 + cs) / 2; b1 = -(1 + cs); a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b2 = -al; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  else if (type === 'pk') { b0 = 1 + al * A; b1 = a1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  else {
    const s = 2 * Math.sqrt(A) * al, p = A + 1, m = A - 1, k = type === 'ls' ? 1 : -1;
    b0 = A * (p - k * m * cs + s); b1 = 2 * k * A * (m - k * p * cs); b2 = A * (p - k * m * cs - s);
    a0 = p + k * m * cs + s; a1 = -2 * k * (m + k * p * cs); a2 = p + k * m * cs - s;
  }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; }
  return x;
}
/** State variable filter with a moving cutoff, in place. Band output is normalised to unity at the centre. */
export function svf(x: Sig, mode: 'lp' | 'bp' | 'hp', f: (t: number) => number, q = 0.7): Sig {
  let i1 = 0, i2 = 0, a1 = 0, a2 = 0, a3 = 0; const k = 1 / q;
  for (let i = 0; i < x.length; i++) {
    if ((i & 15) === 0) { const g = Math.tan(Math.PI * clamp(f(i / SR), 15, SR * 0.45) / SR); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
    const v3 = x[i] - i2, v1 = a1 * i1 + a2 * v3, v2 = i2 + a2 * i1 + a3 * v3;
    i1 = 2 * v1 - i1; i2 = 2 * v2 - i2;
    x[i] = mode === 'lp' ? v2 : mode === 'bp' ? v1 * k : x[i] - k * v1 - v2;
  }
  return x;
}

const blep = (p: number, d: number) => p < d ? (p /= d, p + p - p * p - 1) : p > 1 - d ? (p = (p - 1) / d, p * p + p + p + 1) : 0;
/** Band limited oscillator; f may move. */
export function osc(sec: number, shape: 'sin' | 'saw' | 'sq' | 'tri', f: (t: number) => number, phase = 0): Sig {
  const o = buf(sec); let p = phase % 1, y = 0, d = f(0) / SR, dd = 0;
  for (let i = 0; i < o.length; i++) {
    if ((i & 15) === 0) dd = (f((i + 16) / SR) / SR - d) / 16;      // pitch moves at control rate
    d += dd;
    if (shape === 'sin') o[i] = sn(p);
    else if (shape === 'saw') o[i] = 2 * p - 1 - blep(p, d);
    else { const s = (p < 0.5 ? 1 : -1) + blep(p, d) - blep((p + 0.5) % 1, d); if (shape === 'sq') o[i] = s; else { y = y * 0.9995 + s * d * 4; o[i] = y; } }
    p += d; if (p >= 1) p -= Math.floor(p);
  }
  return o;
}
/** Sum of damped sines: [freq, amp, t60 seconds]. The body of every struck object here. */
export function modes(sec: number, list: readonly (readonly [number, number, number])[], r?: Rng): Sig {
  const o = buf(sec);
  for (const [f, a, t60] of list) {
    if (f > SR * 0.45) continue;
    const w = TAU * f / SR, rad = 10 ** (-3 / (t60 * SR)), c = 2 * rad * Math.cos(w), rr = rad * rad, ph = r ? r() * TAU : 0;
    let y1 = a * Math.sin(ph - w) / rad, y2 = a * Math.sin(ph - 2 * w) / rr;
    const n = Math.min(o.length, Math.ceil(t60 * 1.4 * SR));
    for (let i = 0; i < n; i++) { const y = c * y1 - rr * y2; o[i] += y; y2 = y1; y1 = y; }
  }
  return o;
}
/** Karplus-Strong string. bright 0..1, pick 0..0.5 = position, t60 in seconds. */
export function pluck(sec: number, f: number, r: Rng, bright = 0.6, pick = 0.14, t60 = 2): Sig {
  const o = buf(sec), damp = 0.5 - 0.44 * bright;                 // two-tap loop low-pass
  const T = SR / f - damp, N = Math.floor(T - 0.2), fr = T - N, ap = (1 - fr) / (1 + fr), line = new Float32Array(N), g = 10 ** (-3 / (f * t60));
  const ex = new Float32Array(N); let lp = 0; const k = 0.25 + 0.7 * bright;
  for (let i = 0; i < N; i++) { lp += k * (r() * 2 - 1 - lp); ex[i] = lp; }
  const pd = Math.max(1, Math.round(N * pick)); let mean = 0;
  for (let i = 0; i < N; i++) { line[i] = ex[i] - ex[(i - pd + N) % N]; mean += line[i]; }
  for (let i = 0; i < N; i++) line[i] -= mean / N;
  let p = 0, last = 0, ax = 0, ay = 0;
  for (let i = 0; i < o.length; i++) {
    const d = line[p], l = (1 - damp) * d + damp * last; last = d;
    const y = ap * l + ax - ap * ay; ax = l; ay = y;
    o[i] = d; line[p] = y * g; if (++p >= N) p = 0;
  }
  return o;
}

/** Applies an envelope: exact through the attack, then every 8 samples with interpolation. */
export function mul(x: Sig, e: (t: number) => number): Sig {
  const n = x.length, h = Math.min(n, 480); let i = 0; for (; i < h; i++) x[i] *= e(i / SR);
  let a = e(i / SR); while (i < n) { const b = e((i + 8) / SR), s = (b - a) / 8, m = Math.min(n, i + 8); for (; i < m; i++) { x[i] *= a; a += s; } a = b; }
  return x;
}
export const gain = (x: Sig, g: number): Sig => { for (let i = 0; i < x.length; i++) x[i] *= g; return x; };
/** Linear attack, exponential decay with time constant d. */
export const ad = (a: number, d: number) => (t: number) => t < a ? t / a : ex((t - a) / d);
/** Smooth hump: rises to 1 at time p, back near 0 at end. */
export const hump = (p: number, end: number, sharp = 1) => (t: number) => t >= end ? 0 : (t < p ? 0.5 - 0.5 * Math.cos(Math.PI * t / p) : 0.5 + 0.5 * Math.cos(Math.PI * (t - p) / (end - p))) ** sharp;
/** Piecewise-linear curve through [time, value] points. */
export const pts = (...p: [number, number][]) => (t: number) => {
  if (t <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (t < p[i][0]) return lerp(p[i - 1][1], p[i][1], (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  return p[p.length - 1][1];
};
export function add(dst: Sig, src: Sig, at = 0, g = 1): Sig { const o = Math.round(at * SR), n = Math.min(src.length, dst.length - o); for (let i = Math.max(0, -o); i < n; i++) dst[o + i] += src[i] * g; return dst; }
/** Adds with wrap-around: builds seamless loops. */
export function addWrap(dst: Sig, src: Sig, at: number, g = 1): Sig { const L = dst.length; let o = Math.round(at * SR) % L; for (let i = 0; i < src.length; i++) { dst[o] += src[i] * g; if (++o >= L) o = 0; } return dst; }
export const mix = (sec: number, ...parts: [Sig, number?, number?][]): Sig => { const o = buf(sec); for (const [s, g = 1, at = 0] of parts) add(o, s, at, g); return o; };
export const sat = (x: Sig, drive: number): Sig => { const k = 1 / tanh(drive); for (let i = 0; i < x.length; i++) x[i] = tanh(x[i] * drive) * k; return x; };
export function peak(...chs: Sig[]): number { let m = 0; for (const x of chs) for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > m) m = a; } return m; }
export const norm = (x: Sig, p = 1): Sig => gain(x, p / (peak(x) || 1));
/** Short fades so nothing starts or ends with a click. */
export function edges(x: Sig, fi = 0.0005, fo = 0.01): Sig {
  const a = Math.round(fi * SR), b = Math.min(x.length, Math.round(fo * SR));
  for (let i = 0; i < a && i < x.length; i++) x[i] *= i / a;
  for (let i = 0; i < b; i++) x[x.length - 1 - i] *= i / b;
  return x;
}
/** Old-sampler grit: sample and hold plus coarse quantising. */
export function crush(x: Sig, rate: number, bits: number): Sig { const q = 2 ** (bits - 1), st = rate / SR; let ph = 1, h = 0; for (let i = 0; i < x.length; i++) { ph += st; if (ph >= 1) { ph -= 1; h = Math.round(x[i] * q) / q; } x[i] = h; } return x; }
/** Equal-power placement of a mono signal into a stereo pair. */
export function place(out: Chs, src: Sig, at: number, pan: number, g: number, wrap = false) {
  const a = (clamp(pan, -1, 1) + 1) * Math.PI / 4, l = Math.cos(a) * g, r = Math.sin(a) * g, d = pan * 0.00028;   // tiny inter-ear delay for width
  if (wrap) { addWrap(out[0], src, at + Math.max(0, d), l); addWrap(out[1], src, at + Math.max(0, -d), r); }
  else { add(out[0], src, at + Math.max(0, d), l); add(out[1], src, at + Math.max(0, -d), r); }
}

/** K-weighted loudness (BS.1770 filters) of the loudest window, dBFS-like. win in seconds; Infinity = whole file. */
export function loudness(chs: Chs, win = 0.1): number {
  const n = chs[0].length, acc = new Float64Array(n + 1), sum = new Float64Array(n);
  for (const c of chs) { const x = bq(bq(Float32Array.from(c), 'hs', 1500, 0.7071, 4), 'hp', 38, 0.5); for (let i = 0; i < n; i++) sum[i] += x[i] * x[i]; }
  for (let i = 0; i < n; i++) acc[i + 1] = acc[i] + sum[i];
  const w = Math.min(n, Math.round(Math.min(win, 1e6) * SR)); let m = 0;
  for (let i = w; i <= n; i += 64) m = Math.max(m, (acc[i] - acc[i - w]) / w);
  m = Math.max(m, (acc[n] - acc[n - w]) / w);
  return 10 * Math.log10(m + 1e-12) - 0.691;    // equal-power panning keeps a mono source at this level too
}
