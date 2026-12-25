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

/** `cap`: most the cloth may swing by itself, radians. `wide`: skirts and robes swing freely; tops lie on the hips and move less.
 *  `ride`: how far a thigh pushes a hem up, as a share of its length: a shirt bunches at the waist before it swings out.
 *  Either kind is moved aside by a thigh that pushes from inside, and spreads out on the floor when its owner sits down there. */
export interface ClothFeel { sway: number; flare: number; stiff: number; rest: number; cap: number; wide: boolean; ride: number }
export const TOP_FEEL: ClothFeel = { sway: 0.3, flare: 0, stiff: 1, rest: 0, cap: 0.17, wide: false, ride: 0.42 };
export const SKIRT_FEEL: ClothFeel = { sway: 0.4, flare: 0.25, stiff: 1, rest: 0, cap: 0.15, wide: true, ride: 0 };
export class Springs {
  private chain: THREE.Bone[]; private hair: HairSpring[]; private dir = new Float32Array(24); private dvel = new Float32Array(24); private off = new Float32Array(24); private hemZ = new Float32Array(8);
  private lag = new THREE.Vector3(); private lagV = new THREE.Vector3(); private live = false; private belly: THREE.Bone; private bRest = new THREE.Vector3(); private bP = new THREE.Vector3(); private bV = new THREE.Vector3();
  private piv: { dx: number; dz: number; px: number; pz: number }[] = []; private py: number; private pivY: number; private hx: number;
  constructor(private object: THREE.Object3D, private rig: Rig, private sk: BodySkeleton, private ring: HemRing, private feel: ClothFeel, private jiggle: number, hair: SpringSpec[]) {
    const b = rig.bones; this.chain = [b.root, b.hips, b.spine, b.chest, b.neck, b.head]; const H = rig.body.height; this.hair = hair.map(s => new HairSpring(s, H)); this.belly = sk.extra.belly; this.bRest.copy(this.belly.position);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, dx = Math.sin(a), dz = Math.cos(a); this.piv.push({ dx, dz, px: ring.rx * dx, pz: ring.z + ring.rz * dz }); this.hemZ[k] = sk.hem[k].position.z; } this.py = ring.y - rig.joints.thighL[1]; this.pivY = ring.y - rig.joints.hips[1]; this.hx = rig.body.hipW / 2;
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
    const inv = 1 / Math.max(ring.len, 0.08 * H); let sx = lx * inv * feel.sway * (feel.wide ? 1 : 0.4), sz = lz * inv * feel.sway; const sm = Math.sqrt(sx * sx + sz * sz); if (sm > feel.cap) { sx *= feel.cap / sm; sz *= feel.cap / sm; } const lift = Math.min(feel.cap * 0.4, Math.max(0, ly * inv * feel.flare)), inMax = feel.wide ? -0.08 : -0.015;
    const floor = Math.min(0, object.matrixWorld.elements[13]) + 0.012 * H; this.leg(bones.thighL.quaternion, 1); this.leg(bones.thighR.quaternion, -1); const L = ring.len, cur = this.dir, vel = this.dvel, kk = 260 * feel.stiff, live = this.live, f = 1 - Math.exp(-dt * 26);
    // bent over with both knees up: the tail falls onto the seat instead of standing out behind like a board
    const bend = Math.min(1, Math.max(0, (Math.min(LL.y, LR.y) + 0.65) / 0.5)) * TAIL * H / L;
    for (let k = 0; k < 8; k++) {
      const p = this.piv[k], o = k * 3; const out = -bend * Math.min(1, Math.max(0, (e[1] * p.dx + e[9] * p.dz) * 1.4)) + Math.min(feel.cap, Math.max(inMax, feel.rest + sx * p.dx + sz * p.dz + lift)), side = (sx * p.dz - sz * p.dx) * 0.4;
      // free-hanging direction, then each thigh drags the cloth in front of it along its own heading
      let tx = Math.sin(out) * p.dx + side * p.dz, ty = -Math.cos(out), tz = Math.sin(out) * p.dz - side * p.dx;
      D[0] = tx; D[1] = ty; D[2] = tz; this.aim(k, 0, L, ring.clear); this.aim(k, 9, L, ring.clear); push(0, 0); push(9, 0); tx = D[0]; ty = D[1]; tz = D[2]; const far = T[15] * T[15] + T[16] * T[16] + T[17] * T[17] > T[6] * T[6] + T[7] * T[7] + T[8] * T[8] ? 9 : 0, ux = T[far + 6], uy = T[far + 7], uz = T[far + 8];
      const u = this.off; if (live) { u[o] += (ux - u[o]) * f; u[o + 1] += (uy - u[o + 1]) * f; u[o + 2] += (uz - u[o + 2]) * f; } else { u[o] = ux; u[o + 1] = uy; u[o + 2] = uz; } sk.hem[k].position.set(p.px + u[o], this.pivY + u[o + 1], this.hemZ[k] + u[o + 2]);
      if (!live) { cur[o] = tx; cur[o + 1] = ty; cur[o + 2] = tz; vel[o] = vel[o + 1] = vel[o + 2] = 0; }
      vel[o] += ((tx - cur[o]) * kk - vel[o] * 18) * dt; vel[o + 1] += ((ty - cur[o + 1]) * kk - vel[o + 1] * 18) * dt; vel[o + 2] += ((tz - cur[o + 2]) * kk - vel[o + 2] * 18) * dt;
      let cx = cur[o] + vel[o] * dt, cy = cur[o + 1] + vel[o + 1] * dt, cz = cur[o + 2] + vel[o + 2] * dt; D[0] = cx; D[1] = cy; D[2] = cz; push(0, 1); push(9, 1); cx = D[0]; cy = D[1]; cz = D[2];
      let l = 1 / Math.sqrt(cx * cx + cy * cy + cz * cz); cx *= l; cy *= l; cz *= l;
      // sitting down: what would hang through the floor leans out a little and bunches up there, so it still covers the seat
      const low = e[1] * (p.px + u[o]) + e[5] * (this.pivY + u[o + 1]) + e[9] * (p.pz + u[o + 2]) + e[13] - floor; let dy = e[1] * cx + e[5] * cy + e[9] * cz, bunch = 1;
      if (low + dy * L < 0) {
        const ny = Math.max(-1, Math.min(-LEAN, -low / L)); if (dy < ny) {
          const n = e[1] * p.dx + e[9] * p.dz; let ox = p.dx - e[1] * n, oy = -e[5] * n, oz = p.dz - e[9] * n; l = 1 / Math.max(0.05, Math.sqrt(ox * ox + oy * oy + oz * oz)); ox *= l; oy *= l; oz *= l;
          const d = cx * ox + cy * oy + cz * oz, r = Math.sqrt(Math.max(0, d * d + dy * dy - ny * ny)), g = d > -0.15 ? r - d : -r - d, a = ny - dy; cx += e[1] * a + ox * g; cy += e[5] * a + oy * g; cz += e[9] * a + oz * g; l = 1 / Math.sqrt(cx * cx + cy * cy + cz * cz); cx *= l; cy *= l; cz *= l; dy = ny; }
        bunch = Math.min(1, Math.max(0.3, -low / (dy * L)));
      }
      cur[o] = cx; cur[o + 1] = cy; cur[o + 2] = cz;
      sk.hem[k].scale.y = Math.min(bunch, 1 - (feel.wide ? 0.22 : GATHER) * Math.min(1, Math.max(0, (cy + (feel.wide ? 0.72 : 0.9)) / 0.72))); // cloth gathers on the lap instead of sticking out past the knees
      // shortest arc from straight down to the cloth direction
      const w = 1 - cy; const q = sk.hem[k].quaternion; if (w < 0.02) q.set(1, 0, 0, 0); else { l = 1 / Math.sqrt(w * w + cx * cx + cz * cz); q.set(-cz * l, 0, cx * l, w * l); }
    }
    if (this.jiggle > 0) { // belly: a soft mass that trails the spine
      const sM = bones.spine.matrixWorld; v0.copy(this.bRest).applyMatrix4(sM); if (!this.live || this.bP.distanceToSquared(v0) > 0.25) { this.bP.copy(v0); this.bV.set(0, 0, 0); }
      this.bV.x += ((v0.x - this.bP.x) * 420 - this.bV.x * 13) * dt; this.bV.y += ((v0.y - this.bP.y) * 420 - this.bV.y * 13) * dt; this.bV.z += ((v0.z - this.bP.z) * 420 - this.bV.z * 13) * dt; this.bP.addScaledVector(this.bV, dt);
      v1.copy(this.bP).sub(v0); const mx = 0.016 * H * this.jiggle, l = v1.length(); if (l > mx) { v1.multiplyScalar(mx / l); this.bP.copy(v0).add(v1); } const g = sM.elements; this.belly.position.set(this.bRest.x + v1.x * g[0] + v1.y * g[1] + v1.z * g[2], this.bRest.y + v1.x * g[4] + v1.y * g[5] + v1.z * g[6], this.bRest.z + v1.x * g[8] + v1.y * g[9] + v1.z * g[10]); }
    this.live = true; for (let i = 0; i < this.hair.length; i++) this.hair[i].step(dt);
  }
  /** Where one thigh wants the cloth at hem bone k, written to T[i..]: how strongly it pushes (soft and hard pass), the direction as sine and
   *  cosine along the thigh's heading, that heading, and how far it lifts the hanging point: a well bent hip rises above it, and turning the
   *  cloth would not be enough. Runs 16 times per character and frame, so it has no trigonometry. */
  private aim(k: number, i: number, L: number, clear: number) {
    const p = this.piv[k], sg = i ? -1 : 1, t = i ? LR : LL, top = !this.feel.wide; T[i] = T[i + 1] = T[i + 6] = T[i + 7] = T[i + 8] = 0; const lat = Math.min(1, Math.max(0, top ? SAG + p.dx * sg * 1.8 : 0.68 + p.dx * sg * 1.4)); if (lat <= 0) return;
    let hx = t.x + p.dx * 0.16, hz = t.z + p.dz * 0.16, l = Math.sqrt(hx * hx + hz * hz); if (l < 1e-4) return; hx /= l; hz /= l; const c = hx * p.dx + hz * p.dz; const from = top ? SIDE : 0.1; if (c <= from) return; const f = c > 0.75 ? 1 : (c - from) / (0.75 - from), w = lat * f * f * (3 - 2 * f);
    let sa = t.x * hx + t.z * hz, ca = -t.y; l = 1 / Math.sqrt(sa * sa + ca * ca); sa *= l; ca *= l; const ph = (p.px - this.hx * sg) * hx + p.pz * hz, sq = sa * sa, m = ca < 0.75 ? 1 : Math.min(1, Math.max(0, (Math.abs(sa) * (1 + sq * (0.1667 + sq * 0.075)) - 0.12) / 0.6));
    const room = ph < clear ? ph + (clear - ph) * m : clear, ride = this.feel.ride * L * w * m * Math.min(1, Math.max(0.55, (ca + 0.1) / 0.7)), gap = room - ((this.py + ride) * sa + ph * ca), up = Math.min(clear * 0.7, Math.max(0, gap)) * w; T[i + 6] = hx * ca * up; T[i + 7] = sa * up + ride; T[i + 8] = hz * ca * up;
    const q = Math.min(0.9, Math.max(-0.95, (gap - up - (top || hz < 0 ? 0 : TAPER * clear * m)) / L)), cq = Math.sqrt(1 - q * q); let sb = sa * cq + ca * q, cb = ca * cq - sa * q; if (cb < -0.5885 && sa > 0) { sb = 0.8085; cb = -0.5885; } // at most 126 degrees
    // The back of a shirt mostly slides up over the seat and hardly swings. The hard pass works on the moving cloth, where a partial push would add up frame by frame.
    T[i] = top && hz < 0 ? w * 0.45 : w; T[i + 1] = top ? (hz < 0 ? 0 : w * w) : w; T[i + 2] = sb; T[i + 3] = cb; T[i + 4] = hx; T[i + 5] = hz;
  }
  private leg(q: THREE.Quaternion, s: number) { const o = s > 0 ? LL : LR; o.x = -2 * (q.x * q.y - q.w * q.z); o.y = -(1 - 2 * (q.x * q.x + q.z * q.z)); o.z = -2 * (q.y * q.z + q.w * q.x); return o; }
}
/** Skirts: how much thinner a thigh is where the hem lies than where the skirt starts, as a share of the clearance. */
const TAPER = 0.5;
/** Cloth on the floor leans out at most this far, as the cosine to the vertical. */
const LEAN = 0.75;
/** How far the back of a hem swings in over the seat when its owner bends down, as a share of body height. More pushes the lining out through the cloth. */
const TAIL = 0.03;
/** Shirts: hem bones turned further from the thigh's heading than this cosine stay down and keep the seat covered. */
const SIDE = 0.4;
/** Shirts: how much of the hem bunches up at the waist when a thigh lifts it. Less leaves a stiff plate standing out in front. */
const GATHER = 0.55;
/** Shirts: how much each thigh lifts the middle of the front. The rest sags between the legs. */
const SAG = 0.6;
const T = new Float64Array(18), D = new Float64Array(3);
/** Moves the cloth direction D out of the way of the thigh aimed at T[i..]; cloth that already hangs clear of it is left alone. */
function push(i: number, hard: number) {
  const w = T[i + hard]; if (w <= 0) return; const sb = T[i + 2], cb = T[i + 3], hx = T[i + 4], hz = T[i + 5]; if (-sb * D[1] - cb * (D[0] * hx + D[2] * hz) <= 0) return;
  D[0] += (hx * sb - D[0]) * w; D[1] += (-cb - D[1]) * w; D[2] += (hz * sb - D[2]) * w;
}
const LL = { x: 0, y: -1, z: 0 }, LR = { x: 0, y: -1, z: 0 };
