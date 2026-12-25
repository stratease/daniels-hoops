// Helper bones that make plain linear skinning behave: half-rotation bones at shoulders, elbows, hips and knees keep volume,
// a twist bone spreads wrist roll along the forearm, and a ring of eight "hem" bones carries shirts, skirts and robes.
import * as THREE from 'three';
import { BONES, poseForBinding, toTPose, type BoneName, type Rig } from '../rig';
import { clamp, lerp, sstep, TAU, type V3 } from './util';
import type { Weigh } from './mesh';

export const EXTRA = ['shHalfL', 'elHalfL', 'foTwL', 'hipHalfL', 'knHalfL', 'shHalfR', 'elHalfR', 'foTwR', 'hipHalfR', 'knHalfR', 'belly',
  'hem0', 'hem1', 'hem2', 'hem3', 'hem4', 'hem5', 'hem6', 'hem7'] as const;
export type XBone = BoneName | (typeof EXTRA)[number];
export const ALL: XBone[] = [...BONES, ...EXTRA];
export const NB = ALL.length;
export const BI = Object.fromEntries(ALL.map((n, i) => [n, i])) as Record<XBone, number>;
export const SWAP = new Int16Array(ALL.map((n, i) => {
  if (n.startsWith('hem')) return BI[('hem' + ((8 - +n[3]) % 8)) as XBone];
  const m = n.endsWith('L') ? n.slice(0, -1) + 'R' : n.endsWith('R') ? n.slice(0, -1) + 'L' : n; return BI[m as XBone] ?? i; }));
const HALF: [XBone, BoneName, BoneName][] = [['shHalfL', 'clavL', 'armL'], ['elHalfL', 'armL', 'foreL'], ['hipHalfL', 'hips', 'thighL'], ['knHalfL', 'thighL', 'shinL'],
  ['shHalfR', 'clavR', 'armR'], ['elHalfR', 'armR', 'foreR'], ['hipHalfR', 'hips', 'thighR'], ['knHalfR', 'thighR', 'shinR']];

/** Hem ring dimensions in bind pose, from the outfit's hanging garment. */
export interface HemRing { y: number; rx: number; rz: number; z: number; len: number; clear: number }
export interface BodySkeleton { skeleton: THREE.Skeleton; extra: Record<string, THREE.Bone>; drive(): void; hem: THREE.Bone[]; hemRest: number[] }

/** How much of the shoulder's turn the top of a sleeveless strap follows. */
const VEST = 0.15;
const Q0 = new THREE.Quaternion();
export function hemPivot(r: HemRing, k: number): V3 { const a = (k / 8) * TAU; return [r.rx * Math.sin(a), r.y, r.z + r.rz * Math.cos(a)]; }

/** Adds the helper bones to a rig and returns a skeleton bound in BIND_POSE. Leaves the rig in T-pose. */
export function makeSkeleton(rig: Rig, ring: HemRing, bellyAt: V3): BodySkeleton {
  const extra: Record<string, THREE.Bone> = {}, j = rig.joints;
  const add = (n: string, parent: THREE.Bone, x: number, y: number, z: number) => { const b = new THREE.Bone(); b.name = n; b.position.set(x, y, z); parent.add(b); extra[n] = b; return b; };
  for (const [n, p, src] of HALF) { const s = rig.bones[src].position; add(n, rig.bones[p], s.x, s.y, s.z); }
  add('foTwL', rig.bones.foreL, 0, 0, 0); add('foTwR', rig.bones.foreR, 0, 0, 0);
  add('belly', rig.bones.spine, bellyAt[0] - j.spine[0], bellyAt[1] - j.spine[1], bellyAt[2] - j.spine[2]);
  const hem: THREE.Bone[] = [];
  for (let k = 0; k < 8; k++) { const p = hemPivot(ring, k); hem.push(add('hem' + k, rig.bones.hips, p[0] - j.hips[0], p[1] - j.hips[1], p[2] - j.hips[2])); }
  const halves = HALF.map(([n, , s]) => [extra[n], rig.bones[s]] as const);
  const tw = [[extra.foTwL, rig.bones.handL], [extra.foTwR, rig.bones.handR]] as const;
  const drive = () => {
    for (let i = 0; i < halves.length; i++) { const h = halves[i][0].quaternion; h.slerpQuaternions(Q0, halves[i][1].quaternion, 0.5); }
    for (let i = 0; i < 2; i++) { const q = tw[i][1].quaternion; const ang = 2 * Math.atan2(q.x, q.w); const a = (ang > Math.PI ? ang - TAU : ang < -Math.PI ? ang + TAU : ang) * 0.3; tw[i][0].quaternion.set(Math.sin(a), 0, 0, Math.cos(a)); }
  };
  poseForBinding(rig); drive(); rig.bones.root.updateMatrixWorld(true);
  const bones = [...rig.list, ...EXTRA.map(n => extra[n])];
  const skeleton = new THREE.Skeleton(bones, bones.map(b => b.matrixWorld.clone().invert()));
  toTPose(rig); drive(); rig.bones.root.updateMatrixWorld(true);
  return { skeleton, extra, drive, hem, hemRest: [] };
}

