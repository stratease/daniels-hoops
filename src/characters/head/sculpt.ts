// Parametric head. Normalised space: chin y=0, crown y=1, +z forward, +x the character's left, 1 unit = body.headH.
// The skull is a stack of tilted rings (row v, angle phi); the face is layered on top as anatomical fields.
import { clamp, gauss, gauss2, lerp, norm, smax, smooth, sub, cross, type V3 } from './kit';

export interface Face {
  // skull
  crownW: number; templeW: number; cheekW: number; jawW: number; chinN: number; faceN: number; jawTilt: number;
  foreZ: number; browZ: number; midZ: number; mouthZ: number; chinZ: number; backZ: number; topFlat: number; foreRound: number;
  throatY: number; throatZ: number; underZ: number; neckW: number;
  // vertical landmarks
  chinY: number; mouthY: number; noseY: number; eyeY: number; browY: number;
  // soft tissue
  cheekBone: number; cheekBoneY: number; cheekFat: number; cheekFatY: number; jowl: number; jawAngle: number; temple: number; muzzle: number; chinBall: number; chinCleft: number; browRidge: number; fold: number; mentolabial: number;
  // eyes
  eyeX: number; eyeW: number; eyeUp: number; eyeLo: number; eyeTilt: number; eyePeak: number; eyeR: number; eyeDeep: number; crease: number; smileLid: number; /** Lips stay closed up to a clear smile, then part quickly. */ lipSnap?: boolean; hood: number; bag: number; socket: number; iris: number;
  // brows (painted and lightly raised)
  browIn: number; browOut: number; browInY: number; browPeakY: number; browOutY: number; browPeakT: number; browThick: number; browDense: number;
  // nose
  nasionY: number; nasionZ: number; bridgeW: number; noseProj: number; tipY: number; tipR: number; tipW: number; alarW: number; alarY: number; alarR: number; alarZ: number; nostril: number; noseHump: number; septum: number;
  // mouth
  mouthW: number; lipUp: number; lipLo: number; lipFull: number; bow: number; cornerUp: number; smirk: number; mouthLine: number; philtrum: number; dimple: number;
  smileW: number; smileGap: number; smileJaw: number; apple: number; lipSeal: number;   // full smile: extra width, upper lip lift, jaw drop, cheek lift; how far the upper lip laps over the lower
  lash: number; eyeIn: number;                                        // upper lash length; how far the eyeball sits towards the nose
  // ears
  earY: number; earH: number; earW: number; earOut: number; earZ: number; earLobe: number;
  // resting expression baked into the bind shape
  rest: Expr;
}
export interface Expr { smile: number; open: number; blink: number; brow: number }
export const REST: Expr = { smile: 0, open: 0, blink: 0, brow: 0 };

const KV = [0, 0.085, 0.165, 0.222, 0.262, 0.318, 0.415, 0.5, 0.57, 0.65, 0.715, 0.805, 0.89, 0.952, 0.982, 1];
const HINGE = { y: 0.4, z: 0.03 };
export interface NeckSpec { y: number; z: number; r: number }

