export const DT = 1 / 60;
export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const hyp = (x: number, z: number) => Math.sqrt(x * x + z * z);
export const wrapPi = (a: number) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
/** Cubic Hermite value for a segment of length T at u in 0..1. */
export function herm(p0: number, m0: number, p1: number, m1: number, T: number, u: number) {
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * T * m0 + (3 * u2 - 2 * u3) * p1 + (u3 - u2) * T * m1;
}