export interface Bind { M: Record<BoneName, THREE.Matrix4>; J: Record<BoneName, V3> }
export function bindInfo(rig: Rig): Bind {
  poseForBinding(rig); const M: any = {}, J: any = {};
  for (const n of BONES) { const m = rig.bones[n].matrixWorld.clone(), e = m.elements; M[n] = m; J[n] = [e[12], e[13], e[14]]; }
  toTPose(rig); return { M, J };
}
export const xf = (m: THREE.Matrix4, x: number, y: number, z: number): V3 => { const e = m.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };

/** Skin weights as smooth functions of the bind-pose position, so every layer at the same place moves the same way. */
export function weights(rig: Rig, bind: Bind, belly: { c: V3; r: number; k: number }) {
  const b = rig.body, H = b.height, J = bind.J, shY = b.shoulderY * H, hipY = b.hipY * H, T = shY - hipY, sw = b.shoulderW / 2;
  const ua = b.armLen * 0.53, fa = b.armLen * 0.47, arm = bind.M.armL.elements, fore = bind.M.foreL.elements, el = H * 0.034;
  const spineChain = (y: number, z: number, W: Float32Array, k: number) => {
    const a = sstep(J.spine[1] - T * 0.13, J.spine[1] + T * 0.13, y), c = sstep(J.chest[1] - T * 0.16, J.chest[1] + T * 0.14, y), n = sstep(J.neck[1] - H * 0.012, J.neck[1] + H * 0.03, y) * 0.55;
    W[BI.hips] += k * (1 - a); W[BI.spine] += k * a * (1 - c); W[BI.chest] += k * a * c * (1 - n); W[BI.neck] += k * a * c * n;
  };
  /** Torso, shoulders and whole arm. With `vest`, for sleeveless tops: the armhole hugs the ribs and the strap rides on the collarbone,
   *  so a raised arm slides out of the hole instead of lifting its edge. `y0`, `y1`: heights between which the shoulder starts to pull. */
  const trunk = (vest: number, y0 = 0, y1 = 0): Weigh => (x, y, z, W) => {
    const R = x < 0, ax = Math.abs(x);
    // cloth low on the flank stays with the ribs; the underside of the arm lets go of them quickly so raised arms do not balloon
    const q = ax - 0.8 * sw + 0.2 * (y - shY); let A = sstep(-0.2 * sw, 0.42 * sw, q);
    if (A > 0) { const rx = ax - arm[12], ry = y - arm[13], rz = z - arm[14], s = rx * arm[0] + ry * arm[1] + rz * arm[2], d2 = rx * rx + ry * ry + rz * rz - s * s; A *= Math.max(sstep(shY - T * 0.44, shY - T * 0.2, y), s > 0 ? sstep(0.13 * H, 0.09 * H, Math.sqrt(Math.max(0, d2))) : 0); if (vest) A *= vest * sstep(y0, y1, y); }
    const B = R ? 'R' : 'L';
    let rest = 1;
    if (A > 0) {
      const half = A < 0.5 ? A * 2 : 2 - A * 2, full = A < 0.5 ? 0 : A * 2 - 1;
      rest = 1 - half - full; if (rest < 0) rest = 0;
      W[BI[('shHalf' + B) as XBone]] += half;
      const s = (ax - arm[12]) * arm[0] + (y - arm[13]) * arm[1] + (z - arm[14]) * arm[2];
      const e = sstep(ua - el, ua + el, s), eh = e < 0.5 ? e * 2 : 2 - e * 2, ef = e < 0.5 ? 0 : e * 2 - 1, ea = 1 - eh - ef;
      W[BI[('arm' + B) as XBone]] += full * ea; W[BI[('elHalf' + B) as XBone]] += full * eh;
      if (ef > 0) {
        const t = (ax - fore[12]) * fore[0] + (y - fore[13]) * fore[1] + (z - fore[14]) * fore[2];
        const h = sstep(fa - H * 0.012, fa + H * 0.012, t), tw = sstep(fa * 0.15, fa * 0.95, t);
        W[BI[('hand' + B) as XBone]] += full * ef * h; W[BI[('foTw' + B) as XBone]] += full * ef * (1 - h) * tw; W[BI[('fore' + B) as XBone]] += full * ef * (1 - h) * (1 - tw);
      }
    }
    if (rest > 0) {
      const cl = sstep(0.18 * sw, 0.75 * sw, ax) * sstep(shY - T * 0.3, shY - T * 0.02, y) * 0.85;
      W[BI[('clav' + B) as XBone]] += rest * cl;
      const base = rest * (1 - cl);
      const d2 = (x - belly.c[0]) ** 2 + (y - belly.c[1]) ** 2 + (z - belly.c[2]) ** 2, bl = belly.k * Math.exp(-d2 / (2 * belly.r * belly.r));
      if (bl > 0.01) W[BI.belly] += base * bl;
      spineChain(y, z, W, base * (1 - (bl > 0.01 ? bl : 0)));
    }
  };
  const upper = trunk(0), vest = trunk(VEST, shY - T * 0.16, shY + T * 0.02), /** Bare skin beside a sleeveless top: the flank stays inside the shirt when the arm goes up. */ flank = trunk(1, shY - T * 0.34, shY - T * 0.1);
  const knee = J.shinL[1], ankle = J.footL[1], kn = H * 0.036;
  /** Hips and legs. */
  let kneeFront = 1, kneeBack = 1;
  /** Loose shorts mostly ignore the knee: the front rests on it, the back gives way to the calf. */
  const kneeGrip = (f: number, bk: number) => { kneeFront = f; kneeBack = bk; };
  /** Below this height a point built on the left side belongs to the left leg alone. Sharing it between both legs near the middle line
   *  tore the inside of a trouser leg open as soon as the legs parted. */
  let lockY = -1e9; const oneLeg = (y: number) => { lockY = y; };
  const lower: Weigh = (x, y, z, W) => {
    // the crease runs from the groin up to the outer hip, and the seat stays with the pelvis a little longer
    const ax = Math.abs(x), hy = hipY + H * (0.012 + 0.16 * (ax - b.hipW / 2)) - (z < 0 ? clamp(-z / (0.06 * H)) * 0.018 * H : 0);
    const up = sstep(J.spine[1] - T * 0.13, J.spine[1] + T * 0.13, y);
    const F = sstep(hy + H * 0.05, hy - H * 0.05, y);
    W[BI.spine] += up; const base = 1 - up;
    const half = F < 0.5 ? F * 2 : 2 - F * 2, full = F < 0.5 ? 0 : F * 2 - 1; W[BI.hips] += base * Math.max(0, 1 - half - full);
    const l = Math.max(sstep(-H * 0.012, H * 0.012, x), sstep(lockY, lockY - H * 0.035, y));
    for (const S of ['L', 'R'] as const) {
      const k = (S === 'L' ? l : 1 - l) * base; if (k <= 0) continue;
      W[BI[('hipHalf' + S) as XBone]] += k * half;
      if (full > 0) {
        const e = sstep(knee + kn, knee - kn, y) * (kneeFront === 1 ? 1 : lerp(kneeFront, kneeBack, sstep(0.02 * H, -0.03 * H, z))), eh = e < 0.5 ? e * 2 : 2 - e * 2, ef = e < 0.5 ? 0 : e * 2 - 1;
        W[BI[('thigh' + S) as XBone]] += k * full * (1 - eh - ef); W[BI[('knHalf' + S) as XBone]] += k * full * eh;
        const f = sstep(ankle + H * 0.022, ankle - H * 0.004, y); W[BI[('shin' + S) as XBone]] += k * full * ef * (1 - f); W[BI[('foot' + S) as XBone]] += k * full * ef * f;
      }
    }
  };
  /** Hanging cloth: `base` above the pivot ring, hem bones below it. */
  const hang = (ring: HemRing, base: Weigh): Weigh => {
    const tmp = new Float32Array(NB);
    return (x, y, z, W) => {
      const g = sstep(ring.y + ring.len * 0.22, ring.y - ring.len * 0.2, y);
      if (g > 0) {
        let a = Math.atan2(x / ring.rx, (z - ring.z) / ring.rz) / TAU * 8; if (a < 0) a += 8;
        const i = Math.floor(a) % 8, f = a - Math.floor(a), fs = f * f * (3 - 2 * f) * 0.6 + f * 0.4;
        W[BI.hem0 + i] += g * (1 - fs); W[BI.hem0 + ((i + 1) % 8)] += g * fs;
      }
      if (g < 1) { tmp.fill(0); base(x, y, z, tmp); for (let i = 0; i < NB; i++) W[i] += tmp[i] * (1 - g); }
    };
  };
  const rigid = (n: XBone): Weigh => (x, y, z, W) => { W[BI[n]] = 1; };
  return { upper, vest, flank, lower, hang, rigid, kneeGrip, oneLeg };
}
