// Anatomy as numbers. The torso is a stack of rings along V (0 = hip joints, 1 = shoulder joints, 1.34 = inside the neck);
// limbs are four-sided radius profiles along the bone. Clothes reuse the same functions with ease added.
import { ROSTER, type Body, type CharId } from '../../data/roster';
import { neckRadius } from '../materials';
import { clamp, gauss, keyed, lerp, norm, cross, spow, sub, type V3 } from './util';

type Sex = 'm' | 'f' | 'c' | 't' | 'b';
interface Build { sex: Sex; muscle: number; arm: number; fore: number; leg: number; calf: number; waist: number; bust: number; glute: number; chest: number; hand: number }
const D: Build = { sex: 'm', muscle: 0.6, arm: 1, fore: 1, leg: 1, calf: 1, waist: 1, bust: 0, glute: 1, chest: 1, hand: 1.06 };
export const BUILDS: Record<CharId, Build> = {
  daddy: { ...D, muscle: 0.35, arm: 1.04, fore: 1.12, leg: 0.95, waist: 1.03, hand: 1.08 },
  mommy: { ...D, sex: 'f', muscle: 0.3, arm: 0.95, leg: 1.04, calf: 1.05, waist: 0.93, bust: 1, glute: 1.2 },
  grandma: { ...D, sex: 'f', muscle: 0.12, arm: 1, fore: 0.96, leg: 1, waist: 1.08, bust: 0.9, glute: 1.05 },
  jeremiah: { ...D, muscle: 1, arm: 1.08, fore: 1.03, leg: 0.93, chest: 1.06, waist: 0.9 },
  wealth: { ...D, muscle: 0.9, arm: 1.0, fore: 0.98, leg: 0.88, waist: 0.87, chest: 1.0 },
  frednard: { ...D, muscle: 0.75, arm: 0.96, fore: 0.97, leg: 0.88, waist: 0.87, chest: 1.0 },
  favour: { ...D, sex: 'c', muscle: 0.1, arm: 0.94, leg: 0.88, waist: 0.92, chest: 0.97, hand: 1.04 },
  bright: { ...D, sex: 'c', muscle: 0.08, arm: 0.95, leg: 0.9, waist: 0.92, chest: 0.97, hand: 1.04 },
  nathan: { ...D, sex: 't', muscle: 0, arm: 1.12, fore: 1.12, leg: 1.12, calf: 1.12, hand: 1.02 },
  robert: { ...D, sex: 'b', muscle: 0, arm: 1.3, fore: 1.32, leg: 1.28, calf: 1.28, hand: 1.02 },
};

// ring parameters: 0 ySide, 1 yFront, 2 yBack, 3 half width, 4 front depth, 5 back depth, 6 centre z, 7 roundness
export type Ring = number[];
export type RingFn = (V: number, out: number[]) => number[];
export interface Phys {
  id: CharId; b: Body; bd: Build; H: number; k: number; S: number; hipY: number; T: number; sw: number; hx: number; neckR: number;
  keys: number[][]; ring: RingFn; bumps: Bump[];
  arm(s: number, phi: number): number; leg(s: number, phi: number): number;
  uaLen: number; faLen: number; thLen: number; shLen: number;
  yToV(y: number): number; bellyC: V3; bellyR: number;
}
interface Bump { x: number; y: number; back: boolean; sx: number; sy: number; h: number }

export function ringPoint(r: Ring, th: number): V3 {
  const s = Math.sin(th), c = Math.cos(th), n = 2 / r[7], c2 = c * c;
  return [r[3] * spow(s, n), r[0] + (c > 0 ? r[1] - r[0] : r[2] - r[0]) * c2, r[6] + (c > 0 ? r[4] : r[5]) * spow(c, n)];
}

