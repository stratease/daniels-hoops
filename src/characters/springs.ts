// Secondary motion: hanging cloth on the hem ring (driven by the thighs so running legs never pierce it), belly jiggle, and the
// generic hair / accessory springs the heads ask for. No allocations after construction.
import * as THREE from 'three';
import type { Rig } from './rig';
import type { BodySkeleton, HemRing } from './body/skeleton';

export interface SpringSpec { bone: THREE.Bone; stiffness: number; damping: number; gravity: number; limit: number }
const TAU = Math.PI * 2;
const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), m0 = new THREE.Matrix4();

class HairSpring {
  private tip = new THREE.Vector3(); private vel = new THREE.Vector3(); private rest = new THREE.Vector3(); private restQ = new THREE.Quaternion(); private L: number; private dir = new THREE.Vector3(); private live = false;
  constructor(private s: SpringSpec, scale: number) {
    const b = s.bone, t = b.userData.tip as THREE.Vector3 | undefined; const c = b.children.find(x => (x as THREE.Bone).isBone);
    if (t) this.rest.copy(t); else if (c) this.rest.copy(c.position); if (this.rest.lengthSq() < 1e-8) this.rest.set(0, -0.06 * scale, 0);
    this.restQ.copy(b.quaternion); this.L = this.rest.length(); this.dir.copy(this.rest).normalize().applyQuaternion(this.restQ);
  }
  step(dt: number) {
    const b = this.s.bone, P = b.parent!.matrixWorld; b.quaternion.copy(this.restQ);
    v0.copy(b.position).applyMatrix4(P); v1.copy(this.dir).transformDirection(P); v2.copy(v0).addScaledVector(v1, this.L); // rest tip
    if (!this.live || this.tip.distanceToSquared(v2) > 1) { this.tip.copy(v2); this.vel.set(0, 0, 0); this.live = true; }
    const k = this.s.stiffness, c = this.s.damping, e = this.vel; e.x += ((v2.x - this.tip.x) * k - e.x * c) * dt; e.y += ((v2.y - this.tip.y) * k - e.y * c - this.s.gravity) * dt; e.z += ((v2.z - this.tip.z) * k - e.z * c) * dt;
    this.tip.addScaledVector(e, dt); v2.copy(this.tip).sub(v0).normalize();
    const cos = Math.min(1, Math.max(-1, v2.dot(v1))), ang = Math.acos(cos), lim = this.s.limit; if (ang > lim) { const t = lim / ang; const s = Math.sin(ang) || 1; const a = Math.sin((1 - t) * ang) / s, d = Math.sin(t * ang) / s; v2.set(v1.x * a + v2.x * d, v1.y * a + v2.y * d, v1.z * a + v2.z * d).normalize(); e.multiplyScalar(0.7); }
    this.tip.copy(v0).addScaledVector(v2, this.L);
    v2.transformDirection(m0.copy(P).invert()); q0.setFromUnitVectors(this.dir, v2); b.quaternion.premultiply(q0);
    b.updateMatrix(); b.matrixWorld.multiplyMatrices(P, b.matrix);
  }
}

/** `cap`: most the cloth may swing by itself, radians. `legs` 1: skirts, moved aside by a thigh that pushes from inside; 0: tops, which
 *  stay on the torso and only ride up a little where a raised thigh sits under the hem. */
