// Broadcast camera on +Z that keeps every human and the ball in frame, plus replay, intro and menu shots.
import * as THREE from 'three';
import { COURT } from '../core/types';
import type { Snap } from './interp';

const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** How far from the winner the victory camera stands. */
const VIC = 5.2;
export class GameCamera {
  cam = new THREE.PerspectiveCamera(31, 16 / 9, 0.1, 400);
  shakeOn = true;
  constructor() { this.cam.layers.enable(1); }   // bystanders
  private pos = new THREE.Vector3(0, 8, 17); private at = new THREE.Vector3(0, 1.2, 0);
  private wantPos = new THREE.Vector3(); private wantAt = new THREE.Vector3();
  private trauma = 0; private t = 0; private push = 0; private cut = true;

  shake(a: number) { this.trauma = Math.min(1, this.trauma + a); }
  pushIn(a: number) { this.push = Math.max(this.push, a); }
  snap() { this.cut = true; }
  resize(w: number, h: number) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }

  play(dt: number, s: Snap) {
    const b = s.ball; let lo = b.pos.x, hi = b.pos.x, zn = Math.max(-5, Math.min(b.pos.z, 7)), anyHuman = false;
    let near = b.pos.z;
    for (const p of s.players) {
      const w = p.human !== null; if (w) anyHuman = true;
      if (w || p.idx === b.holder) { lo = Math.min(lo, p.pos.x); hi = Math.max(hi, p.pos.x); near = Math.max(near, p.pos.z); }
    }
    if (!anyHuman && b.holder < 0) { for (const p of s.players) { if (Math.abs(p.pos.x - b.pos.x) < 5) { lo = Math.min(lo, p.pos.x); hi = Math.max(hi, p.pos.x); } } }
    // lead slightly toward the hoop being attacked so drives have room
    const h = b.holder >= 0 ? s.players[b.holder] : null, lead = h ? (h.team === 0 ? 1.5 : -1.5) : clamp(b.vel.x * 0.12, -1.2, 1.2);
    const half = Math.max(5.1, (hi - lo) / 2 + 2.1);
    const tanH = Math.tan(THREE.MathUtils.degToRad(31) / 2) * this.cam.aspect;
    const dist = clamp(half / tanH, 11.8, 26) - this.push * 2.4;
    const cx = clamp((lo + hi) / 2 + lead, -COURT.length / 2 + 4.2, COURT.length / 2 - 4.2);
    const high = Math.max(0, b.pos.y - 3.4) * 0.35;
    this.wantAt.set(cx, 1.35 + high, clamp(zn * 0.3, -1.4, 1.2) - 0.3);
    const elev = 0.42;
    this.wantPos.set(cx * 0.93, this.wantAt.y + Math.sin(elev) * dist, Math.max(this.wantAt.z + Math.cos(elev) * dist, near + 7));
    this.move(dt, 3.6, 4.6); this.setFov(31);
  }

  /** Low orbiting slow-motion angle around the finisher and rim. k = 0..1 through the replay. */
  replay(dt: number, s: Snap, idx: number, k: number, side: number, style: number) {
    const p = s.players[idx], hx = Math.sign(p.team === 0 ? 1 : -1) * COURT.hoopX;
    // stay on the player during the run-up, share the frame with the rim once it is close
    const gap = Math.abs(hx - p.pos.x), fx = THREE.MathUtils.lerp(p.pos.x, hx, Math.min(0.45, 1.3 / Math.max(gap, 0.1))), fy = Math.max(1.3, THREE.MathUtils.lerp(p.pos.y + 1.1, 2.4, 0.4)), fz = p.pos.z * 0.6;
    const s0 = Math.sign(hx);
    const a = style === 0 ? THREE.MathUtils.lerp(0.95, 0.35, k) : style === 1 ? THREE.MathUtils.lerp(-0.15, 0.5, k) : THREE.MathUtils.lerp(1.15, 0.8, k);
    const r = (style === 1 ? 5.4 : THREE.MathUtils.lerp(6.6, 5.0, k)) + Math.min(gap, 8) * 0.18, hgt = style === 2 ? 3.9 : THREE.MathUtils.lerp(0.55, 1.2, k);
    this.wantAt.set(fx, fy, fz);
    this.wantPos.set(fx - s0 * Math.sin(a) * r, hgt, Math.max(fz + Math.cos(a) * r * side, -5.6));
    this.move(dt, 9, 12); this.setFov(38);
  }

  intro(dt: number, k: number) {
    const e = k * k * (3 - 2 * k);
    this.wantAt.set(THREE.MathUtils.lerp(-4, 0, e), THREE.MathUtils.lerp(2.6, 1.3, e), THREE.MathUtils.lerp(-3, -0.3, e));
    this.wantPos.set(THREE.MathUtils.lerp(-9.5, 0, e), THREE.MathUtils.lerp(2.2, 7.4, e), THREE.MathUtils.lerp(8.5, 15.4, e));
    this.move(dt, 7, 7); this.setFov(THREE.MathUtils.lerp(42, 31, e));
  }

  /** Slow drift over the court for menus. */
  flyby(dt: number, t: number) {
    const a = Math.sin(t * 0.09) * 0.62;
    this.wantAt.set(Math.sin(t * 0.07) * 1.5, 2.1, -2);
    this.wantPos.set(Math.sin(a) * 15.5, 4.4 + Math.sin(t * 0.11) * 1.2, Math.cos(a) * 13.5);
    this.move(dt, 2.2, 2.2); this.setFov(40);
  }

  /** Straight-on portrait stage. Returns the half width visible at the characters' depth. */
  showcase(dt: number, tall: number): number {
    const d = 6.3, fov = 24;
    this.wantAt.set(0, tall * 0.54, 1.5); this.wantPos.set(0, tall * 0.6 + 0.12, 1.5 + d); this.move(dt, 8, 8); this.setFov(fov);
    return Math.tan(THREE.MathUtils.degToRad(fov) / 2) * d * this.cam.aspect;
  }

  private vicT = Infinity; private vicA = 0;
  /** The winner's moment. `others` = everybody on court: the camera starts from the side where nobody stands in between. */
  victory(dt: number, x: number, z: number, t: number, tall: number, others: readonly { pos: { x: number; z: number } }[]) {
    if (t < this.vicT) this.vicA = this.clearSide(x, z, others); this.vicT = t;
    const a = this.vicA + Math.sin(t * 0.35) * 0.4;
    this.wantAt.set(x, tall * 0.6, z); this.wantPos.set(x + Math.sin(a) * VIC, 1.0 + tall * 0.35, z + Math.cos(a) * VIC);
    this.move(dt, 3, 4); this.setFov(36);
  }
  /** Angle from which the winner is best seen: a person close to the camera hides the most, a post at the baseline counts too. */
  private clearSide(x: number, z: number, others: readonly { pos: { x: number; z: number } }[]): number {
    let best = 0, low = Infinity;
    for (let i = 0; i <= 12; i++) {
      const c = ((i & 1 ? 1 : -1) * ((i + 1) >> 1)) * 0.13; let cost = Math.abs(c) * 0.25;
      for (const o of [0.1, 0.35]) {   // where the slow swing takes it while the winner poses
        const sx = Math.sin(c + o), sz = Math.cos(c + o); if (Math.abs(x + sx * VIC) > 11) cost += 1;
        for (const q of others) { const dx = q.pos.x - x, dz = q.pos.z - z, along = dx * sx + dz * sz, off = Math.abs(dx * sz - dz * sx); if (along > 0.5 && along < VIC + 0.6) cost += Math.max(0, 1.25 - off) * (0.5 + along / VIC); }
      }
      if (cost < low - 1e-6) { low = cost; best = c; }
    }
    return best;
  }

  private setFov(f: number) { if (Math.abs(this.cam.fov - f) > 0.01) { this.cam.fov = this.cut ? f : damp(this.cam.fov, f, 6, 1 / 60); this.cam.updateProjectionMatrix(); } }
  private move(dt: number, kp: number, ka: number) {
    if (this.cut) { this.pos.copy(this.wantPos); this.at.copy(this.wantAt); this.cut = false; this.cam.fov = 0; }
    for (const a of ['x', 'y', 'z'] as const) { this.pos[a] = damp(this.pos[a], this.wantPos[a], kp, dt); this.at[a] = damp(this.at[a], this.wantAt[a], ka, dt); }
    this.push = damp(this.push, 0, 2.5, dt); this.trauma = Math.max(0, this.trauma - dt * 1.9); this.t += dt;
    const s = this.shakeOn ? this.trauma * this.trauma : 0, t = this.t * 34;
    this.cam.position.set(this.pos.x + Math.sin(t * 1.1) * s * 0.16, this.pos.y + Math.sin(t * 1.37 + 2) * s * 0.18, this.pos.z);
    this.cam.lookAt(this.at.x, this.at.y, this.at.z);
    this.cam.rotateZ(Math.sin(t * 0.9 + 1) * s * 0.012);
    if (this.cam.fov === 0) this.cam.fov = 31;
  }
}
