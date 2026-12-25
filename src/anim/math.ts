// Allocation-free quaternion / vector helpers on flat arrays. Quaternions are x,y,z,w at offset i; vectors x,y,z at offset i.
export type F = Float64Array;
export const RAD = Math.PI / 180;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const sat = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrapPi = (a: number) => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
/** Lengths. Math.hypot guards against overflow that metres never reach, at ten times the cost. */
export const len2 = (x: number, y: number) => Math.sqrt(x * x + y * y);
export const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
export const len4 = (x: number, y: number, z: number, w: number) => Math.sqrt(x * x + y * y + z * z + w * w);
/** exp(-a), remembered: everybody in a frame asks for the same few half-lives. The slot is only a guess, the full key decides, so the result is exact. */
const EK = new Float64Array(256).fill(-1), EV = new Float64Array(256);
const fall = (a: number) => { const k = (a * 1777) & 255; if (EK[k] !== a) { EK[k] = a; EV[k] = Math.exp(-a); } return EV[k]; };
export const frac = (v: number) => v - Math.floor(v);

export function qMul(o: F, oi: number, a: F, ai: number, b: F, bi: number): void {
  const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3], bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
  o[oi] = aw * bx + ax * bw + ay * bz - az * by;
  o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw;
  o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
/** o = conj(a) * b : the local rotation of global b under parent a. */
export function qLocal(o: F, oi: number, a: F, ai: number, b: F, bi: number): void {
  const ax = -a[ai], ay = -a[ai + 1], az = -a[ai + 2], aw = a[ai + 3], bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
  o[oi] = aw * bx + ax * bw + ay * bz - az * by;
  o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw;
  o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
export function qId(o: F, i: number): void { o[i] = o[i + 1] = o[i + 2] = 0; o[i + 3] = 1; }
export function qCopy(o: F, oi: number, a: F, ai: number): void { o[oi] = a[ai]; o[oi + 1] = a[ai + 1]; o[oi + 2] = a[ai + 2]; o[oi + 3] = a[ai + 3]; }
/** Post-multiply q by a rotation about its own local axis. */
export function qRotX(q: F, i: number, ang: number): void {
  const s = Math.sin(ang / 2), c = Math.cos(ang / 2), x = q[i], y = q[i + 1], z = q[i + 2], w = q[i + 3];
  q[i] = x * c + w * s; q[i + 1] = y * c + z * s; q[i + 2] = z * c - y * s; q[i + 3] = w * c - x * s;
}
export function qRotY(q: F, i: number, ang: number): void {
  const s = Math.sin(ang / 2), c = Math.cos(ang / 2), x = q[i], y = q[i + 1], z = q[i + 2], w = q[i + 3];
  q[i] = x * c - z * s; q[i + 1] = y * c + w * s; q[i + 2] = z * c + x * s; q[i + 3] = w * c - y * s;
}
export function qRotZ(q: F, i: number, ang: number): void {
  const s = Math.sin(ang / 2), c = Math.cos(ang / 2), x = q[i], y = q[i + 1], z = q[i + 2], w = q[i + 3];
  q[i] = x * c + y * s; q[i + 1] = y * c - x * s; q[i + 2] = z * c + w * s; q[i + 3] = w * c - z * s;
}
/** o = q rotated vector. */
export function qVec(o: F, oi: number, q: F, i: number, x: number, y: number, z: number): void {
  const qx = q[i], qy = q[i + 1], qz = q[i + 2], qw = q[i + 3];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o[oi] = x + qw * tx + qy * tz - qz * ty;
  o[oi + 1] = y + qw * ty + qz * tx - qx * tz;
  o[oi + 2] = z + qw * tz + qx * ty - qy * tx;
}
/** Quaternion from an orthonormal basis given as columns X, Y, Z. */
export function qBasis(o: F, i: number, xx: number, xy: number, xz: number, yx: number, yy: number, yz: number, zx: number, zy: number, zz: number): void {
  const tr = xx + yy + zz;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); o[i + 3] = 0.25 / s; o[i] = (yz - zy) * s; o[i + 1] = (zx - xz) * s; o[i + 2] = (xy - yx) * s; }
  else if (xx > yy && xx > zz) { const s = 2 * Math.sqrt(1 + xx - yy - zz); o[i + 3] = (yz - zy) / s; o[i] = 0.25 * s; o[i + 1] = (yx + xy) / s; o[i + 2] = (zx + xz) / s; }
  else if (yy > zz) { const s = 2 * Math.sqrt(1 + yy - xx - zz); o[i + 3] = (zx - xz) / s; o[i] = (yx + xy) / s; o[i + 1] = 0.25 * s; o[i + 2] = (zy + yz) / s; }
  else { const s = 2 * Math.sqrt(1 + zz - xx - yy); o[i + 3] = (xy - yx) / s; o[i] = (zx + xz) / s; o[i + 1] = (zy + yz) / s; o[i + 2] = 0.25 * s; }
}
export function qNlerp(o: F, oi: number, a: F, ai: number, b: F, bi: number, t: number): void {
  const d = a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3], s = d < 0 ? -t : t, r = 1 - t;
  const x = a[ai] * r + b[bi] * s, y = a[ai + 1] * r + b[bi + 1] * s, z = a[ai + 2] * r + b[bi + 2] * s, w = a[ai + 3] * r + b[bi + 3] * s;
  const n = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1);
  o[oi] = x * n; o[oi + 1] = y * n; o[oi + 2] = z * n; o[oi + 3] = w * n;
}
/** Normalise vector at i in place, returns its length. Falls back to (fx,fy,fz) when tiny. */
export function vNorm(v: F, i: number, fx = 0, fy = 1, fz = 0): number {
  const l = Math.sqrt(v[i] * v[i] + v[i + 1] * v[i + 1] + v[i + 2] * v[i + 2]);
  if (l < 1e-9) { v[i] = fx; v[i + 1] = fy; v[i + 2] = fz; return 0; }
  v[i] /= l; v[i + 1] /= l; v[i + 2] /= l; return l;
}
/** Exact critically damped spring towards `goal`. x at i, velocity in v at i. h = half-life in seconds. */
export function spring(x: F, v: F, i: number, goal: number, h: number, dt: number): void {
  const y = 1.38629436 / h, j0 = x[i] - goal, j1 = v[i] + j0 * y, e = fall(y * dt);
  x[i] = e * (j0 + j1 * dt) + goal; v[i] = e * (v[i] - j1 * y * dt);
}
/** Under-damped spring (semi-implicit, sub-stepped) for overshoot and jiggle. f = Hz, z = damping ratio. */
export function wobble(x: F, v: F, i: number, goal: number, f: number, z: number, dt: number): void {
  const n = dt > 0.012 ? Math.ceil(dt / 0.012) : 1, h = dt / n, w = 6.2831853 * f;
  for (let k = 0; k < n; k++) { v[i] = (v[i] + h * w * w * (goal - x[i])) / (1 + 2 * h * z * w + h * h * w * w); x[i] += h * v[i]; }
}
export const damp = (h: number, dt: number) => 1 - fall((0.69314718 * dt) / h);
