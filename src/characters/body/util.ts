export type V3 = [number, number, number];
export const TAU = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smax = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
export const gauss = (x: number, s: number) => Math.exp(-(x * x) / (2 * s * s));
export const spow = (x: number, p: number) => Math.sign(x) * Math.pow(Math.abs(x), p);
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function hermite(p0: V3, t0: V3, p1: V3, t1: V3, t: number): V3 {
  const t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, d = t3 - t2;
  return [a * p0[0] + b * t0[0] + c * p1[0] + d * t1[0], a * p0[1] + b * t0[1] + c * p1[1] + d * t1[1], a * p0[2] + b * t0[2] + c * p1[2] + d * t1[2]];
}
/** Smooth curve through (x, ...values) keys. Monotone in feel: tangents are limited so sparse keys never overshoot. */
export function keyed(keys: number[][]): (x: number, out: number[]) => number[] {
  const n = keys.length, m = keys[0].length - 1;
  const tan: number[][] = keys.map((k, i) => {
    const r: number[] = [];
    for (let c = 1; c <= m; c++) {
      const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)];
      const d0 = i > 0 ? (k[c] - a[c]) / (k[0] - a[0]) : 0, d1 = i < n - 1 ? (b[c] - k[c]) / (b[0] - k[0]) : 0;
      let t = i === 0 ? d1 : i === n - 1 ? d0 : (b[c] - a[c]) / (b[0] - a[0]);
      if (i > 0 && i < n - 1) { if (d0 * d1 <= 0) t *= 0.35; else { const lim = 2.6 * Math.min(Math.abs(d0), Math.abs(d1)); t = clamp(t, -lim, lim); } }
      r.push(t);
    }
    return r;
  });
  return (x, out) => {
    let i = 0; if (x <= keys[0][0]) x = keys[0][0]; if (x >= keys[n - 1][0]) x = keys[n - 1][0];
    while (i < n - 2 && x > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1], h = b[0] - a[0], t = (x - a[0]) / h, t2 = t * t, t3 = t2 * t;
    const A = 2 * t3 - 3 * t2 + 1, B = (t3 - 2 * t2 + t) * h, C = -2 * t3 + 3 * t2, D = (t3 - t2) * h;
    for (let c = 0; c < m; c++) out[c] = A * a[c + 1] + B * tan[i][c] + C * b[c + 1] + D * tan[i + 1][c];
    return out;
  };
}
export function rng(seed: number) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const h3 = (x: number, y: number, z: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
/** Value noise, -1..1. */
export function noise(x: number, y: number, z = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const L = (a: number, b: number, t: number) => a + (b - a) * t;
  const z0 = L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), fx), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), fx), fy);
  const z1 = L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), fx), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), fx), fy);
  return L(z0, z1, fz) * 2 - 1;
}
export type RGB = [number, number, number];
const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
/** sRGB hex to the linear triplet vertex colours need. */
export function rgb(hex: string): RGB { const n = parseInt(hex.slice(1), 16); return [toLin((n >> 16) / 255), toLin(((n >> 8) & 255) / 255), toLin((n & 255) / 255)]; }
export const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
export const mixc = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
