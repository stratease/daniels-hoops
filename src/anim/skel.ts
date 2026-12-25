// Skeleton solve in character space (origin at the feet, +Z forward, +X left): FK from channels, two-bone IK, then local rotations for the rig.
import { BONES, PARENT, type BoneName, type Rig } from '../characters/rig';
import { type F, clamp, qBasis, qCopy, qId, qLocal, qMul, qNlerp, qRotX, qRotY, qRotZ, qVec, vNorm } from './math';

export const B = Object.fromEntries(BONES.map((n, i) => [n, i])) as Record<BoneName, number>;
const PAR = Int8Array.from(BONES.map(n => (PARENT[n] ? BONES.indexOf(PARENT[n]!) : -1)));
const ORDER = BONES.length;

export class Skel {
  gq: F = new Float64Array(ORDER * 4); gp: F = new Float64Array(ORDER * 3); lq: F = new Float64Array(ORDER * 4);
  off: F = new Float64Array(ORDER * 3);
  leg: number; arm: number; ua: number; fa: number; th: number; sh: number; ankle: number; toeH: number; footF: number; heelB: number; palm: number; palmT: number; hh: number;
  private t: F = new Float64Array(24); private q: F = new Float64Array(16);
  constructor(public rig: Rig) {
    const j = rig.joints, m = rig.metrics;
    BONES.forEach((n, i) => { const p = PARENT[n], a = j[n], b = p ? j[p] : [0, 0, 0]; for (let k = 0; k < 3; k++) this.off[i * 3 + k] = a[k] - b[k]; });
    this.th = Math.hypot(this.off[B.shinL * 3 + 1], this.off[B.shinL * 3 + 2]); this.sh = Math.hypot(this.off[B.footL * 3 + 1], this.off[B.footL * 3 + 2]);
    this.leg = this.th + this.sh; this.ua = m.upperArm; this.fa = m.foreArm; this.arm = m.upperArm + m.foreArm; this.ankle = j.footL[1]; this.toeH = j.toeL[1];
    this.footF = j.toeL[2] - j.footL[2]; this.heelB = 0.035 * rig.body.height; this.palm = m.palm; this.palmT = rig.body.handLen * 0.1; this.hh = rig.body.headH;
    for (let i = 0; i < ORDER; i++) { qId(this.gq, i * 4); qId(this.lq, i * 4); }
  }
  /** World position of bone b from its parent. */
  place(b: number): void {
    const p = PAR[b], o = b * 3; qVec(this.gp, o, this.gq, p * 4, this.off[o], this.off[o + 1], this.off[o + 2]);
    this.gp[o] += this.gp[p * 3]; this.gp[o + 1] += this.gp[p * 3 + 1]; this.gp[o + 2] += this.gp[p * 3 + 2];
  }
  /** Places bone b and gives it parent rotation * yaw * pitch * roll (pitch forward, roll to the left, yaw to the left). */
  joint(b: number, pitch: number, roll: number, yaw: number): void { this.place(b); const o = b * 4; qCopy(this.gq, o, this.gq, PAR[b] * 4); qRotY(this.gq, o, yaw); qRotX(this.gq, o, pitch); qRotZ(this.gq, o, -roll); }

