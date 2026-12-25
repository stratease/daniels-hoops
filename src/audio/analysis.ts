// Measuring tools for the dev page and the tests (the game never imports this file).
import { SR, bq, type Chs, type Sig } from './dsp.ts';

export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const p = i + k, q = p + len / 2, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
}
export const mono = (c: Chs): Sig => c.length === 1 ? c[0] : c[0].map((v, i) => (v + c[1][i]) / 2);
/** Magnitude spectrum (power) of a windowed frame. */
export function frame(x: Sig, at: number, n: number): Float64Array { const re = new Float64Array(n), im = new Float64Array(n); for (let i = 0; i < n; i++) re[i] = (x[at + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1))); fft(re, im); const p = new Float64Array(n / 2); for (let i = 0; i < n / 2; i++) p[i] = re[i] * re[i] + im[i] * im[i]; return p; }
export function spectrum(x: Sig, n = 2048): Float64Array { const s = new Float64Array(n / 2); for (let a = 0; a === 0 || a + n <= x.length; a += n / 2) { const f = frame(x, a, n); for (let i = 0; i < s.length; i++) s[i] += f[i]; } return s; }
export function centroid(x: Sig): number { const s = spectrum(x); let a = 0, b = 0; for (let i = 1; i < s.length; i++) { const m = Math.sqrt(s[i]); a += m * i; b += m; } return b ? a / b * SR / 2 / s.length : 0; }
/** Share of the energy between two frequencies. */
export function band(x: Sig, lo: number, hi: number): number { const s = spectrum(x), k = SR / 2 / s.length; let a = 0, t = 1e-20; for (let i = 0; i < s.length; i++) { t += s[i]; if (i * k >= lo && i * k < hi) a += s[i]; } return a / t; }
export interface Stats { sec: number; peak: number; rms: number; lufs: number; dc: number; centroid: number; clipped: number; silent: number; crest: number }
/** Gated loudness after BS.1770 (400 ms blocks). */
export function lufs(c: Chs): number {
  const f = c.map((x) => bq(bq(Float32Array.from(x), 'hs', 1500, 0.7071, 4), 'hp', 38, 0.5)), n = Math.min(c[0].length, Math.round(0.4 * SR)), z: number[] = [];
  for (let a = 0; a + n <= c[0].length; a += n >> 2) { let s = 0; for (const x of f) for (let i = 0; i < n; i++) s += x[a + i] ** 2; z.push(s / n); }
  const L = (v: number) => -0.691 + 10 * Math.log10(v + 1e-12), avg = (v: number[]) => v.reduce((p, q) => p + q, 0) / (v.length || 1); const g = z.filter((v) => L(v) > -70), th = L(avg(g)) - 10; return L(avg(g.filter((v) => L(v) > th)));
}
export function stats(c: Chs): Stats {
  let pk = 0, sq = 0, clipped = 0, dc = 0; const n = c[0].length; for (const x of c) { let d = 0; for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); if (a > pk) pk = a; if (a >= 0.999) clipped++; sq += a * a; d += x[i]; } dc = Math.max(dc, Math.abs(d / n)); }
  const rms = Math.sqrt(sq / n / c.length), w = Math.round(0.05 * SR); let quiet = 0, tot = 0, run = 0; for (let a = 0; a + w <= n; a += w) { let s = 0; for (const x of c) for (let i = 0; i < w; i++) s += x[a + i] ** 2; tot++; if (Math.sqrt(s / w / c.length) < 0.0005) { run++; quiet = Math.max(quiet, run); } else run = 0; }
  return { sec: n / SR, peak: pk, rms, lufs: lufs(c), dc, centroid: centroid(mono(c)), clipped, silent: quiet * 0.05, crest: 20 * Math.log10(pk / (rms || 1)) };
}
/** Attack times: jumps in short-window energy after a high-pass, refined to about 1 ms. */
export function onsets(x: Sig, hp = 0, rise = 4, gap = 0.05): number[] {
  const y = hp ? bq(Float32Array.from(x), 'hp', hp) : x, w = 48, n = Math.floor(y.length / w), e = new Float64Array(n), out: number[] = []; let mx = 0;
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < w; k++) s += y[i * w + k] ** 2; e[i] = s; mx = Math.max(mx, s); }
  for (let i = 8; i < n - 4; i++) { let past = 0, now = 0; for (let k = 1; k <= 8; k++) past = Math.max(past, e[i - k]); for (let k = 0; k < 3; k++) now = Math.max(now, e[i + k]); if (e[i] > past * rise + mx * 1e-4 && now > mx * 0.004 && (!out.length || i * w / SR - out[out.length - 1] > gap)) out.push(i * w / SR); }
  return out;
}
/** Fundamental by autocorrelation with parabolic peak, Hz. */
export function pitch(x: Sig, lo: number, hi: number, at = 0.12, len = 0.12): number {
  const a = Math.round(at * SR), n = Math.round(len * SR), L0 = Math.floor(SR / hi), L1 = Math.ceil(SR / lo), r = new Float64Array(L1 + 2);
  for (let l = L0 - 1; l <= L1 + 1; l++) { let s = 0, p = 0, q = 0; for (let i = 0; i < n; i++) { const u = x[a + i] ?? 0, v = x[a + i + l] ?? 0; s += u * v; p += u * u; q += v * v; } r[l] = s / Math.sqrt(p * q + 1e-12); }
  let b = L0; for (let l = L0; l <= L1; l++) if (r[l] > r[b]) b = l; for (let l = L0 + 1; l < b; l++) if (r[l] > r[b] * 0.97 && r[l] > r[l - 1] && r[l] >= r[l + 1]) { b = l; break; }
  const d = (r[b - 1] - r[b + 1]) / (2 * (r[b - 1] - 2 * r[b] + r[b + 1]) || 1); return SR / (b + d);
}
export const cents = (f: number, g: number) => 1200 * Math.log2(f / g);