export function physique(id: CharId): Phys {
  const b = ROSTER[id].body, bd = BUILDS[id], H = b.height, k = H * Math.sqrt(b.bulk), S = b.shoulderY * H, hipY = b.hipY * H, T = S - hipY, sw = b.shoulderW / 2, hx = b.hipW / 2;
  const neckR = neckRadius(b), sx = bd.sex, kid = sx === 'c', tot = sx === 't', bab = sx === 'b', small = tot || bab;
  const cA = sw * (bab ? 0.94 : tot ? 0.9 : kid ? 0.87 : 0.845) * bd.chest;
  const cF = k * (bab ? 0.076 : tot ? 0.07 : 0.061) * bd.chest + bd.bust * 0.012 * H, cB = k * (small ? 0.066 : 0.057);
  const wA = k * (sx === 'm' ? 0.079 : sx === 'f' ? 0.071 : kid ? 0.078 : tot ? 0.098 : 0.112) * bd.waist + b.belly * 0.012 * H;
  const wF = k * (sx === 'f' ? 0.047 : small ? 0.07 : 0.05) + b.belly * (small ? 0.03 : 0.085) * H, wB = k * (small ? 0.06 : 0.046);
  const hA = hx + k * (sx === 'f' ? 0.05 : small ? 0.05 : kid ? 0.037 : 0.041), hF = k * (small ? 0.068 : 0.054) + b.belly * 0.01 * H, hB = k * (0.06 + 0.006 * bd.glute) + (sx === 'f' ? 0.004 * H : 0);
  const zc = -0.004 * H, zn = -0.01 * H, y = (v: number) => hipY + v * T;
  const keys: number[][] = [
    [-0.7, y(-0.7), y(-0.7), y(-0.7), hA * 0.98, hF * 0.92, hB * 0.8, zc, 2.4],
    [-0.3, y(-0.3), y(-0.3), y(-0.3), hA * 1.02, hF * 0.95, hB * 0.92, zc, 2.4],
    [-0.1, y(-0.1), y(-0.1), y(-0.1), hA * 1.02, hF, hB, zc, 2.35],
    [0.1, y(0.1), y(0.1), y(0.1), hA * 0.97, hF + b.belly * (small ? 0.02 : 0.055) * H, hB * 0.97, zc, 2.3],
    [0.36, y(0.36), y(0.36), y(0.36), wA, wF, wB, zc, 2.25],
    [0.58, y(0.58), y(0.58), y(0.58), lerp(wA, cA, 0.55), lerp(wF, cF, b.belly > 0.3 ? 0.42 : 0.6), lerp(wB, cB, 0.7), zc, 2.35],
    [0.78, y(0.78), y(0.78), y(0.78), cA, cF, cB, zc, 2.55],
    [0.92, y(0.92), y(0.92), y(0.92), cA * 1.05, cF * 0.93, cB * 1.02, zc - 0.002 * H, 2.55],
    [1.0, S + 0.004 * H, S - 0.013 * H, S - 0.004 * H, sw * 0.91, k * 0.05, k * 0.054, zc - 0.004 * H, 2.4],
    [1.08, S + 0.021 * H, S - 0.007 * H, S + 0.009 * H, sw * 0.8, k * 0.045, k * 0.05, zn, 2.25],
    [1.2, S + 0.031 * H, S - 0.001 * H, S + 0.025 * H, lerp(neckR, sw, 0.34), neckR + 0.0075 * k, neckR + 0.0125 * k, zn, 2.1],
    [1.3, S + 0.045 * H, S + 0.006 * H, S + 0.04 * H, neckR * 1.03, neckR * 1.02, neckR * 1.06, zn, 2],
    [1.36, S + 0.05 * H, S + 0.02 * H, S + 0.048 * H, neckR * 0.8, neckR * 0.78, neckR * 0.8, zn, 2],
  ];
  const ring = keyed(keys);
  const bumps: Bump[] = [];
  const m = bd.muscle;
  if (sx === 'm') {
    bumps.push({ x: cA * 0.47, y: y(0.8), back: false, sx: cA * 0.36, sy: T * 0.12, h: 0.012 * k * (0.4 + m) }, { x: cA * 0.55, y: y(0.82), back: true, sx: cA * 0.32, sy: T * 0.16, h: 0.007 * k * (0.5 + m) });
    if (m > 0.6) bumps.push({ x: cA * 0.86, y: y(0.74), back: true, sx: cA * 0.3, sy: T * 0.16, h: 0.006 * k * m });
  }
  if (bd.bust) bumps.push({ x: cA * 0.5, y: y(0.72), back: false, sx: cA * 0.34, sy: T * 0.115, h: 0.021 * H * bd.bust });
  bumps.push({ x: hA * 0.46, y: y(-0.12), back: true, sx: hA * 0.36, sy: T * 0.17, h: (small ? 0.012 : 0.012) * H * bd.glute });

  // arm: s in 0..1 upper arm, 1..2 forearm.  top, front, bottom, back radii
  const Ra = 0.0256 * H * b.bulk * bd.arm, Rf = 0.0238 * H * b.bulk * bd.fore, Rw = 0.0166 * H * Math.sqrt(b.bulk) * (bab ? 1.15 : 1);
  const armK = small ? keyed([[0, Ra * 1.25, Ra * 1.2, Ra * 1.1, Ra * 1.2], [0.45, Ra * 1.02, Ra * 1.05, Ra * 1.02, Ra * 1.04], [0.75, Ra * 0.98, Ra * 1.0, Ra * 0.99, Ra], [0.94, Ra * 0.86, Ra * 0.84, Ra * 0.84, Ra * 0.9],
    [1.05, Rf * 0.92, Rf * 0.9, Rf * 0.9, Rf * 0.98], [1.32, Rf * 1.06, Rf * 1.1, Rf * 1.06, Rf * 1.04], [1.62, Rf * 0.95, Rf * 0.98, Rf * 0.96, Rf * 0.94], [1.84, Rf * 0.68, Rf * 0.74, Rf * 0.68, Rf * 0.74], [2, Rw * 0.86, Rw * 1.02, Rw * 0.86, Rw * 1.02]])
    : keyed([[0, Ra * (1.1 + 0.14 * m), Ra * (1.12 + 0.1 * m), Ra * 1.02, Ra * 1.1], [0.3, Ra * (1.08 + 0.13 * m), Ra * (1.08 + 0.08 * m), Ra * 1.0, Ra * (1.06 + 0.06 * m)], [0.5, Ra * (0.98 + 0.03 * m), Ra * (1.08 + 0.13 * m), Ra * 0.98, Ra * (1.05 + 0.1 * m)], [0.72, Ra * 0.9, Ra * (1.0 + 0.09 * m), Ra * 0.94, Ra * 0.96],
      [0.9, Ra * 0.79, Ra * 0.83, Ra * 0.83, Ra * 0.83], [1.02, Ra * 0.8, Ra * 0.76, Ra * 0.8, Ra * 0.86], [1.24, Rf * (1.02 + 0.06 * m), Rf * (1.04 + 0.08 * m), Rf * 0.99, Rf * 0.98], [1.5, Rf * 0.88, Rf * 0.95, Rf * 0.88, Rf * 0.88], [1.8, Rf * 0.6, Rf * 0.75, Rf * 0.6, Rf * 0.73], [2, Rw * 0.78, Rw * 1.06, Rw * 0.76, Rw * 1.04]]);
  const quad = (o: number[], phi: number) => { const c = Math.cos(phi), s = Math.sin(phi), A = c > 0 ? o[0] : o[2], B = s > 0 ? o[1] : o[3]; return 1 / Math.sqrt((c / A) ** 2 + (s / B) ** 2); };
  const o4: number[] = [0, 0, 0, 0];
  const arm = (s: number, phi: number) => quad(armK(s, o4), phi) * (bab ? 1 - 0.1 * gauss(s - 1.5, 0.045) : 1);

  // leg: 0..1 thigh, 1..2 shin.  front, outer, back, inner radii
  const Rt = 0.047 * H * Math.pow(b.bulk, 0.7) * bd.leg, Rk = 0.0318 * H * Math.pow(b.bulk, 0.55), Rc = 0.0305 * H * Math.pow(b.bulk, 0.7) * bd.calf, Rn = 0.0205 * H * Math.pow(b.bulk, 0.5) * (small ? 1.15 : 1);
  const legK = keyed([[0, Rt * 1.05, Rt * 0.97, Rt * 1.1, Rt], [0.4, Rt * 1.0, Rt * 0.92, Rt * 0.98, Rt * 0.92], [0.75, Rt * 0.82, Rt * 0.76, Rt * 0.78, Rt * 0.78], [0.95, Rk * 1.06, Rk * 0.98, Rk * 0.92, Rk * 1.02], [1.06, Rk * 1.02, Rk * 0.93, Rk * 0.9, Rk * 0.95],
    [1.28, Rc * 0.94, Rc * 1.06, Rc * (small ? 1.2 : 1.42), Rc * 1.08], [1.5, Rc * 0.84, Rc * 0.93, Rc * (small ? 1.1 : 1.22), Rc * 0.94], [1.8, Rn * 0.98, Rn * 0.98, Rn * 1.2, Rn * 1.0], [2, Rn * 1.02, Rn * 1.05, Rn * 1.22, Rn * 1.08]]);
  const leg = (s: number, phi: number) => quad(legK(s, o4), phi) * (bab ? 1 - 0.1 * gauss(s - 0.55, 0.05) - 0.08 * gauss(s - 1.55, 0.05) : 1);
  const uaLen = b.armLen * 0.53, faLen = b.armLen * 0.47, ankle = 0.045 * H + 0.004, knee = ankle + (hipY - ankle) * 0.515;
  const r: number[] = []; ring(0.33, r);
  return { id, b, bd, H, k, S, hipY, T, sw, hx, neckR, keys, ring, bumps, arm, leg, uaLen, faLen, thLen: hipY - knee, shLen: knee - ankle,
    yToV: yy => (yy - hipY) / T, bellyC: [0, y(0.3), r[6] + r[4] * 0.85], bellyR: 0.075 * H };
}

/** Applies the soft-tissue bumps, scaled for cloth lying over them. */
export function applyBumps(ph: Phys, p: V3, n: V3, amt: number, spread: number): V3 {
  let d = 0; for (const q of ph.bumps) { if ((n[2] < 0) !== q.back && Math.abs(n[2]) > 0.05) continue;
    const f = clamp(Math.abs(n[2]) * 1.6); d += q.h * f * (gauss(p[0] - q.x, q.sx * spread) + gauss(p[0] + q.x, q.sx * spread)) * gauss(p[1] - q.y, q.sy * spread); }
  d *= amt; return d ? [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d] : p;
}
const R0: number[] = [], R1: number[] = [], R2: number[] = [];
/** Point and outward normal on a ring surface. */
export function surf(ring: RingFn, V: number, th: number): { p: V3; n: V3 } {
  const e = 0.012; ring(V, R0); ring(V + e, R1); ring(V - e, R2);
  const p = ringPoint(R0, th), a = ringPoint(R0, th + 0.02), b = ringPoint(R0, th - 0.02), u = ringPoint(R1, th), d = ringPoint(R2, th);
  return { p, n: norm(cross(sub(a, b), sub(u, d))) };
}