export interface ClothFeel { sway: number; flare: number; stiff: number; rest: number; cap: number; legs: number }
export const TOP_FEEL: ClothFeel = { sway: 0.3, flare: 0, stiff: 1, rest: 0, cap: 0.17, legs: 0 };
export const SKIRT_FEEL: ClothFeel = { sway: 0.4, flare: 0.25, stiff: 1, rest: 0, cap: 0.15, legs: 1 };
export class Springs {
  private chain: THREE.Bone[]; private hair: HairSpring[]; private dir = new Float32Array(24); private dvel = new Float32Array(24); private rise = new Float32Array(8); private hemY = new Float32Array(8); private hemZ = new Float32Array(8);
  private lag = new THREE.Vector3(); private lagV = new THREE.Vector3(); private live = false; private belly: THREE.Bone; private bRest = new THREE.Vector3(); private bP = new THREE.Vector3(); private bV = new THREE.Vector3();
  private piv: { dx: number; dz: number; px: number; pz: number }[] = []; private py: number; private hx: number;
  constructor(private object: THREE.Object3D, private rig: Rig, private sk: BodySkeleton, private ring: HemRing, private feel: ClothFeel, private jiggle: number, hair: SpringSpec[]) {
    const b = rig.bones; this.chain = [b.root, b.hips, b.spine, b.chest, b.neck, b.head]; const H = rig.body.height; this.hair = hair.map(s => new HairSpring(s, H)); this.belly = sk.extra.belly; this.bRest.copy(this.belly.position);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, dx = Math.sin(a), dz = Math.cos(a); this.piv.push({ dx, dz, px: ring.rx * dx, pz: ring.z + ring.rz * dz }); this.hemY[k] = sk.hem[k].position.y; this.hemZ[k] = sk.hem[k].position.z; } this.py = ring.y - rig.joints.thighL[1]; this.hx = rig.body.hipW / 2;
  }
  reset() { this.live = false; }
  update(dt: number) {
    dt = Math.min(Math.max(dt, 0), 1 / 30); const { object, rig, ring, feel, sk } = this; const bones = rig.bones;
    object.updateMatrix(); if (object.parent) object.matrixWorld.multiplyMatrices(object.parent.matrixWorld, object.matrix); else object.matrixWorld.copy(object.matrix);
    let P: THREE.Object3D = object; for (const b of this.chain) { b.updateMatrix(); b.matrixWorld.multiplyMatrices(P.matrixWorld, b.matrix); P = b; }
    const H = rig.body.height;
    // one lagging point under the hips gives sway and lift for the whole hem
    const hipM = bones.hips.matrixWorld; v0.set(0, -ring.len, 0).applyMatrix4(hipM); if (!this.live) { this.lag.copy(v0); this.lagV.set(0, 0, 0); }
    const K = 95 * feel.stiff, C = 11; this.lagV.x += ((v0.x - this.lag.x) * K - this.lagV.x * C) * dt; this.lagV.y += ((v0.y - this.lag.y) * K * 1.4 - this.lagV.y * C) * dt; this.lagV.z += ((v0.z - this.lag.z) * K - this.lagV.z * C) * dt; this.lag.addScaledVector(this.lagV, dt);
    v1.copy(this.lag).sub(v0); const md = ring.len * 2.2 + 0.1; if (v1.lengthSq() > md * md) { v1.setLength(md); this.lag.copy(v0).add(v1); }
    const e = hipM.elements; const lx = v1.x * e[0] + v1.y * e[1] + v1.z * e[2], ly = v1.x * e[4] + v1.y * e[5] + v1.z * e[6], lz = v1.x * e[8] + v1.y * e[9] + v1.z * e[10];
    const inv = 1 / Math.max(ring.len, 0.08 * H); let sx = lx * inv * feel.sway * (feel.legs ? 1 : 0.4), sz = lz * inv * feel.sway; const sm = Math.sqrt(sx * sx + sz * sz); if (sm > feel.cap) { sx *= feel.cap / sm; sz *= feel.cap / sm; } const lift = Math.min(feel.cap * 0.4, Math.max(0, ly * inv * feel.flare)), inMax = feel.legs ? -0.08 : -0.015;
    this.leg(bones.thighL.quaternion, 1); this.leg(bones.thighR.quaternion, -1); const L = ring.len, cur = this.dir, vel = this.dvel, kk = 260 * feel.stiff, live = this.live;
    for (let k = 0; k < 8; k++) {
      const p = this.piv[k], o = k * 3; const out = Math.min(feel.cap, Math.max(inMax, feel.rest + sx * p.dx + sz * p.dz + lift)), side = (sx * p.dz - sz * p.dx) * 0.4;
      if (!feel.legs) { const want = Math.max(this.under(k, 0), this.under(k, 1)) * L * 0.62; this.rise[k] = live ? this.rise[k] + (want - this.rise[k]) * Math.min(1, dt * 22) : want; const h = sk.hem[k].position; h.x = p.px + p.dx * this.rise[k] * 0.3; h.y = this.hemY[k] + this.rise[k]; h.z = this.hemZ[k] + p.dz * this.rise[k] * 0.3; }
      // free-hanging direction, then each thigh drags the cloth in front of it along its own heading
      let tx = Math.sin(out) * p.dx + side * p.dz, ty = -Math.cos(out), tz = Math.sin(out) * p.dz - side * p.dx;
      if (feel.legs) for (let s = 0; s < 2; s++) this.push(k, s, tx, ty, tz, L, ring.clear), tx = O.x, ty = O.y, tz = O.z;
      if (!live) { cur[o] = tx; cur[o + 1] = ty; cur[o + 2] = tz; vel[o] = vel[o + 1] = vel[o + 2] = 0; }
      vel[o] += ((tx - cur[o]) * kk - vel[o] * 18) * dt; vel[o + 1] += ((ty - cur[o + 1]) * kk - vel[o + 1] * 18) * dt; vel[o + 2] += ((tz - cur[o + 2]) * kk - vel[o + 2] * 18) * dt;
      let cx = cur[o] + vel[o] * dt, cy = cur[o + 1] + vel[o + 1] * dt, cz = cur[o + 2] + vel[o + 2] * dt; if (feel.legs) for (let s = 0; s < 2; s++) this.push(k, s, cx, cy, cz, L, ring.clear), cx = O.x, cy = O.y, cz = O.z;
      let l = 1 / Math.sqrt(cx * cx + cy * cy + cz * cz); cx *= l; cy *= l; cz *= l; cur[o] = cx; cur[o + 1] = cy; cur[o + 2] = cz;
      if (feel.legs) sk.hem[k].scale.y = 1 - 0.32 * Math.min(1, Math.max(0, (cy + 0.72) / 0.72)); // cloth gathers on the lap instead of sticking out past the knees
      // shortest arc from straight down to the cloth direction
      const w = 1 - cy; const q = sk.hem[k].quaternion; if (w < 0.02) q.set(1, 0, 0, 0); else { l = 1 / Math.sqrt(w * w + cx * cx + cz * cz); q.set(-cz * l, 0, cx * l, w * l); }
    }
    if (this.jiggle > 0) { // belly: a soft mass that trails the spine
      const sM = bones.spine.matrixWorld; v0.copy(this.bRest).applyMatrix4(sM); if (!this.live || this.bP.distanceToSquared(v0) > 0.25) { this.bP.copy(v0); this.bV.set(0, 0, 0); }
      this.bV.x += ((v0.x - this.bP.x) * 420 - this.bV.x * 13) * dt; this.bV.y += ((v0.y - this.bP.y) * 420 - this.bV.y * 13) * dt; this.bV.z += ((v0.z - this.bP.z) * 420 - this.bV.z * 13) * dt; this.bP.addScaledVector(this.bV, dt);
      v1.copy(this.bP).sub(v0); const mx = 0.016 * H * this.jiggle, l = v1.length(); if (l > mx) { v1.multiplyScalar(mx / l); this.bP.copy(v0).add(v1); } const g = sM.elements; this.belly.position.set(this.bRest.x + v1.x * g[0] + v1.y * g[1] + v1.z * g[2], this.bRest.y + v1.x * g[4] + v1.y * g[5] + v1.z * g[6], this.bRest.z + v1.x * g[8] + v1.y * g[9] + v1.z * g[10]); }
    this.live = true; for (let i = 0; i < this.hair.length; i++) this.hair[i].step(dt);
  }
  /** How much a raised thigh sits under this part of a shirt hem, 0..1. */
  private under(k: number, s: number) {
    const p = this.piv[k], sg = s ? -1 : 1, t = s ? LR : LL, h = Math.sqrt(t.x * t.x + t.z * t.z); const back = t.z < 0; if (h < (back ? 0.12 : 0.35)) return 0;
    const lat = Math.min(1, Math.max(0, 0.7 + p.dx * sg * 1.4)), c = (t.x * p.dx + t.z * p.dz) / h; if (c <= 0.15 || lat <= 0) return 0; const f = Math.min(1, (c - 0.15) / 0.6), a = Math.min(1, (Math.atan2(h, -t.y) - (back ? 0.12 : 0.35)) / (back ? 0.75 : 1)); return lat * f * a * a * (3 - 2 * a) * (back ? 0.6 : 1);
  }
  /** Moves a cloth direction out of the way of one thigh; cloth the thigh does not push is left alone. */
  private push(k: number, s: number, x: number, y: number, z: number, L: number, clear: number) {
    const p = this.piv[k], sg = s ? -1 : 1, t = s ? LR : LL; O.x = x; O.y = y; O.z = z; const lat = Math.min(1, Math.max(0, 0.68 + p.dx * sg * 1.4)); if (lat <= 0) return;
    let hx = t.x + p.dx * 0.16, hz = t.z + p.dz * 0.16; let l = Math.sqrt(hx * hx + hz * hz); if (l < 1e-4) return; hx /= l; hz /= l; const c = hx * p.dx + hz * p.dz; if (c <= 0.1) return; const f = c > 0.75 ? 1 : (c - 0.1) / 0.65; const w = lat * f * f * (3 - 2 * f);
    const a = Math.atan2(t.x * hx + t.z * hz, -t.y), ph = (p.px - this.hx * sg) * hx + p.pz * hz; const m0 = Math.min(1, Math.max(0, (Math.abs(a) - 0.12) / 0.6)), room = ph < clear ? ph + (clear - ph) * m0 : clear; const q = (room - (this.py * Math.sin(a) + ph * Math.cos(a))) / L; const b = Math.min(2.2, a + Math.asin(Math.min(0.9, Math.max(-0.95, q)))); const e = Math.atan2(x * hx + z * hz, -y); if (e >= b) return;
    const k2 = w, sb = Math.sin(b), cb = Math.cos(b); O.x = x + (hx * sb - x) * k2; O.y = y + (-cb - y) * k2; O.z = z + (hz * sb - z) * k2;
  }
  private leg(q: THREE.Quaternion, s: number) { const o = s > 0 ? LL : LR; o.x = -2 * (q.x * q.y - q.w * q.z); o.y = -(1 - 2 * (q.x * q.x + q.z * q.z)); o.z = -2 * (q.y * q.z + q.w * q.x); return o; }
}
const O = { x: 0, y: -1, z: 0 };
const LL = { x: 0, y: -1, z: 0 }, LR = { x: 0, y: -1, z: 0 };