  // ---------- legs ----------
  /** FK thigh/shin: writes ankle position to t[a..], knee pole to t[p..], foot rotation to fq[fi..]. */
  legFK(s: number, tf: number, ts: number, tt: number, kn: number, an: number, out: F, a: number, p: number, fq: F, fi: number): void {
    const thigh = s ? B.thighR : B.thighL, sg = s ? -1 : 1, q = this.q; this.place(thigh); qCopy(q, 0, this.gq, B.hips * 4); qRotX(q, 0, -tf); qRotZ(q, 0, sg * ts); qRotY(q, 0, sg * tt);
    qVec(out, p, q, 0, 0, 0, 1); qVec(out, a, q, 0, 0, -this.th, 0); qRotX(q, 0, kn); qVec(this.t, 21, q, 0, 0, -this.sh, 0);
    for (let k = 0; k < 3; k++) out[a + k] += this.t[21 + k] + this.gp[thigh * 3 + k];
    qRotX(q, 0, an); qCopy(fq, fi, q, 0);
  }
  /** Ankle of a foot whose ball (or heel, when the toes are up) stands at x,y,z. */
  ankleAt(x: number, y: number, z: number, yaw: number, pitch: number, out: F, a: number): void {
    // the foot turns about the ball when the heel lifts, about the heel when the toes lift
    const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch); let f: number, h: number;
    if (pitch >= 0) { const oy = this.ankle - this.toeH, oz = -this.footF; f = oz * cp + oy * sp; h = this.toeH + oy * cp - oz * sp; }
    else { const oy = this.ankle, oz = this.heelB; f = -this.footF - this.heelB + oz * cp + oy * sp; h = oy * cp - oz * sp; }
    out[a] = x + f * s; out[a + 1] = y + h; out[a + 2] = z + f * c;
  }
  legIK(s: number, ax: number, ay: number, az: number, pole: F, p: number, fq: F, fi: number): void {
    const T = s ? B.thighR : B.thighL, S = T + 1, FT = T + 2, t = this.t;
    this.solve(T, ax, ay, az, this.th, this.sh, pole, p, 0.004);
    // hinge = pole x dir. Rest: thigh points down, hinge = +X
    const h = 9; t[h] = pole[p + 1] * t[2] - pole[p + 2] * t[1]; t[h + 1] = pole[p + 2] * t[0] - pole[p] * t[2]; t[h + 2] = pole[p] * t[1] - pole[p + 1] * t[0]; vNorm(t, h, 1, 0, 0);
    this.hinge(T, S * 3, 3, h); this.hinge(S, FT * 3, 6, h);
    this.place(S); this.place(FT); qCopy(this.gq, FT * 4, fq, fi); this.place(FT + 1);
  }
  /** t[0..2] = dir to target, t[3..5] = upper bone dir, t[6..8] = lower bone dir. */
  private solve(b: number, x: number, y: number, z: number, l1: number, l2: number, pole: F, p: number, soft: number): void {
    const t = this.t, gp = this.gp; t[0] = x - gp[b * 3]; t[1] = y - gp[b * 3 + 1]; t[2] = z - gp[b * 3 + 2];
    let d = vNorm(t, 0, 0, -1, 0); const max = (l1 + l2) * 0.9995, ds = max * (1 - soft), min = Math.abs(l1 - l2) + 0.12 * (l1 + l2);
    if (d > ds) d = max - (max - ds) * Math.exp(-(d - ds) / (max - ds)); if (d < min) d = min;
    // pole made perpendicular to the reach direction
    const dp = pole[p] * t[0] + pole[p + 1] * t[1] + pole[p + 2] * t[2]; pole[p] -= dp * t[0]; pole[p + 1] -= dp * t[1]; pole[p + 2] -= dp * t[2]; vNorm(pole, p, 0, 0, 1);
    const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c);
    for (let k = 0; k < 3; k++) { t[3 + k] = t[k] * c + pole[p + k] * s; t[6 + k] = (t[k] * d - t[3 + k] * l1) / l2; }
    vNorm(t, 6);
  }
  /** Rotation of a leg bone: rest direction of `child` offset -> t[d..], X -> hinge. */
  private hinge(b: number, childOff: number, d: number, h: number): void {
    const t = this.t, q = this.q, oy = this.off[childOff + 1], oz = this.off[childOff + 2], n = 1 / Math.hypot(oy, oz), ry = oy * n, rz = oz * n;
    // basis (h, d, h x d) times transpose of (X, r, X x r)
    const zx = t[h + 1] * t[d + 2] - t[h + 2] * t[d + 1], zy = t[h + 2] * t[d] - t[h] * t[d + 2], zz = t[h] * t[d + 1] - t[h + 1] * t[d];
    const yx = t[d] * ry - zx * rz, yy = t[d + 1] * ry - zy * rz, yz = t[d + 2] * ry - zz * rz, wx = t[d] * rz + zx * ry, wy = t[d + 1] * rz + zy * ry, wz = t[d + 2] * rz + zz * ry;
    qBasis(q, 0, t[h], t[h + 1], t[h + 2], yx, yy, yz, wx, wy, wz); qCopy(this.gq, b * 4, q, 0);
  }

  // ---------- arms ----------
  /** FK arm from the chest. Writes wrist position, elbow pole and hand rotation, does not touch the bones. */
  armFK(s: number, af: number, ab: number, at: number, el: number, pr: number, wf: number, wd: number, out: F, a: number, p: number, hq: F, hi: number): void {
    const sg = s ? -1 : 1, q = this.q, arm = s ? B.armR : B.armL, t = this.t;
    qCopy(q, 0, this.gq, B.chest * 4); qRotX(q, 0, -af); qRotZ(q, 0, sg * ab); qRotY(q, 0, -sg * at); qRotZ(q, 0, (-sg * Math.PI) / 2);
    qVec(out, a, q, 0, sg * this.ua, 0, 0); qVec(out, p, q, 0, 0, 0, -1);
    qRotY(q, 0, -sg * el); qVec(t, 21, q, 0, sg * this.fa, 0, 0); for (let k = 0; k < 3; k++) out[a + k] += t[21 + k] + this.gp[arm * 3 + k];
    qRotX(q, 0, pr); qRotZ(q, 0, -sg * wf); qRotY(q, 0, -sg * wd); qCopy(hq, hi, q, 0);
  }
  /** Solves arm and forearm to the wrist target, shares the hand twist with the forearm. */
  armIK(s: number, x: number, y: number, z: number, pole: F, p: number, hq: F, hi: number): void {
    const sg = s ? -1 : 1, A = s ? B.armR : B.armL, E = A + 1, H = A + 2, t = this.t, gq = this.gq; this.place(A); this.solve(A, x, y, z, this.ua, this.fa, pole, p, 0.01);
    const h = 9; t[h] = sg * (t[1] * pole[p + 2] - t[2] * pole[p + 1]); t[h + 1] = sg * (t[2] * pole[p] - t[0] * pole[p + 2]); t[h + 2] = sg * (t[0] * pole[p + 1] - t[1] * pole[p]); vNorm(t, h);
    for (let k = 0; k < 2; k++) {
      const d = 3 + k * 3, xx = sg * t[d], xy = sg * t[d + 1], xz = sg * t[d + 2];
      qBasis(gq, (A + k) * 4, xx, xy, xz, t[h], t[h + 1], t[h + 2], xy * t[h + 2] - xz * t[h + 1], xz * t[h] - xx * t[h + 2], xx * t[h + 1] - xy * t[h]);
    }
    this.place(E); const q = this.q;
    // twist of the hand about the forearm: half of it goes to the forearm so the sleeve and wrist do not candy-wrap
    // (stays on last frame's branch, otherwise the forearm would flip over at half a turn)
    qLocal(q, 4, gq, E * 4, hq, hi); const PI2 = 2 * Math.PI, last = this.tw[s]; let tw = 2 * Math.atan2(q[4], q[7]); tw += Math.round((last - tw) / PI2) * PI2; if (Math.abs(tw) > 3.9) tw -= Math.sign(tw) * PI2;
    this.tw[2 + s] = tw; const f = clamp(clamp(tw, -2.4, 2.4) * 0.5, this.tw[4 + s] - this.twLim, this.tw[4 + s] + this.twLim); this.tw[6 + s] = f; qRotX(gq, E * 4, f);
    // wrist range
    qLocal(q, 4, gq, E * 4, hq, hi); let w = Math.abs(q[7]); if (w > 1) w = 1; const ang = 2 * Math.acos(w), lim = 1.5;
    if (ang > lim) { qId(q, 8); qNlerp(q, 4, q, 8, q, 4, lim / ang); qMul(gq, H * 4, gq, E * 4, q, 4); } else qCopy(gq, H * 4, hq, hi);
    this.place(H);
  }
  /** Forearm twist: 0,1 last frame's turn, 2,3 this frame's, 4..7 the same for the share the forearm took. */
  private tw = new Float64Array(8); private twLim = 9;
  /** Call once per frame before the arms are solved. */
  frame(dt: number, cut: boolean): void { const t = this.tw; for (let i = 0; i < 2; i++) { t[i] = cut ? 0 : t[2 + i]; t[4 + i] = cut ? 0 : t[6 + i]; } this.twLim = cut ? 9 : 26 * dt; }
  /** Last resort against single-frame snaps: no arm or leg joint may turn faster than this (rad/s). */
  limit(dt: number, arms: number, legs: number): void {
    const l = this.lq, o = this.old; if (this.hasOld) for (let i = 1; i < ORDER; i++) {
      const leg = (i >= B.thighL && i < B.thighL + 4) || (i >= B.thighR && i < B.thighR + 4), arm = (i >= B.armL && i <= B.handL) || (i >= B.armR && i <= B.handR); if (!leg && !arm) continue;
      const k = i * 4, d = Math.abs(l[k] * o[k] + l[k + 1] * o[k + 1] + l[k + 2] * o[k + 2] + l[k + 3] * o[k + 3]), lim = (leg ? legs : arms) * dt, an = 2 * Math.acos(Math.min(1, d)); if (an > lim) { this.limited++; this.lastLimited = i; qNlerp(l, k, o, k, l, k, lim / an); }
    }
    o.set(l); this.hasOld = true;
  }
  /** Turn of the hand about the forearm that the last solve asked for. */
  twist(s: number): number { return this.tw[2 + s]; }
  forget(): void { this.hasOld = false; }
  private old = new Float64Array(ORDER * 4); private hasOld = false;
  /** How many joint-frames limit() had to hold back (tests). */
  limited = 0; lastLimited = -1;
  fingers(s: number, curl: number, thumb: number): void {
    const sg = s ? -1 : 1, H = s ? B.handR : B.handL, q = this.gq; this.place(H + 1); qCopy(q, (H + 1) * 4, q, H * 4); qRotZ(q, (H + 1) * 4, -sg * curl);
    this.place(H + 2); qCopy(q, (H + 2) * 4, q, H * 4); qRotX(q, (H + 2) * 4, thumb); qRotY(q, (H + 2) * 4, -sg * thumb * 0.4);
  }
  /** Global to local for every bone. */
  locals(): void {
    qCopy(this.lq, 0, this.gq, 0);
    for (let i = 1; i < ORDER; i++) qLocal(this.lq, i * 4, this.gq, PAR[i] * 4, this.gq, i * 4);
  }
  write(): void {
    const l = this.rig.list, q = this.lq, h = B.hips * 3;
    // straight into the fields: quaternion.set() would also rebuild the unused Euler angles of every bone
    for (let i = 0; i < ORDER; i++) { const o = i * 4, r = l[i].quaternion as unknown as { _x: number; _y: number; _z: number; _w: number }; r._x = q[o]; r._y = q[o + 1]; r._z = q[o + 2]; r._w = q[o + 3]; }
    l[B.hips].position.set(this.gp[h], this.gp[h + 1], this.gp[h + 2]);
  }
}