export class Head {
  private rows: number[][]; private tan: number[][]; private row = new Float64Array(7);
  readonly eyeC: V3; readonly noseTipZ: number; readonly zEyePlane: number;
  constructor(readonly f: Face, readonly neck: NeckSpec) {
    const F = f, n = neck, r = n.r, midNeckY = lerp(n.y, F.throatY, 0.55);
    const eyeY = F.eyeY, top = (y: number) => Math.sqrt(Math.max(0, 1 - ((y - 0.66) / 0.34) ** 2)) ** (1 - F.topFlat * 0.35), cw = F.crownW, Z = F.foreZ, B = F.backZ, fr = F.foreRound;
    // columns: yFront, yBack, W, zFront, zCentre, zBack, superellipse exponent of the front half
    const low = Math.min(0.075, F.jowl * 1.5);                         // full faces carry their jaw line lower
    const R: number[][] = [
      [n.y, n.y, r * 1.1, n.z + r * 1.1, n.z, n.z - r * 1.1, 2],
      [midNeckY, lerp(n.y, 0.1, 0.5), r * F.neckW, n.z + r * F.neckW + F.throatZ * 0.12, n.z, n.z - r * F.neckW, 2],
      [F.throatY, 0.1 - low * 0.8, lerp(r * F.neckW, F.jawW * (1 - 3 * F.jowl), Math.min(0.75, 0.35 + F.jowl * 8)), lerp(n.z + r, F.throatZ, 0.85), n.z * 0.6, Math.min(n.z - r * F.neckW, B * (0.74 - 2.5 * F.jowl)), 2],
      [F.chinY - 0.018, 0.19 - low, (F.jawW - 0.018) * (1 - 1.3 * F.jowl), F.underZ, -0.02, Math.min(B * (0.8 - 1.6 * F.jowl), n.z - r * F.neckW * 0.98), lerp(2, F.chinN, 0.5)],
      [F.chinY + 0.018, 0.27 - low, F.jawW * (1 - 0.7 * F.jowl), F.chinZ - 0.022, -0.005, Math.min(B * (0.875 - 0.8 * F.jowl), n.z - r * F.neckW * 0.96), F.chinN],
      [F.chinY + 0.075, 0.335 - low * 0.8, lerp(F.jawW, F.cheekW, 0.4) * (1 - 1.1 * F.jowl), F.chinZ, 0, B * 0.94, F.chinN + 0.06],
      [F.mouthY, 0.395 - low * 0.4, lerp(F.jawW, F.cheekW, 0.72) * (1 - 0.7 * F.jowl), F.mouthZ, 0.004, B * 0.985, lerp(F.chinN, F.faceN, 0.6)],
      [F.noseY, 0.445, F.cheekW * 0.985, F.midZ, 0.006, B * 1.0, F.faceN],
      [lerp(F.noseY, eyeY, 0.5), 0.49, F.cheekW, F.midZ - 0.004, 0.006, B * 1.005, F.faceN],
      [eyeY, Math.max(eyeY + 0.03, 0.525), lerp(F.cheekW, F.templeW, 0.5), lerp(F.midZ, F.browZ, 0.5), 0, B * 1.005, F.faceN],
      [F.browY, Math.max(F.browY + 0.02, 0.585), F.templeW, F.browZ, -0.012, B * 1.0, F.faceN - 0.1],
      [0.72, 0.72, lerp(F.templeW, cw, 0.95), Z, -0.035, B * 0.985, 2.02],
      [0.865, 0.865, cw * top(0.865), lerp(Z * 0.84, Z * 0.92, fr), -0.04, B * 0.83, 2],
      [0.955, 0.955, cw * top(0.955), lerp(Z * 0.56, Z * 0.68, fr), -0.035, B * 0.58, 2],
      [0.989, 0.989, cw * top(0.989), lerp(Z * 0.24, Z * 0.34, fr), -0.035, B * 0.34, 2],
      [1, 1, 0.0006, -0.0344, -0.035, -0.0356, 2],
    ];
    this.rows = R;
    this.tan = R.map((q, i) => q.map((_, c) => { if (i === 0) return (R[1][c] - R[0][c]) / (KV[1] - KV[0]); if (i === R.length - 1) return (R[i][c] - R[i - 1][c]) / (KV[i] - KV[i - 1]) * 1.6;
      const h0 = KV[i] - KV[i - 1], h1 = KV[i + 1] - KV[i], d0 = (R[i][c] - R[i - 1][c]) / h0, d1 = (R[i + 1][c] - R[i][c]) / h1; return (d0 * h1 + d1 * h0) / (h0 + h1); }));
    this.zEyePlane = this.frontZ(F.eyeX, F.eyeY);
    this.noseTipZ = this.frontZ(0, F.noseY) + F.noseProj;
    const cx = F.eyeX - F.eyeIn, ez = this.zEyePlane - F.eyeDeep - F.eyeR; this.eyeC = [cx, F.eyeY + this.lidEdge(0, true, F.rest) - 0.62 * F.iris, ez];   // upper lid always covers the top of the iris
  }
  private earA: V3 | null = null;
  private get earAnchor(): V3 { if (!this.earA) { let v = 0.55; for (let i = 0; i < 30; i++) v += (this.f.earY - this.base(1.62, v)[1]) * 0.5; this.earA = this.base(Math.PI / 2 - this.f.earZ / this.f.cheekW, v); } return this.earA; }
  /** x of the bare head at height y, depth z (side of the head). */
  sideX(y: number, z: number): number { let phi = 1.6 - z * 2.6, v = 0.55; for (let i = 0; i < 24; i++) { const p = this.base(phi, v); v = clamp(v + (y - p[1]) * 0.6, 0.02, 0.98); phi = clamp(phi - (z - p[2]) * 2.2, 0.5, 2.8); } return this.base(phi, v)[0]; }
  get earX() { return this.earAnchor[0] - 0.012; }
  /** Ear-plane coordinates (a: back, b: up, in half heights, h: outwards) to head space. */
  earPoint(side: number, a: number, b: number, h: number): V3 {
    const F = this.f, hh = F.earH / 2, ww = F.earW / 1.02, co = Math.cos(F.earOut), so = Math.sin(F.earOut), A = a * ww + 0.34 * ww, B = b * hh, tilt = 0.16;
    return [side * (this.earX + A * so + h * hh * co + 0.012), F.earY + B * Math.cos(tilt) + A * 0.08, this.earAnchor[2] - A * co + h * hh * so - B * Math.sin(tilt)];
  }
  private at(v: number): Float64Array {
    let i = 0; while (i < KV.length - 2 && v > KV[i + 1]) i++;
    const h = KV[i + 1] - KV[i], t = clamp((v - KV[i]) / h), t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = (t3 - 2 * t2 + t) * h, c = -2 * t3 + 3 * t2, d = (t3 - t2) * h;
    const p = this.rows[i], q = this.rows[i + 1], m = this.tan[i], n = this.tan[i + 1], o = this.row;
    for (let k = 0; k < 7; k++) o[k] = a * p[k] + b * m[k] + c * q[k] + d * n[k];
    return o;
  }
  /** Bare skull and jaw, no features. */
  base(phi: number, v: number): V3 {
    const q = this.at(v), s = Math.sin(phi), c = Math.cos(phi), front = c >= 0, n = front ? q[6] : 2, a = Math.max(q[2], 1e-5), b = Math.max(front ? q[3] - q[4] : q[4] - q[5], 1e-5);
    const r = n === 2 ? 1 / Math.sqrt((s * s) / (a * a) + (c * c) / (b * b)) : Math.pow(Math.pow(Math.abs(s) / a, n) + Math.pow(Math.abs(c) / b, n), -1 / n);
    const T = this.tilt(phi); return [r * s, q[0] + (q[1] - q[0]) * T, q[4] + r * c];
  }
  /** Share of the back column height at phi: rings hang from low in front to high at the back. */
  private tilt(phi: number) { return Math.pow(0.5 - 0.5 * Math.cos(Math.min(Math.PI, 1.62 * (Math.sqrt(phi * phi + 0.075) - 0.27386))), this.f.jawTilt); }
  private cols: Float64Array | null = null;
  /** v at which the bare head reaches height y in column phi (table lookup: painting asks thousands of times). */
  vAt(phi: number, y: number): number {
    const N = 320; let t = this.cols; if (!t) { t = this.cols = new Float64Array((N + 1) * 2); for (let i = 0; i <= N; i++) { const q = this.at(lerp(0.05, 0.999, i / N)); t[i * 2] = q[0]; t[i * 2 + 1] = q[1] - q[0]; } }
    const T = this.tilt(phi); let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (t[m * 2] + t[m * 2 + 1] * T < y) a = m; else b = m; }
    const y0 = t[a * 2] + t[a * 2 + 1] * T, y1 = t[b * 2] + t[b * 2 + 1] * T; return lerp(0.05, 0.999, (a + clamp((y - y0) / Math.max(1e-9, y1 - y0))) / N);
  }
  /** (phi, v) whose bare surface lies at front-plane position (x, y). */
  inv(x: number, y: number): [number, number] { return this.solve(x, y, x >= 0 && this.grid ? this.invFast(x, y) : null); }
  private solve(x: number, y: number, from: [number, number] | null): [number, number] {
    let phi = clamp(x / 0.36, -1.2, 1.2), v = clamp(y < this.f.mouthY ? 0.25 + (0.415 - 0.25) * (y / this.f.mouthY) : 0.415 + (y - this.f.mouthY) * 0.72, 0.2, 0.97);
    if (from) { phi = from[0]; v = from[1]; }
    for (let i = 0; i < 9; i++) {
      const p = this.base(phi, v), ex = x - p[0], ey = y - p[1]; if (Math.abs(ex) + Math.abs(ey) < 1e-5) break;
      const a = this.base(phi + 1e-3, v), b = this.base(phi, v + 1e-3), j11 = (a[0] - p[0]) * 1e3, j21 = (a[1] - p[1]) * 1e3, j12 = (b[0] - p[0]) * 1e3, j22 = (b[1] - p[1]) * 1e3, det = j11 * j22 - j12 * j21 || 1e-6;
      phi += clamp((j22 * ex - j12 * ey) / det, -0.3, 0.3); v += clamp((j11 * ey - j21 * ex) / det, -0.12, 0.12); phi = clamp(phi, -1.7, 1.7); v = clamp(v, 0.17, 0.995);
    }
    return [phi, v];
  }
  private grid: Float32Array | null = null;
  /** Fast `inv` for painting: bilinear lookup in a table built once. */
  invFast(x: number, y: number): [number, number] {
    const NX = 22, NY = 52, X1 = 0.34, Y0 = -0.06, Y1 = 0.9; if (x > X1 - 1e-4 || y < Y0 || y > Y1 - 1e-4) return this.solve(x, y, null);
    if (!this.grid) { const g = new Float32Array((NX + 1) * (NY + 1) * 2); let q: [number, number] | null = null; for (let j = 0; j <= NY; j++) { q = null; for (let i = 0; i <= NX; i++) { q = this.solve(X1 * i / NX, lerp(Y0, Y1, j / NY), q); const k = (j * (NX + 1) + i) * 2; g[k] = q[0]; g[k + 1] = q[1]; } } this.grid = g; }
    const g = this.grid, fx = x / X1 * NX, fy = (y - Y0) / (Y1 - Y0) * NY, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, w = fy - j, k = (j * (NX + 1) + i) * 2, m = k + (NX + 1) * 2, r = (c: 0 | 1) => (g[k + c] * (1 - u) + g[k + 2 + c] * u) * (1 - w) + (g[m + c] * (1 - u) + g[m + 2 + c] * u) * w;
    return [r(0), r(1)];
  }
  private frontZ(x: number, y: number) { const [a, b] = this.inv(x, y); return this.base(a, b)[2]; }

  // ---- lids and lips as curves -------------------------------------------------------------------------------------
  lidY(s: number, upper: boolean): number {
    const F = this.f, q = upper ? s - F.eyePeak * (1 - s * s) : s + 0.22 * (1 - s * s), k = 1 - q * q;
    return (upper ? F.eyeUp * Math.pow(Math.max(k, 0), 0.72) : -F.eyeLo * Math.pow(Math.max(k, 0), 0.85)) + F.eyeTilt * s;
  }
  /** y of the lid edge (relative to eyeY) at s in -1 (nose side) .. 1, for an expression. */
  lidEdge(s: number, upper: boolean, e: Expr): number {
    const u = this.lidY(s, true), l = this.lidY(s, false) + Math.max(0, e.smile) * this.f.smileLid * (this.lidY(s, true) - this.lidY(s, false)), shut = lerp(l, u, 0.12);
    return upper ? lerp(u, shut, clamp(e.blink)) : lerp(l, shut - 0.0015, clamp(e.blink));
  }
  mouth(e: Expr) {
    const F = this.f, g = Math.max(0, e.smile), fr = Math.max(0, -e.smile), o = clamp(e.open);
    return { w: F.mouthW * (1 + g * F.smileW - fr * 0.04 - o * 0.1 * (1 - g * 0.6)), corner: F.cornerUp + g * 0.034 - fr * 0.022 - o * 0.02 * (1 - g * 0.7), up: F.lipUp * (1 - g * 0.2 - fr * 0.05), lo: F.lipLo * (1 - g * 0.12), y: F.mouthY + g * 0.006,
      gapU: F.smileGap * smooth(0.5, 0.92, g) + o * 0.022, back: -g * 0.02, full: F.lipFull * (1 - g * 0.22 - o * 0.1) };
  }
  jaw(e: Expr) { return clamp(e.open) * 0.3 + this.f.smileJaw * smooth(0.5, 1, e.smile); }
  /** Rotation of the lower jaw about the hinge, weighted. */
  jawMove(p: V3, w: number, e: Expr): V3 {
    const a = this.jaw(e) * w; if (a === 0) return p; const c = Math.cos(a), s = Math.sin(a), dy = p[1] - HINGE.y, dz = p[2] - HINGE.z;
    return [p[0], HINGE.y + dy * c - dz * s, HINGE.z + dy * s + dz * c];
  }

  /** Relative lip height across the mouth, with cupid's bow. */
  lipH(s: number, up: boolean, bow = 1): number {
    const a = Math.abs(s), F = this.f;
    return up ? Math.pow(Math.max(0, 1 - Math.pow(a, 2.0)), 0.78) * (0.92 + F.bow * bow * (gauss(a - 0.25, 0.18) * 0.5 - gauss(s, 0.15) * 0.5)) : Math.pow(Math.max(0, 1 - Math.pow(a, 2.4)), 0.7);
  }
  /** Lip outline: t 0 = mouth line, 1 = vermilion border, beyond 1 = `d` outside it. */
  lip(s: number, up: boolean, t: number, d: number, e: Expr): [number, number] {
    const F = this.f, m = this.mouth(e), a = Math.abs(s), line = m.y + m.corner * a * a + F.smirk * s * a * 0.8 + F.mouthLine * (0.6 * gauss(s, 0.22) - gauss(a - 0.42, 0.24) * 0.5), hw = m.w * (1 + F.smirk * 1.6 * s);
    const edge = up ? line + m.gapU * (1 - Math.pow(a, 2.4)) : line, sg = up ? 1 : -1, y = edge + sg * (up ? m.up : m.lo) * this.lipH(s, up, 1 - clamp(d / 0.02)) * t;
    if (d === 0) return [hw * s, y];
    const nx = s * 0.72, ny = Math.sqrt(Math.max(0, 1 - s * s)), l = Math.hypot(nx, ny); return [hw * s + (nx / l) * d, y + sg * (ny / l) * d];
  }

  // ---- surface -----------------------------------------------------------------------------------------------------
  /** Displaces a bare point. Everything that depends on expression is a field, so morph targets come from evaluating it twice. */
  private relief(p: V3, phi: number, drape: boolean): V3 {
    const F = this.f, x = p[0], y = p[1], ax = Math.abs(x), front = smooth(-0.02, 0.12, p[2]); let z = 0, d = 0;
    if (front > 0) {
      const eY = F.eyeY, mY = F.mouthY;
      d += F.cheekBone * gauss2(ax - F.cheekW * 0.72, y - F.cheekBoneY + (ax - 0.2) * -0.25, 0.085, 0.052);
      d += F.cheekFat * gauss2(ax - F.cheekW * 0.66, y - F.cheekFatY, 0.095, 0.085);
      d += F.jowl * gauss2(ax - F.jawW * 0.72, y - 0.105, 0.08, 0.055);
      d -= F.temple * gauss2(ax - F.templeW * 0.93, y - (F.browY + 0.045), 0.075, 0.075);
      // brow ridge and glabella
      const by = this.browLine(ax); z += F.browRidge * gauss(y - by + 0.004, 0.034) * smooth(0.0, 0.05, ax) * (1 - smooth(0.17, 0.26, ax));
      z += F.browRidge * 0.4 * gauss2(x, y - F.browInY, 0.05, 0.035);
      // sockets
      z -= F.socket * gauss2(ax - F.eyeX + 0.004, y - eY - 0.012, 0.075, 0.05); z -= F.socket * 0.75 * gauss2(ax - F.eyeX + F.eyeW * 1.12, y - eY - 0.014, 0.026, 0.036);
      // muzzle, philtrum, chin
      z += F.muzzle * gauss2(x, y - mY, 0.135, 0.085);
      const phY = (y - mY - F.lipUp) / Math.max(0.02, F.noseY - mY - F.lipUp); if (phY > -0.4 && phY < 1.3) { const k = smooth(-0.4, 0.1, phY) * (1 - smooth(0.85, 1.25, phY)); z -= F.philtrum * gauss(x, 0.0125) * k; z += F.philtrum * 0.75 * gauss(ax - 0.022, 0.011) * k; }
      z += F.chinBall * gauss2(x, y - F.chinY - 0.06, 0.09, 0.05); z -= F.chinCleft * gauss2(x, y - F.chinY - 0.055, 0.012, 0.03);
      z -= F.mentolabial * gauss2(x, y - (mY - F.lipLo - 0.028), 0.085, 0.022);
      // nasolabial fold: a crease with the cheek pad riding over it
      const t = clamp((F.noseY + 0.035 - y) / (F.noseY + 0.035 - (mY - 0.02))), fx = lerp(F.alarW + 0.012, F.mouthW + 0.038, Math.pow(t, 0.8)), fd = ax - fx, fw = smooth(F.noseY + 0.07, F.noseY + 0.02, y) * smooth(mY - 0.075, mY - 0.005, y);
      z += F.fold * fw * (0.9 * gauss(fd - 0.034, 0.036) - gauss(fd, 0.0125));
      // tear trough and bag
      const es = (ax - F.eyeX) / F.eyeW, bagY = eY - F.eyeLo - 0.03 - 0.012 * (1 - es * es); z -= F.bag * gauss(y - bagY, 0.0085) * smooth(-1.35, -0.8, es) * (1 - smooth(0.5, 1.1, es)); z += F.bag * 0.7 * gauss(y - bagY - 0.017, 0.012) * smooth(-1.2, -0.6, es) * (1 - smooth(0.6, 1.1, es));
      z -= F.dimple * gauss2(ax - F.mouthW - 0.035, y - mY - 0.004, 0.012, 0.018);
    }
    // gonial angle
    d += F.jawAngle * gauss2(Math.abs(phi) - 1.38, y - 0.2, 0.42, 0.06);
    const l = Math.hypot(x, p[2]) || 1, side = smooth(0.1, 0.24, ax), dx = (x / l) * side, dz = lerp(1, p[2] / l, side);
    let q: V3 = [x + d * dx, y, p[2] + (d * dz + z) * front + d * dz * (1 - front)];
    if (front > 0) q[2] = this.nose(q[0], q[1], q[2]);
    if (drape && front > 0) q[2] = this.lids(q[0], q[1], q[2]);
    return q;
  }
  browLine(ax: number): number {
    const F = this.f, t = clamp((ax - F.browIn) / (F.browOut - F.browIn)), k = F.browPeakT;
    return t < k ? lerp(F.browInY, F.browPeakY, Math.sin((t / k) * Math.PI / 2)) : lerp(F.browPeakY, F.browOutY, Math.pow((t - k) / (1 - k), 1.6));
  }
  private nose(x: number, y: number, z0: number): number {
    const F = this.f, ax = Math.abs(x); if (ax > 0.17 || y > F.nasionY + 0.09 || y < F.noseY - 0.07) return z0;
    const tz = this.noseTipZ, span = F.nasionY - F.tipY, t = (F.nasionY - y) / span; let z = z0;
    const zA = this.frontMid(F.nasionY) - F.nasionZ, roof = (tt: number) => lerp(zA, tz - F.tipR * 0.28, Math.pow(clamp(tt), 1.12)) + F.noseHump * Math.sin(Math.PI * clamp(tt));
    if (t > -0.6 && t < 1.25) { const w = lerp(F.bridgeW, F.tipW * 0.92, clamp(t) ** 1.4), h = Math.max(0.01, roof(t) - (this.frontMid(y) - 0.035)); const zr = roof(t) - h * Math.pow(ax / w, 1.9) - Math.max(0, t - 0.92) * 0.55 - Math.max(0, -t) * 0.05; z = smax(z, zr, 0.044); }
    const ell = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) => { const q = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; return cz + rz * (q < 0.75 ? Math.sqrt(1 - q) : 0.5 - (q - 0.75)); };
    z = smax(z, ell(0, F.tipY, tz - F.tipR, F.tipW, F.tipR * 1.02, F.tipR), 0.02);
    const s = x < 0 ? -1 : 1, ar = F.alarR;
    z = smax(z, ell(s * (F.alarW - ar * 0.92), F.alarY, F.alarZ + this.frontMid(F.noseY) - ar * 0.7, ar * 0.95, ar * 0.92, ar * 1.25), 0.026);
    z = smax(z, ell(0, F.noseY + 0.014 - F.septum * 0.5, this.frontMid(F.noseY) + F.noseProj * 0.42, 0.017, 0.022, 0.03), 0.02);
    const nx = lerp(F.tipW * 0.5, F.alarW - ar * 0.9, 0.5) + 0.004, ny = F.noseY + 0.013;
    z -= F.nostril * 1.25 * gauss2(ax - nx, y - ny, 0.0165, 0.0095);
    return z;
  }
  private midCache = new Map<number, number>();
  /** Bare face depth on the centre line. */
  frontMid(y: number): number { const k = Math.round(y * 2000); let z = this.midCache.get(k); if (z === undefined) { z = this.frontZ(0, k / 2000); this.midCache.set(k, z); } return z; }
  readonly lidT = 0.0065;
  private lids(x: number, y: number, z: number): number {
    const F = this.f, ax = Math.abs(x), dx = ax - this.eyeC[0], dy = y - this.eyeC[1], q = (dx * dx + dy * dy) / ((F.eyeR + this.lidT) ** 2); if (q > 2.2) return z;
    const R = F.eyeR + this.lidT, zb = this.eyeC[2] + R * (q < 0.75 ? Math.sqrt(1 - q) : 0.5 - (q - 0.75) * 0.9); z = smax(z, zb, 0.026);
    const s = (ax - F.eyeX) / F.eyeW; if (s > -1.35 && s < 1.5) {
      const ss = clamp(s, -1, 1), d = y - F.eyeY - this.lidY(ss, true) - F.crease * (1 - 0.35 * ss * ss), w = smooth(-1.3, -0.8, s) * (1 - smooth(0.95, 1.45, s));
      z += w * (-0.0085 * gauss(d, 0.0068) + F.hood * gauss(d - 0.02, 0.019));
    }
    return z;
  }
  /** Neutral skin surface. */
  surf(phi: number, v: number, drape = true): V3 { return this.relief(this.base(phi, v), phi, drape); }
  skinZ(x: number, y: number, drape = true): number { const [a, b] = this.inv(x, y); return this.relief([x, y, this.base(a, b)[2]], a, drape)[2]; }

  /** Expression fields applied to a neutral skin point. `side`: +1 upper lip side, -1 lower, 0 decide from position. */
  express(p: V3, e: Expr, side = 0): V3 {
    if (e.smile === 0 && e.open === 0 && e.brow === 0 && e.blink === 0) return p;
    const F = this.f, sg = p[0] < 0 ? -1 : 1, ax = Math.abs(p[0]); let q: V3 = [p[0], p[1], p[2]]; if (p[2] < -0.05 && p[1] > 0.1) return q;
    const m = this.mouth(e), g = Math.max(0, e.smile), s = clamp(ax / F.mouthW), lineY = F.mouthY + F.cornerUp * s * s;
    const front = smooth(0.06, 0.2, p[2]);
    // mouth corner pull, fading over the cheek
    const cw = gauss2(ax - F.mouthW, p[1] - lineY, 0.085, 0.075) * front, wx = Math.min(1, ax / (F.mouthW * 0.5));
    q[0] += sg * (m.w - F.mouthW) * cw * wx; q[1] += (m.corner - F.cornerUp) * cw * s * s; q[2] += m.back * cw * s;
    if (g > 0) { const ck = gauss2(ax - F.cheekW * 0.66, p[1] - (F.noseY + 0.05), 0.075, 0.065) * front * g * F.apple; q[1] += 0.022 * ck; q[2] += 0.02 * ck; q[0] += sg * 0.012 * ck;
      const fx = F.mouthW + 0.05, fd = gauss2(ax - fx, p[1] - (F.mouthY + 0.045), 0.016, 0.055) * front * g; q[2] -= 0.007 * fd;
      const al = gauss2(ax - F.alarW, p[1] - F.alarY, 0.03, 0.03) * front * g; q[0] += sg * 0.006 * al; q[1] += 0.004 * al; }
    // upper lip lift
    const lift = (side >= 0 ? 1 : 0) * gauss2(ax, p[1] - F.mouthY - F.lipUp, 0.09, 0.05) * smooth(F.mouthY - 0.004, F.mouthY + 0.01, p[1]) * front; q[1] += m.gapU * lift * 0.8;
    // brow
    if (e.brow !== 0) { const b = gauss(p[1] - this.browLine(ax) - 0.004, 0.05) * smooth(0.12, 0.25, p[2]), inner = 1 - smooth(0.03, 0.16, ax); const dy = e.brow > 0 ? e.brow * 0.024 : e.brow * 0.02 * (0.45 + 0.55 * inner); q[1] += dy * b; q[0] += e.brow < 0 ? sg * e.brow * 0.008 * inner * b : 0; q[2] += e.brow < 0 ? -e.brow * 0.007 * inner * b : 0; }
    // jaw
    const jy = lineY, w = side < 0 ? 1 : side > 0 ? 0 : 1 - smooth(jy - 0.075, jy + 0.03 + 0.05 * smooth(F.mouthW, F.mouthW + 0.12, ax), p[1]);
    const under = smooth(F.throatY - 0.02, F.chinY + 0.0, p[1]) ; if (w > 0) q = this.jawMove(q, w * under * smooth(-0.02, 0.12, p[2]), e);
    return q;
  }
  normal(phi: number, v: number): V3 { const h = 2e-3, a = this.base(phi - h, v), b = this.base(phi + h, v), c = this.base(phi, Math.max(0, v - h)), d = this.base(phi, Math.min(1, v + h)); const n = cross(sub(b, a), sub(d, c)); return n[0] === 0 && n[1] === 0 && n[2] === 0 ? [0, 1, 0] : norm(n); }
}
