// The animator: locomotion base + performance clip -> inertialised pose -> feet -> hips/torso -> hands on the ball -> head, face.
import type { AnimContext, Animator, CharacterModel } from '../core/api';
import type { CharDef } from '../data/roster';
import { MOVES, type ActionId, type MoveDef } from '../data/moves';
import { COURT, type PlayerState } from '../core/types';
import { actionPath, type PathOut } from '../sim/ballPaths';
import { geoOf, type Geo } from '../sim/geo';
import { CH, MIRROR, N, SIDE, sample, type Clip } from './channels';
import { bakeAnchors, type Anchor } from './anchors';
import { clipFor, type Pick } from './clips';
import { Feet } from './feet';
import { B, Skel } from './skel';
import { STYLES, type Style, HEADS } from './styles';
import { POSE_CLIPS } from './clipsPose';
import { EMOTE } from './clipsEmote';
import type { PoseId } from '../data/poses';
import { clamp, damp, frac, len2, len3, len4, lerp, qBasis, qCopy, qId, qMul, qNlerp, qRotX, qRotY, qRotZ, qVec, RAD, sat, smooth, spring, vNorm, wobble, wrapPi } from './math';

const TAU = Math.PI * 2, D = (deg: number) => deg * RAD;
const V = (n: number) => new Float64Array(n);
const enum Src { Fk, Ball, Hover, Ready, Rim }
const BALL_ACTIONS = new Set<ActionId>(['crossover', 'betweenLegs', 'behindBack', 'spin', 'hesi', 'aroundWorld', 'offTheHead', 'fingerSpin', 'shakeAndBake', 'pass', 'passOop', 'rebound', 'pickup', 'jumper', 'layup']);
/** Tricks that keep the ball in one hand: `hand` mirrors the clip, `dir` is only the side the player dashes to. */
const SAME_HAND = new Set<ActionId>(['hesi', 'fingerSpin', 'shakeAndBake', 'aroundWorld', 'offTheHead']);
/** Clip time of the wrist snap in every jump shot clip. */
const SNAP = 0.47;
const LOCO = new Set<ActionId>(['move', 'defend', 'holdBall']);
/** Actions a personality pose may cover. Anything else needs the body and ends the pose. */
const POSABLE = new Set<ActionId>(['move', 'land', 'celebrate', 'taunt', 'victory']);
/** Centre channels a pose keeps while its owner walks: head and face. And the channels the bench decides for someone sitting. */
const POSE_HEAD = new Uint8Array(N), SEAT = new Uint8Array(N);
for (const c of ['np', 'nr', 'nw', 'lk', 'sm', 'mo', 'br', 'bl', 'gx', 'gy'] as const) POSE_HEAD[CH[c]] = 1;
for (const c of ['hx', 'hy', 'hz', 'hp', 'hr', 'hw', 'spin', 'fxL', 'fzL', 'fyL', 'fwL', 'fpL', 'ksL', 'fxR', 'fzR', 'fyR', 'fwR', 'fpR', 'ksR'] as const) SEAT[CH[c]] = 1;

export class Anim implements Animator {
  readonly skel: Skel; readonly feet: Feet; readonly style: Style; readonly geo: Geo;
  /** Final pose channels of this frame. */
  C = V(N);
  private raw = V(N); private off = V(N); private offV = V(N); private last = V(N); private blendH = 0.05; private settling = 0;
  private action: ActionId | null = null; private variant = 0; private at = 0; private pick: Pick = { clip: null, mirror: false, t: 0 };
  private shotT = 0; private relT = -1; private time = 0; private seed: number; private started = false; private solo: PlayerState; private soloCtx: AnimContext;
  // kinematics
  private px = 0; private py = 0; private pz = 0; private pyaw = 0; private vf = V(2); private vfv = V(2); private vs = V(2); private vsv = V(2); private vy = 0; private airborne = false; private ttg = 9; private yawRate = 0;
  // springs: 0 ball stance, 1 defence, 2 hold, 3 lean fwd, 4 lean side, 5 head yaw, 6 head pitch, 7 landing squash, 8 hype, 9 reach pitch, 10 reach roll, 11 face hips, 12 yaw lag, 13 reach down, 14 shuffle, 15 braking
  private s = V(16); private sv = V(16);
  // hands
  private src = [Src.Fk, Src.Fk]; private hp = V(6); private hq = V(8); private hoff = V(6); private hoq = V(8); private hh = V(2); private kw = V(2); private pole = V(6); private armDir = V(6); private swivel = V(2); private wrapFar = V(2); private fdir = V(6); private drop = 0; private touch = V(2);
  private relY = V(2); private catchT = V(2); private catchP = V(6); private wrist = V(4); private wristV = V(4); private foreLag = V(6); private rimP = V(3); private rimOn = 0;
  // head as an obstacle: its place relative to the chest (last frame), push on each hand, neck dodge (pitch, roll), ball's last place
  private hdRelP = V(3); private hdRelQ = V(4); private hdP = V(3); private hdQ = V(4); private shove = V(4); private hpush = V(6); private dodge = V(2); private blWas = V(3); private blVel = V(3); private lean = V(2);
  private blinkT = 1; private blink = 0; private face = V(8); private po: PathOut = { x: 0, y: 0, z: 0, hands: 'none' };
  private t = V(60); private q = V(24); private bl = V(3);
  /** Airborne: the body hangs down from the ball or the rim so the shooting, dunking or hanging arm can reach the clip's elbow angle. */
  private ext = V(3); private extNow = V(4);
  /** Read by tests and the dev page. */
  dbg = { ballErr: V(2), contact: new Uint8Array(2), reachable: new Uint8Array(2), ms: 0 };

  constructor(readonly model: CharacterModel, readonly def: CharDef) {
    this.skel = new Skel(model.rig); this.style = STYLES[def.id]; this.geo = geoOf(def.id); this.anchors = bakeAnchors(def.body, this.skel, this.geo); this.seed = def.number * 1.37 + def.body.height * 7;
    const hd = this.hd = HEADS[def.id], bd = def.body; this.wide = Math.asin(clamp(((hd[0] + hd[1]) * bd.headH * 1.05 + bd.handLen * 0.45 + 0.01 - this.geo.sx) / bd.armLen, 0, 0.5)) * 1.2;
    const hw = (def.body.hipW / 2) * this.style.width; this.baseW = Math.max(hw, 0.1 * this.skel.leg);
    this.ballZ = model.rig.joints.toeL[2]; this.feet = new Feet(this.skel.leg, this.ballZ, { cadence: this.style.cadence, lift: this.style.lift, strike: this.style.strike, width: this.baseW, toeOut: this.style.toeOut, stride: this.style.stride });
    qId(this.hoq, 0); qId(this.hoq, 4); qId(this.hq, 0); qId(this.hq, 4);
    this.solo = { idx: 0, char: def.id, team: 0, slot: 0, human: null, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, action: 'showcase', t: 0, dur: Infinity, variant: 0, dir: 1, hand: 'R', dribble: 0, ballHands: 'none', turboOn: false, turbo: 1, charge: 0, look: { x: 0, y: 1, z: 9 }, mood: 'calm' };
    this.soloCtx = { ball: { pos: { x: 0, y: -50, z: 0 }, vel: { x: 0, y: 0, z: 0 }, spin: { x: 0, y: 0, z: 0 }, holder: -1, mode: 'dead', fire: false }, ballR: COURT.ballR, players: [this.solo], time: 0 };
  }
  private baseW: number; private ballZ: number; private hd: readonly [number, number, number];
  /** Extra spread of a raised arm, so a straight one passes beside the head: 0 for most adults, about 15 degrees for the smallest. */
  private wide: number;

  play(action: ActionId, variant = 0): void {
    const p = this.solo, m = MOVES[action]; p.action = action; p.variant = variant; p.t = 0; p.dur = m.dur; this.action = null;
    p.mood = action === 'dejected' || action === 'defeat' ? 'sad' : action === 'celebrate' || action === 'victory' ? 'hype' : 'calm';
  }
  updateSolo(dt: number): void {
    const p = this.solo, o = this.model.object; p.t += dt; if (p.t > p.dur + 0.05) { this.play('showcase'); }
    p.pos.x = o.position.x; p.pos.y = o.position.y; p.pos.z = o.position.z; p.yaw = o.rotation.y; this.ground = p.pos.y;
    p.look.x = p.pos.x + Math.sin(p.yaw) * 4 + Math.sin(this.time * 0.31 + this.seed) * 0.5; p.look.z = p.pos.z + Math.cos(p.yaw) * 4; p.look.y = p.pos.y + this.skel.rig.metrics.eyeY * 1.02;
    this.update(dt, p, this.soloCtx);
  }
  // ---------- personality poses ----------
  private pzClip: Clip | null = null; private pzRate = 1; private pzCut = false; poseT = -1; private showK = 0; private b0 = V(N);
  pose(id: PoseId | null, rate = 1): void { const c = id ? POSE_CLIPS[id] : null; if (!c && !this.pzClip) return; this.pzClip = c; this.pzRate = rate; this.poseT = c ? 0 : -1; this.pzCut = true; }
  palm(i: 0 | 1, o: Float64Array): void { const K = this.skel, H = i ? B.handR : B.handL; for (let k = 0; k < 4; k++) o[3 + k] = K.gq[H * 4 + k]; qVec(o, 0, o, 3, (i ? -1 : 1) * K.palm, -K.palmT, 0); for (let k = 0; k < 3; k++) o[k] += K.gp[H * 3 + k]; }
  /** Samples the pose over the locomotion pose: walking legs keep walking, sitters stay on the bench. `v` = ground speed. */
  private lay(c: Clip, raw: Float64Array, v: number, seated: boolean): number {
    const b = this.b0; if (seated) sample(EMOTE.seated, this.time, false, raw); b.set(raw); sample(c, this.poseT, false, raw);
    if (seated) { for (let i = 0; i < N; i++) if (SEAT[i]) raw[i] = b[i]; raw[CH.sp] = raw[CH.sp] * 0.6 + b[CH.sp] * 0.6; return 0; }
    const w = smooth(0.25, 1.1, v); if (w > 0) for (let i = 0; i < N; i++) if ((i < CH.afL && !POSE_HEAD[i]) || (SEAT[i] && i >= CH.afL)) raw[i] += (b[i] - raw[i]) * w; return w;
  }
  /** Height the solo character stands on (bleachers, menu stage). */
  private ground = 0;

  update(dt: number, p: PlayerState, ctx: AnimContext): void {
    if (dt > 0.1) dt = 0.1; const o = this.model.object;
    if (p !== this.solo) { this.ground = 0; o.position.set(p.pos.x, p.pos.y, p.pos.z); o.rotation.y = p.yaw; }
    if (dt <= 0) return;
    this.time += dt; const T = this.time + this.seed, S = this.style, K = this.skel;
    const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), py = p.pos.y - this.ground;

    // ---------- kinematics, measured from the positions we are really given ----------
    let dx = p.pos.x - this.px, dz = p.pos.z - this.pz, dyaw = wrapPi(p.yaw - this.pyaw); const first = !this.started, jumpCut = first || len2(dx, dz) > 0.9 || Math.abs(py - this.py) > 1.2;
    if (jumpCut) { dx = dz = 0; dyaw = 0; }
    for (let i = 0; i < 2; i++) { const g = (i ? dz : dx) / dt; spring(this.vf, this.vfv, i, g, 0.022, dt); spring(this.vs, this.vsv, i, this.vf[i], 0.09, dt); }
    const vyNow = jumpCut ? 0 : (py - this.py) / dt; this.yawRate += (dyaw / dt - this.yawRate) * damp(0.03, dt);
    const air = py > 0.012; if (this.airborne && !air) { const hit = Math.min(6, (-this.vy / K.leg) * 0.9); if (hit > 0.3) this.sv[7] += hit; }
    this.airborne = air; if (air) this.vy += (vyNow - this.vy) * damp(0.012, dt); else this.vy = 0;
    this.ttg = air && this.vy < -0.2 ? py / -this.vy : 9; this.px = p.pos.x; this.py = py; this.pz = p.pos.z; this.pyaw = p.yaw;
    const vx = this.vf[0], vz = this.vf[1], v = len2(vx, vz), vF = vx * sy + vz * cy, vL = vx * cy - vz * sy;

    // ---------- action, clip and blending ----------
    const changed = p.action !== this.action || p.t < this.at - 0.03; this.at = p.t;
    const pk = this.pick; if (changed) { this.catchT[0] = this.catchT[1] = -1; pk.prev = this.action; this.action = p.action; } let swapped = !changed && (p.variant !== this.variant || p.hand !== this.handNow); this.variant = p.variant;
    clipFor(pk, p, this.def, this.geo); let pz = this.pzClip; let cut = this.pzCut; this.pzCut = false;
    if (pz) { this.poseT += dt * this.pzRate; if (this.poseT >= pz.dur || (p !== this.solo && (!POSABLE.has(p.action) || p.ballHands !== 'none' || ctx.ball.holder === p.idx))) { this.pzClip = pz = null; this.poseT = -1; cut = true; } else { pk.clip = pz; pk.mirror = false; pk.t = this.poseT; } }
    const clip = pk.clip; if (cut) swapped = true;
    if (p.action === 'jumper') { // the player decides when to let go: wait at the set point, snap the wrist as the ball leaves
      if (changed) { this.shotT = p.t; this.relT = -1; } const held = ctx.ball.holder === p.idx || p.t < 0.12; if (!held && this.relT < 0) this.relT = p.t;
      if (this.relT < 0) this.shotT = Math.min(p.t, 0.435 + 0.1 * Math.max(0, p.t - 0.435)); else this.shotT += (SNAP + p.t - this.relT - this.shotT) * damp(0.014, dt); pk.t = this.shotT;
    }
    const holding = ctx.ball.holder === p.idx && p !== this.solo, dribbling = holding && ctx.ball.mode === 'dribble', kind = MOVES[p.action].kind;
    const s = this.s, sv = this.sv;
    spring(s, sv, 0, (dribbling || kind === 'trick') && p.action !== 'defend' ? 1 : 0, 0.07, dt); spring(s, sv, 1, p.action === 'defend' || p.action === 'steal' ? 1 : 0, 0.06, dt); spring(s, sv, 2, p.action === 'holdBall' ? 1 : 0, 0.06, dt);
    spring(s, sv, 8, p.mood === 'hype' ? 1 : p.mood === 'sad' ? -1 : 0, 0.25, dt);
    const aF = (vx - this.vs[0]) * sy + (vz - this.vs[1]) * cy, aL = (vx - this.vs[0]) * cy - (vz - this.vs[1]) * sy;
    spring(s, sv, 3, air ? 0 : clamp(aF, -3.5, 3.5), 0.05, dt); spring(s, sv, 4, air ? 0 : clamp(aL, -3.5, 3.5), 0.05, dt);
    spring(s, sv, 15, air ? 0 : clamp((len2(this.vs[0], this.vs[1]) - v) / Math.sqrt(9.81 * K.leg) * 1.5, 0, 1.2), 0.04, dt);
    // hips turn towards the travel direction when moving sideways, unless defending
    const ang = v > 0.4 ? Math.atan2(vL, vF) : 0, away = Math.abs(ang) > 1.75 ? wrapPi(ang + Math.PI) : ang;
    const quick = smooth(1.15, 1.55, v / Math.sqrt(9.81 * K.leg)); spring(s, sv, 11, (1 - s[1] * (1 - quick)) * this.feet.gait * clamp(away, -1, 1) * 0.55, 0.06, dt); spring(s, sv, 12, clamp(this.yawRate, -9, 9), 0.05, dt); spring(s, sv, 14, s[1] * (1 - quick) * smooth(0.2, 0.7, Math.abs(Math.sin(ang))), 0.05, dt);

    const raw = this.raw, C = this.C, F = this.feet;
    this.base(raw, T, p); let walk = 0; if (pz) walk = this.lay(pz, raw, v, p === this.solo && p.variant >= 10); else if (clip) sample(clip, pk.t, pk.mirror, raw);
    if (SAME_HAND.has(p.action) && !(p.action === 'hesi' && p.variant === 1)) { const u = p.t / p.dur, w = p.dir * smooth(0.5, 0.78, u) * (1 - 0.6 * smooth(0.85, 1, u)) * (p.dir === (p.hand === 'R' ? -1 : 1) ? 0.35 : 1); raw[CH.hx] += 0.05 * w; raw[CH.hr] += D(4) * w; raw[CH.sr] += D(8) * w; raw[CH.sw] += D(7) * w; }
    this.osc(raw, clip, pk.mirror, walk);
    if (this.wide > 0 && !pz) for (let i = CH.afL; i <= CH.afR; i += SIDE) raw[i + 1] += this.wide * smooth(-0.35, 0.5, -Math.cos(raw[i]) * Math.cos(raw[i + 1]));
    if (first) { this.off.fill(0); this.offV.fill(0); }
    else if (changed || swapped) {
      this.blendH = (clip ? clip.h : LOCO.has(p.action) ? 0.075 : 0.055) * S.blendH; const w = 1.38629436 / this.blendH;
      for (let i = 0; i < N; i++) { let d = this.last[i] - raw[i]; if (Math.abs(d) > 4.7 && (i === CH.afL || i === CH.afR || i === CH.spin)) d -= Math.round(d / TAU) * TAU; this.off[i] = d; this.offV[i] = clamp(this.offV[i], -Math.abs(d) * w, Math.abs(d) * w); }
    } 
    if (changed || swapped) this.settling = this.blendH * 14;
    if (this.settling > 0) { // critically damped decay of the offset, one exponential for all channels
      const h = changed || swapped ? 1e-4 : dt, y = 1.38629436 / this.blendH, e = Math.exp(-y * h), off = this.off, vel = this.offV, last = this.last; this.settling -= h;
      for (let i = 0; i < N; i++) { const j = vel[i] + off[i] * y; off[i] = e * (off[i] + j * h); vel[i] = e * (vel[i] - j * y * h); last[i] = C[i] = raw[i] + off[i]; }
      if (this.settling <= 0) { off.fill(0); vel.fill(0); }
    } else { C.set(raw); this.last.set(raw); }

    // ---------- feet ----------
    for (let i = 0; i < 2; i++) { const o2 = i * SIDE, sg = i ? -1 : 1; F.tx[i] = sg * C[CH.fxL + o2] * K.leg; F.tz[i] = C[CH.fzL + o2] * K.leg + this.ballZ; F.ty[i] = C[CH.fyL + o2] * K.leg; F.tyaw[i] = sg * C[CH.fwL + o2]; F.tpitch[i] = C[CH.fpL + o2]; }
    if (jumpCut) F.reset(p.pos.x, p.pos.z, p.yaw);
    const plant = !!clip && clip.plant;
    // stop-and-pop: both feet hit the floor ahead of the body
    if (changed && p.action === 'jumper' && v > 1.2 && !air) F.jumpStop(p.pos.x, p.pos.z);
    F.update(dt, p.pos.x, py, p.pos.z, p.yaw, vx, vz, len2(dx, dz), air, this.ttg, s[11], !plant || (v > (pz ? 0.25 : 1.6) * Math.sqrt(K.leg) && p.action !== 'jumper'), s[14], lerp(this.baseW, 0.3 * K.leg, Math.max(s[1] * (1 - quick * 0.6), s[0] * 0.25)) * lerp(1, 0.72, F.sprint * (1 - s[1])));
    if (first) this.primeHands();

    // ---------- body ----------
    K.frame(dt, jumpCut); wobble(s, sv, 7, 0, 2.5, 0.62, dt); this.body(p, dt);
    this.arms(p, ctx, dt, first, dribbling, holding); this.head(p, dt, first);
    K.locals(); if (jumpCut) K.forget(); K.limit(dt, 46, 55); K.write(); this.faceUpdate(dt);
    this.model.update(dt); this.started = true;
  }

  // ==================== base pose ====================
  /** Stance and arms for standing, running, dribbling, defending. Blended by springs, so it never needs a cut. */
  private base(o: Float64Array, T: number, p: PlayerState): void {
    const S = this.style, F = this.feet, s = this.s, r = F.run, sp = F.sprint, g = F.gait, hb = clamp(s[0], 0, 1), df = clamp(s[1], 0, 1), ho = clamp(s[2], 0, 1), idle = 1 - g, sad = sat(-s[8]), hype = sat(s[8]);
    o.fill(0); o[CH.lk] = 1; const calm = (1 - hb) * (1 - df) * (1 - ho);
    const beat = T * TAU * 0.78, sway = Math.sin(T * 1.15), br = Math.sin(T * 1.9), gr = S.groove * idle * calm * (0.6 + 0.6 * hype) * (1 - sad);
    // posture
    const w = this.baseW / this.skel.leg;
    o[CH.hy] = -(0.012 + 0.035 * g * r + 0.02 * sp * g) - S.crouch * (hb * lerp(0.15, 0.075, g * r) + df * lerp(0.23, 0.2, g) + ho * 0.14) - gr * 0.016 * (0.5 - 0.5 * Math.cos(beat)) - 0.012 * sad;
    o[CH.hp] = D(1) + S.lean * (g * (D(4) * r + D(5) * sp)) + S.crouch * (hb * D(9) + df * D(13) + ho * D(9));
    o[CH.sp] = -S.chestUp * (1 - sad) + D(2) + S.lean * (g * (D(5) * r + D(7) * sp)) + S.crouch * (hb * D(11) + df * D(15) + ho * D(12)) + sad * D(14) + idle * D(1.1) * br;
    // weight rests on one leg and drifts to the other
    const shift = idle * calm * (0.55 * Math.sin(T * 0.62) + 0.35 * sway) * S.sway; o[CH.hx] = 0.03 * shift + idle * (hb + ho + df) * 0.012 * Math.sin(T * 2.1); o[CH.hr] = D(-3.2) * shift; o[CH.sr] = D(4.4) * shift + gr * D(2) * Math.sin(beat * 0.5); o[CH.sw] = D(3) * idle * calm * Math.sin(T * 0.5 + 1); o[CH.hw] = D(4) * S.sway * idle * calm * Math.sin(T * 0.62 - 0.4);
    // lean into acceleration, brace against braking
    o[CH.hp] += D(3.4) * s[3] * S.lean; o[CH.sp] += D(1.8) * s[3]; const tip = s[4] * (MOVES[p.action].kind === 'trick' && s[4] * (p.hand === 'R' ? -1 : 1) > 0 ? 0.35 : 1); /* not over the ball */ o[CH.hr] += D(3.6) * tip; o[CH.sr] += D(2.2) * tip; o[CH.hz] = 0.012 * s[3] - 0.05 * df - 0.03 * hb * idle; o[CH.hx] += 0.012 * s[4];
    // a hard stop sinks into the legs, hips behind the feet, chest up
    o[CH.hy] -= 0.13 * s[15]; o[CH.hz] -= 0.06 * s[15]; o[CH.hp] += D(4) * s[15]; o[CH.np] -= D(5) * s[15];
    // turning: the head leads, shoulders follow, hips last
    o[CH.sw] += 0.028 * s[12]; o[CH.hw] += s[11]; o[CH.sw] -= s[11] * 0.85; o[CH.hr] += D(1.1) * s[12] * g * r;
    // the off shoulder shields the ball
    const hs = p.hand === 'R' ? -1 : 1; o[CH.hw] += hs * hb * D(lerp(13, 5, g)); o[CH.sw] += hs * hb * D(lerp(10, 7, g)); o[CH.sr] += hs * hb * D(lerp(4, 2, g));
    o[CH.nr] = gr * D(3) * Math.sin(beat * 0.5 + 0.5) * S.head; o[CH.np] = gr * D(4) * Math.sin(beat) * S.head - hb * D(3) + sad * D(20);
    // feet at rest
    const jab = S.jab * calm + 0.13 * hb + 0.05 * df + 0.13 * ho, wide = lerp(w, w * 1.02 + 0.02, calm) + S.crouch * (hb * 0.13 + ho * 0.1 + df * 0.21);
    for (let i = 0; i < 2; i++) {
      const k = i * SIDE, lead = i === (p.hand === 'R' ? 0 : 1) ? 1 : -1;
      o[CH.fxL + k] = wide; o[CH.fzL + k] = lead * jab * 0.5 + 0.02; o[CH.fwL + k] = S.toeOut + D(5) * (hb + ho + df) + (lead < 0 ? D(9) * (hb + ho) : 0); o[CH.ksL + k] = D(4) + D(8) * (hb + ho + 1.3 * df) + S.waddle * D(8);
      // arms: loose at rest, pumping with the stride (osc adds the swing)
      const mine = (i ? 'R' : 'L') === p.hand, free = hb * (mine ? 0 : 1), run = g * r;
      let af = D(3) + D(2) * br * idle + run * D(-4) + S.elbow * 0.3, ab = S.armOut + D(4) + idle * D(3) * gr, el = D(17) + S.elbow + g * lerp(D(6), D(66), r) + sp * g * D(10), pr = D(26) - run * D(16), at = D(6) + run * D(10), fg = D(28) + run * D(16), wf = D(6), wd = 0, cu = D(1.5) * br * idle + gr * D(2.5) * Math.sin(beat + i * 0.6);
      // toddler guard
      const gd = S.guard * (0.3 + 0.7 * g) * (1 - ho); ab += gd * D(48); el += gd * D(52) * (1 - 0.5 * run); af += gd * D(16); at -= gd * D(30); fg -= gd * D(16); cu += gd * D(7);
      // free arm: bar in front of the body, palm open
      af = lerp(af, D(38) + D(5) * sway * idle, free * lerp(1, 0.6, run)); ab = lerp(ab, D(34) + S.armOut * 0.5, free * lerp(1, 0.8, run)); el = lerp(el, D(74), free); pr = lerp(pr, D(42), free); at = lerp(at, D(12), free); fg = lerp(fg, D(14), free); wf = lerp(wf, D(-14), free * 0.8);
      // resting pose of the ball arm between touches
      if (mine) { af = lerp(af, D(18), hb); ab = lerp(ab, D(16) + S.armOut * 0.4, hb); el = lerp(el, D(62), hb); pr = lerp(pr, D(80), hb); fg = lerp(fg, D(16), hb); }
      // defence: arms wide, one hand high, one low, both alive
      if (df > 0) {
        const hi = i === (s[4] > 0 ? 0 : 1) ? 0.5 : 0.35, a = Math.sin(T * 5.3 + i * 2.1) * 0.5 + Math.sin(T * 8.1 + i) * 0.3;
        af = lerp(af, D(30 + 62 * hi + 9 * a), df); ab = lerp(ab, D(37 + 7 * Math.sin(T * 3.7 + i * 1.7)), df); el = lerp(el, D(72 + 12 * a), df); pr = lerp(pr, D(40), df); at = lerp(at, D(-24), df); wf = lerp(wf, D(-26 + 10 * a), df); fg = lerp(fg, D(6), df); cu = lerp(cu, D(4), df);
      }
      if (ho > 0) { af = lerp(af, D(22), ho); ab = lerp(ab, D(26), ho); el = lerp(el, D(92), ho); pr = lerp(pr, D(20), ho); fg = lerp(fg, D(16), ho); }
      af += sad * D(-2); el -= sad * D(8) * calm; cu -= sad * D(6);
      o[CH.afL + k] = af; o[CH.abL + k] = ab; o[CH.atL + k] = at; o[CH.elL + k] = el; o[CH.prL + k] = pr; o[CH.wfL + k] = wf; o[CH.wdL + k] = wd; o[CH.fgL + k] = fg; o[CH.cuL + k] = cu;
      // legs in the air when no clip says otherwise
      o[CH.tfL + k] = D(lead > 0 ? 34 : 6); o[CH.knL + k] = D(lead > 0 ? 58 : 38); o[CH.tsL + k] = D(5); o[CH.ttL + k] = S.toeOut; o[CH.anL + k] = D(28);
      const both = ho > 0.5 || p.ballHands === 'both'; o[CH.bxL + k] = both ? 0.95 : 0.34; o[CH.byL + k] = both ? 0.05 : 0.62; o[CH.bzL + k] = both ? -0.35 : -0.2;
    }
    // face
    o[CH.sm] = 0.18 + 0.5 * hype - 0.7 * sad + 0.1 * calm; o[CH.br] = 0.05 - 0.25 * (hb + df) + 0.25 * hype + 0.35 * sad; o[CH.mo] = 0.18 * sp * g + 0.1 * hype;
  }

  /** Stride oscillations on top of the pose. Arms swing unless a clip owns them. */
  private osc(o: Float64Array, clip: Clip | null, mir: boolean, walk: number): void {
    const F = this.feet, S = this.style, g = F.gait; if (g < 0.002) return;
    const r = F.run, sp = F.sprint, hb = clamp(this.s[0], 0, 1), df = clamp(this.s[1], 0, 1), ph = F.phase, mid = F.duty / 2, a = TAU * ph, m = TAU * (ph - mid), wad = S.waddle, body = clip && !clip.add && clip.owns[CH.sp] ? lerp(0.45, 1, walk) : 1, k = g * body, slow = 1 - r;
    // running: lowest in mid-stance, highest in flight. Walking: vaults over the standing leg
    o[CH.hy] += k * S.bounce * Math.cos(2 * m) * lerp(0.013, -0.036 - 0.004 * sp, r) * (1 - 0.45 * df);
    o[CH.hx] += k * Math.cos(m) * S.sway * lerp(0.036, 0.012, r) * (1 - 0.6 * df) + k * wad * 0.05 * Math.cos(m);
    o[CH.hr] += k * (-Math.cos(m - 0.25) * D(lerp(4.4, 3, r)) * S.sway + wad * D(7) * Math.cos(m)); o[CH.sr] += k * (Math.cos(m - 0.4) * D(lerp(4.4, 3.4, r)) * S.sway - wad * D(2) * Math.cos(m));
    const tw = S.twist * (1 - 0.55 * hb) * (1 - 0.7 * df); o[CH.hw] -= k * tw * Math.cos(a - 0.1) * D(lerp(6, 9 + 3 * sp, r)); o[CH.sw] += k * tw * Math.cos(a - 0.35) * D(lerp(11, 19 + 6 * sp, r));
    o[CH.sp] += k * Math.cos(2 * m - 0.9) * D(1.4 + r) * S.bounce; o[CH.np] += k * Math.cos(2 * m - 1.7) * D(1.6) * S.head; o[CH.nr] -= k * wad * D(6) * Math.cos(m - 0.4);
    for (let i = 0; i < 2; i++) {
      const c = i * SIDE, sg = i ? -1 : 1, mine = (i ? 'R' : 'L') === this.handNow; if (clip && clip.owns[mir ? MIRROR[CH.afL + c] : CH.afL + c]) continue;
      const amp = g * S.arms * (1 - df) * (mine ? 1 - hb : 1 - 0.62 * hb) * (1 - 0.5 * S.guard) * (1 - clamp(this.s[2], 0, 1)), w = -sg * Math.cos(a - 0.12), wl = -sg * Math.cos(a - 0.55);
      o[CH.afL + c] += amp * w * D(lerp(21, 40 + 9 * sp, r)); o[CH.elL + c] += amp * (wl * D(lerp(8, 17, r)) + slow * D(4)); o[CH.abL + c] -= amp * w * D(5); o[CH.atL + c] += amp * Math.max(0, w) * D(14);
      o[CH.wfL + c] += amp * D(9) * -sg * Math.cos(a - 1.1) * S.loose; o[CH.cuL + c] += amp * D(3) * w;
      if (S.guard) { const f = S.guard * g; o[CH.abL + c] += f * D(11) * Math.cos(2 * m + i); o[CH.elL + c] += f * D(10) * Math.sin(2 * m + i * 2); o[CH.afL + c] += f * D(8) * w; }
    }
  }
  private handNow: 'L' | 'R' = 'R';

  // ==================== hips, spine, legs ====================
  private ank = V(6);
  private body(p: PlayerState, dt: number): void {
    const K = this.skel, C = this.C, F = this.feet, s = this.s, L = K.leg, t = this.t, q = this.q, H = B.hips; this.handNow = p.hand;
    const squash = clamp(s[7], -0.05, 0.34) * (1 - F.air), base = K.off[H * 3 + 1];
    // reach assist from the last frame's arms: 9 pitch, 10 roll, 13 down
    let y = base + (C[CH.hy] - squash) * L - s[13], x = C[CH.hx] * L, z = C[CH.hz] * L - squash * 0.12 * L; x += this.ext[0]; y += this.ext[1]; z += this.ext[2];
    const pitch = C[CH.hp] + squash * 0.7 + s[9] * 0.35, roll = C[CH.hr] + s[10] * 0.3, yaw = C[CH.hw] + C[CH.spin];
    qId(K.gq, 0); K.gp[0] = K.gp[1] = K.gp[2] = 0;
    const gp = K.gp, HY = H * 3 + 1; gp[H * 3] = x; gp[HY] = y; gp[H * 3 + 2] = z; qId(K.gq, H * 4); qRotY(K.gq, H * 4, yaw); qRotX(K.gq, H * 4, pitch); qRotZ(K.gq, H * 4, -roll); const g = 1 - F.air, R = 0.996 * L; let drop = 0;
    // feet: lift the heel when the leg runs out, then lower the hips
    if (g > 0) for (let i = 0; i < 2; i++) {
      const T = i ? B.thighR : B.thighL; K.place(T); const hx = K.gp[T * 3], hy = K.gp[T * 3 + 1], hz = K.gp[T * 3 + 2]; let pit = F.pitch[i];
      const W = this.ank, a = i * 3; K.ankleAt(F.x[i], F.y[i], F.z[i], F.yaw[i], pit, W, a); const d = len3(W[a] - hx, W[a + 1] - hy, W[a + 2] - hz);
      // only a foot behind the hip gains reach by lifting its heel
      const trail = smooth(0.04, 0.22, (Math.sin(F.yaw[i]) * (hx - F.x[i]) + Math.cos(F.yaw[i]) * (hz - F.z[i]) + this.ballZ) / L);
      if (d > R * 0.99 && pit > -0.05 && trail > 0) {
        let lo = Math.max(0, pit), hi = Math.max(lo, 1.15 * trail); for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; K.ankleAt(F.x[i], F.y[i], F.z[i], F.yaw[i], m, t, 0); if (len3(t[0] - hx, t[1] - hy, t[2] - hz) > R * 0.99) lo = m; else hi = m; }
        K.ankleAt(F.x[i], F.y[i], F.z[i], F.yaw[i], hi, t, 0); if (len3(t[0] - hx, t[1] - hy, t[2] - hz) < d) { pit = hi; W[a] = t[0]; W[a + 1] = t[1]; W[a + 2] = t[2]; }
      }
      F.pitch[i] = pit;
      const ex = W[a] - hx, ez = W[a + 2] - hz, h2 = R * R - ex * ex - ez * ez, need = hy - (W[a + 1] + Math.sqrt(Math.max(h2, 0.04 * L * L)));
      if (need > 0) drop = Math.max(drop, need * F.reach[i] * g);
    }
    // hips sink towards a foot that is far away, but only so far: beyond that the foot has to let go
    drop = Math.min(drop, 0.18 * L); this.drop += (drop - this.drop) * damp(drop > this.drop ? 0.008 : 0.025, dt); if (this.drop > 1e-4) { y -= this.drop; gp[HY] = y; }
    // seat on the floor limit
    const minY = 0.075 * this.def.body.height * Math.sqrt(this.def.body.bulk) - (this.airborne ? 9 : 0); if (y < minY) gp[HY] = minY;

    for (let i = 0; i < 2; i++) {
      const c = i * SIDE, sg = i ? -1 : 1, T = i ? B.thighR : B.thighL; K.place(T);
      // ground leg: knee over the toes
      const po = 9; if (g > 0) for (let k = 0; k < 3; k++) t[k] = this.ank[i * 3 + k];
      const lx = t[0] - K.gp[T * 3], ly = t[1] - K.gp[T * 3 + 1], lz = t[2] - K.gp[T * 3 + 2], ky = F.yaw[i] * 0.62 + (C[CH.hw] + C[CH.spin]) * 0.38 + sg * C[CH.ksL + c];
      this.swing(0, -1, 0, lx, ly, lz, Math.sin(ky), 0, Math.cos(ky), po);
      qId(q, 0); qRotY(q, 0, F.yaw[i]); qRotX(q, 0, F.pitch[i]);
      if (F.air > 0) {
        K.legFK(i, C[CH.tfL + c], C[CH.tsL + c], C[CH.ttL + c], C[CH.knL + c], C[CH.anL + c], t, 3, 12, q, 4);
        for (let k = 0; k < 3; k++) { t[k] = g > 0 ? lerp(t[k], t[3 + k], F.air) : t[3 + k]; t[po + k] = g > 0 ? lerp(t[po + k], t[12 + k], F.air) : t[12 + k]; } vNorm(t, po, 0, 0, 1);
        if (g > 0) qNlerp(q, 0, q, 0, q, 4, F.air); else qCopy(q, 0, q, 4);
      }
      K.legIK(i, t[0], t[1], t[2], t, po, q, 0);
      // toes stay flat on the ground while the heel is up
      const FT = T + 2, toe = F.air < 0.5 ? clamp(F.pitch[i], 0, 0.9) * (F.state[i] === 0 ? 1 : 0.35) * g : 0; qCopy(K.gq, (FT + 1) * 4, K.gq, FT * 4); qRotX(K.gq, (FT + 1) * 4, -toe);
    }
    const tp = C[CH.sp] + s[9] * 0.65 + squash * 0.6, tr = C[CH.sr] + s[10] * 0.7, tw = C[CH.sw];
    K.joint(B.spine, tp * 0.45, tr * 0.5, tw * 0.45); K.joint(B.chest, tp * 0.55, tr * 0.5, tw * 0.55);
  }
  /** t[out..] = v rotated by the shortest rotation that takes a to b (b need not be unit). */
  private swing(ax: number, ay: number, az: number, bx: number, by: number, bz: number, vx: number, vy: number, vz: number, out: number): void {
    const n = 1 / Math.max(1e-9, len3(bx, by, bz)); bx *= n; by *= n; bz *= n;
    let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, w = 1 + ax * bx + ay * by + az * bz; if (w < 1e-4) { x = 1; y = 0; z = 0; w = 0; }
    const m = 1 / len4(x, y, z, w), q = this.q; q[20] = x * m; q[21] = y * m; q[22] = z * m; q[23] = w * m; qVec(this.t, out, q, 20, vx, vy, vz);
  }

  // ==================== arms and hands ====================
  private primeHands(): void { this.src[0] = this.src[1] = Src.Fk; this.hoff.fill(0); qId(this.hoq, 0); qId(this.hoq, 4); this.touch.fill(0); this.rimOn = 0; }

  /** Palm + back-of-hand normal n and finger direction f (char space) -> hand rotation at q[qi]. */
  private handBasis(i: number, nx: number, ny: number, nz: number, fx: number, fy: number, fz: number, qi: number): void {
    const t = this.t; t[36] = nx; t[37] = ny; t[38] = nz; vNorm(t, 36); const d = fx * t[36] + fy * t[37] + fz * t[38]; t[39] = fx - d * t[36]; t[40] = fy - d * t[37]; t[41] = fz - d * t[38]; vNorm(t, 39, 0, 0, 1);
    const sg = i ? -1 : 1, xx = sg * t[39], xy = sg * t[40], xz = sg * t[41], a = t[36], b = t[37], c = t[38];
    qBasis(this.q, qi, xx, xy, xz, a, b, c, xy * c - xz * b, xz * a - xx * c, xx * b - xy * a);
  }

  private arms(p: PlayerState, ctx: AnimContext, dt: number, first: boolean, dribbling: boolean, holding: boolean): void {
    const K = this.skel, C = this.C, t = this.t, q = this.q, s = this.s, R = ctx.ballR, cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), bl = this.bl;
    { const bx = ctx.ball.pos.x - p.pos.x, bz = ctx.ball.pos.z - p.pos.z; bl[0] = bx * cy - bz * sy; bl[1] = ctx.ball.pos.y - p.pos.y; bl[2] = bx * sy + bz * cy; }
    this.rim(p); this.receive(p, ctx, cy, sy);
    let exF = 0, exS = 0, exD = 0; this.duck(p, dt, first, holding); const en = this.extNow; en[0] = en[1] = en[2] = en[3] = 0;
    for (let i = 0; i < 2; i++) {
      const c = i * SIDE, sg = i ? -1 : 1, A = i ? B.armR : B.armL, CL = A - 1, H = A + 2, name = i ? 'R' : 'L', near = len3(bl[0], bl[1] - this.geo.shY, bl[2]) < this.geo.R * 1.9 + R;
      const contact = (p.ballHands === 'both' || p.ballHands === name) && near && p !== this.solo;
      // ---- shoulder girdle rises with the arm
      const el0 = Math.max(0, -Math.cos(C[CH.afL + c]) * Math.cos(C[CH.abL + c]) + 0.25), rise = C[CH.cuL + c] + el0 * D(17);
      K.place(CL); qCopy(K.gq, CL * 4, K.gq, B.chest * 4); qRotZ(K.gq, CL * 4, sg * rise); K.place(A);
      // ---- pose arm
      K.armFK(i, C[CH.afL + c], C[CH.abL + c], C[CH.atL + c], Math.max(D(2), C[CH.elL + c]), C[CH.prL + c], C[CH.wfL + c] + this.wrist[i], C[CH.wdL + c], t, 0, 3, q, 0);
      qVec(t, 6, q, 0, sg * K.palm, -K.palmT, 0); const fkReach = len3(t[0] - K.gp[A * 3], t[1] - K.gp[A * 3 + 1], t[2] - K.gp[A * 3 + 2]); let Px = t[0] + t[6], Py = t[1] + t[7], Pz = t[2] + t[8], poleW = 0;
      // ---- hand resting on a body part
      // (a clip that rests it somewhere else, or nowhere: start again from the pose and let the old place melt away)
      const IK = CH.ikL + c, an = this.anchorOf(i), moved = !first && an !== this.anWas[i] && C[IK] > 0.001; this.anWas[i] = an; if (moved) { C[IK] = this.last[IK] = this.raw[IK]; this.off[IK] = this.offV[IK] = 0; }
      const ik = sat(C[IK]); if (ik > 0.001 && an) {
        const a = an, hh = K.hh, b = a.b[i] * 4, B3 = a.b[i] * 3, e = a.p; qVec(t, 6, K.gq, b, sg * (e[0] + C[CH.oxL + c] * hh), e[1] + C[CH.oyL + c] * hh, e[2] + C[CH.ozL + c] * hh);
        const ax = K.gp[B3] + t[6], ay = K.gp[B3 + 1] + t[7], az = K.gp[B3 + 2] + t[8]; Px = lerp(Px, ax, ik); Py = lerp(Py, ay, ik); Pz = lerp(Pz, az, ik); poleW = ik;
        qVec(t, 9, K.gq, b, sg * a.n[0], a.n[1], a.n[2]); qVec(t, 12, K.gq, b, sg * a.f[0], a.f[1], a.f[2]); this.handBasis(i, t[9], t[10], t[11], t[12], t[13], t[14], 4); qNlerp(q, 0, q, 0, q, 4, ik);
      }
      // ---- what drives this hand right now
      let src: Src = Src.Fk, decay = moved ? this.blendH : 0.05; const act = BALL_ACTIONS.has(p.action);
      if (contact) src = Src.Ball; else if (this.rimOn > 0 && (this.rimOn & (i + 1))) src = Src.Rim;
      else if (dribbling && p.action === 'move' && p.hand === name) src = Src.Hover;
      else if (((act && holding && MOVES[p.action].kind === 'trick') || p.action === 'pickup') && this.ready(i, p)) src = Src.Ready;
      else if (this.incoming > 0 && (LOCO.has(p.action) || p.action === 'land' || p.action === 'rebound' || p.action === 'catch' || (p.action === 'block' && p.t > 0.3) || (p.action === 'stumble' && p.t > 0.4 && bl[0] * sg > -0.2))) src = Src.Ready;
      let hx = Px, hy = Py, hz = Pz, live = 1;
      if (src === Src.Ball || src === Src.Hover || src === Src.Ready) {
        let cx = bl[0], cyy = bl[1], cz = bl[2];
        if (src === Src.Ready) { cx = this.catchP[i * 3]; cyy = this.catchP[i * 3 + 1]; cz = this.catchP[i * 3 + 2]; live = this.incoming > 0 ? this.incoming : smooth(0.24, 0.05, this.catchT[i] - p.t); }
        // side of the ball the palm sits on: towards the shoulder, plus what the clip asks for
        let nx = K.gp[A * 3] - cx, ny = K.gp[A * 3 + 1] - cyy, nz = K.gp[A * 3 + 2] - cz; const nl = 0.55 / Math.max(1e-6, len3(nx, ny, nz)); nx = nx * nl + sg * C[CH.bxL + c]; ny = ny * nl + C[CH.byL + c]; nz = nz * nl + C[CH.bzL + c]; const m = 1 / Math.max(1e-6, len3(nx, ny, nz)); nx *= m; ny *= m; nz *= m;
        const E = (A + 1) * 3; const fl = 1 / Math.max(1e-6, len3(cx - K.gp[E], cyy - K.gp[E + 1], cz - K.gp[E + 2])), FD = this.fdir, fk = first || src !== this.src[i] ? 1 : damp(0.03, dt), f3 = i * 3; FD[f3] += ((cx - K.gp[E]) * fl - FD[f3]) * fk; FD[f3 + 1] += ((cyy - K.gp[E + 1]) * fl - FD[f3 + 1]) * fk; FD[f3 + 2] += ((cz - K.gp[E + 2]) * fl - FD[f3 + 2]) * fk; const fx = FD[f3], fy = FD[f3 + 1] + 0.22, fz = FD[f3 + 2] + 0.12;
        this.handBasis(i, nx, ny, nz, fx, fy, fz, 8);
        // ball hugged close to the chest: the hand slides round to its far side before the arm folds up on itself
        { // (integrated over a few frames: solved within one it would feed back through the elbow and shake)
          const W = this.wrapFar, ax = K.gp[A * 3], ay = K.gp[A * 3 + 1], az = K.gp[A * 3 + 2], ux = cx - ax, uy = cyy - ay, uz = cz - az, ul = W[i] / Math.max(0.03, len3(ux, uy, uz)); if (W[i] > 0.001) { nx += ux * ul; ny += uy * ul; nz += uz * ul; const m2 = 1 / Math.max(1e-6, len3(nx, ny, nz)); nx *= m2; ny *= m2; nz *= m2; this.handBasis(i, nx, ny, nz, fx, fy, fz, 8); }
          const d = len3(cx + nx * R - t[39] * K.palm - ax, cyy + ny * R - t[40] * K.palm - ay, cz + nz * R - t[41] * K.palm - az); W[i] = clamp(W[i] + clamp((0.34 * K.arm - d) / R, -0.5, 1) * Math.min(1, dt * 14), 0, 1.6);
        }
        if (src === Src.Hover) {
          // follow the ball down a little, float back up, be there when it arrives
          const ph = p.dribble, top = this.relY[i] || cyy, u = sat((ph - 0.12) / 0.76), dip = -0.2 * R * Math.sin(Math.min(1, u * 2.6) * Math.PI) * (u < 0.385 ? 1 : 0) + 0.42 * R * Math.sin(Math.PI * sat((u - 0.3) / 0.7)); cyy = Math.max(cyy, top + dip);
        }
        hx = cx + nx * (R + K.palmT * 0.25); hy = cyy + ny * (R + K.palmT * 0.25); hz = cz + nz * (R + K.palmT * 0.25);
        const tip = sat(C[CH.tpL + c]) * (contact ? 1 : live);
        if (tip > 0.01) { // balanced on the fingertips, hand upright
          this.handBasis(i, sg * 0.25, 0.1, -1, 0, 1, 0.08, 12); qNlerp(q, 8, q, 8, q, 12, tip); hx = lerp(hx, cx, tip); hy = lerp(hy, cyy - R - (this.def.body.handLen * 0.98 - K.palm), tip); hz = lerp(hz, cz, tip);
        }
        if (src === Src.Ready) { hx = lerp(Px, hx, live); hy = lerp(Py, hy + 0.15 * R, live); hz = lerp(Pz, hz, live); qNlerp(q, 8, q, 0, q, 8, live); }
        poleW = Math.max(poleW, live); decay = src === Src.Ball ? 0.016 : 0.045;
        if (src === Src.Ball && (p.action === 'move')) this.relY[i] = bl[1];
      } else if (src === Src.Rim) {
        const r = this.rimP, side = sg * Math.min(0.12, Math.max(0, K.gp[A * 3] * sg) * (this.rimOn === 3 ? 1 : 0.7)); hx = r[0] + side; hy = r[1]; hz = r[2] + COURT.rimR - Math.sqrt(COURT.rimR * COURT.rimR - side * side); this.handBasis(i, 0, 0.75, -0.66, 0, 0.66, 0.75, 8); poleW = 1; decay = 0.03;
      }
      if (src === Src.Fk) qCopy(q, 8, q, 0);
      // ---- a change of driver never pops: the old position melts into the new one
      const P = this.hp, h3 = i * 3, h4 = i * 4;
      if (first) { this.src[i] = src; this.hoff[h3] = this.hoff[h3 + 1] = this.hoff[h3 + 2] = 0; qId(this.hoq, h4); }
      else if (src !== this.src[i] || (moved && src === Src.Fk)) {
        this.src[i] = src; this.hoff[h3] = P[h3] - hx; this.hoff[h3 + 1] = P[h3 + 1] - hy; this.hoff[h3 + 2] = P[h3 + 2] - hz; this.hh[i] = decay;
        q[16] = -q[8]; q[17] = -q[9]; q[18] = -q[10]; q[19] = q[11]; qMul(this.hoq, h4, this.hq, h4, q, 16);
      }
      const e = 1 - damp(this.hh[i] || 0.05, dt); for (let k = 0; k < 3; k++) this.hoff[h3 + k] *= e; qId(q, 16); qNlerp(this.hoq, h4, q, 16, this.hoq, h4, 1 - damp((this.hh[i] || 0.05) * 1.6, dt));
      hx += this.hoff[h3]; hy += this.hoff[h3 + 1]; hz += this.hoff[h3 + 2]; qMul(q, 8, this.hoq, h4, q, 8);
      if (!first) { const H4 = this.hq, dt4 = Math.abs(H4[h4] * q[8] + H4[h4 + 1] * q[9] + H4[h4 + 2] * q[10] + H4[h4 + 3] * q[11]), an = 2 * Math.acos(Math.min(1, dt4)), lim = 30 * dt; if (an > lim) qNlerp(q, 8, H4, h4, q, 8, lim / an); }
      P[h3] = hx; P[h3 + 1] = hy; P[h3 + 2] = hz; qCopy(this.hq, h4, q, 8);
      { // hands rest on the head or go round it, never through it
        const U = this.hpush, o = this.shove, hl = this.def.body.handLen, free = 1 - this.touch[i]; let deep = 0, ux = 0, uy = 0, uz = 0;
        for (let k = 0; k < 3; k++) { const a = sg * (k === 0 ? 0 : k === 1 ? 0.95 * hl - K.palm : -K.palm), dn = k === 0 ? 0 : K.palmT * 0.8; qVec(t, 6, q, 8, a, dn, 0); const d = this.clearHead(hx + t[6], hy + t[7], hz + t[8], k === 2 ? 0.2 * hl : 0.004); if (d > deep) { deep = d; ux = o[0]; uy = o[1]; uz = o[2]; } }
        const G = this.squeeze; if (i === 0) G[2] = 0; if (contact && deep > G[2]) { G[0] = ux; G[1] = uz; G[2] = deep; }   // it cannot leave the ball: the head has to
        const f = first ? 1 : damp(deep > 0 ? 0.012 : 0.04, dt); U[h3] += (ux * free - U[h3]) * f; U[h3 + 1] += (uy * free - U[h3 + 1]) * f; U[h3 + 2] += (uz * free - U[h3 + 2]) * f; hx += U[h3]; hy += U[h3 + 1]; hz += U[h3 + 2];
      }
      // ---- wrist from palm, elbow pole from the clip's arm and from a natural hang
      qVec(t, 6, q, 8, sg * K.palm, -K.palmT, 0); const wx = hx - t[6], wy = hy - t[7], wz = hz - t[8]; this.kw[i] += (poleW - this.kw[i]) * damp(0.035, dt);
      const kw = this.kw[i]; if (kw > 1e-9) { this.elbow(i, wx, wy, wz, C[CH.epL + c], p.ballHands === 'both'); for (let k = 0; k < 3; k++) t[3 + k] = lerp(t[3 + k], t[15 + k], kw * 0.85); } vNorm(t, 3, 0, 0, -1);
      this.carryPole(i, wx - K.gp[A * 3], wy - K.gp[A * 3 + 1], wz - K.gp[A * 3 + 2], first, dt);
      // ---- too far? the body helps next
      const ax = wx - K.gp[A * 3], ay = wy - K.gp[A * 3 + 1], az = wz - K.gp[A * 3 + 2], dist = len3(ax, ay, az), over = dist - 0.985 * K.arm; this.touch[i] += ((contact ? 1 : 0) - this.touch[i]) * damp(0.03, dt);
      if (over > 0 && src !== Src.Fk) { const w = (src === Src.Ball ? 1 : live * 0.5) * over / dist; if (Math.abs(az * w) > Math.abs(exF)) exF = az * w; exS += ax * w; exD = Math.max(exD, -ay * w); }
      // ball jammed against the shoulder: hollow the chest to give the arm room
      else if (src === Src.Ball && az > 0 && dist < 0.42 * K.arm && exF === 0) exF = -(0.42 * K.arm - dist) * 0.35;
      if ((src === Src.Ball || src === Src.Rim) && this.airborne) { const e = (fkReach - dist) / Math.max(dist, 0.01); en[0] -= ax * e; en[1] -= ay * e; en[2] -= az * e; en[3]++; }
      K.armIK(i, wx, wy, wz, t, 3, q, 8);
      if (src !== Src.Fk) { // the wrist hit its range: keep the palm where it belongs and move the wrist instead
        qVec(t, 27, K.gq, H * 4, sg * K.palm, -K.palmT, 0); const e0 = hx - t[27], e1 = hy - t[28], e2 = hz - t[29];
        if (Math.abs(e0 - wx) + Math.abs(e1 - wy) + Math.abs(e2 - wz) > 0.004) { qCopy(q, 8, K.gq, H * 4); t[3] = this.pole[i * 3]; t[4] = this.pole[i * 3 + 1]; t[5] = this.pole[i * 3 + 2]; K.armIK(i, e0, e1, e2, t, 3, q, 8); }
      }
      // ---- a forearm only twists so far: past that the elbow swings out to give the palm its angle
      { const tw = K.twist(i), ex = tw > 1.3 ? tw - 1.3 : tw < -1.5 ? tw + 1.5 : 0, W = this.swivel; if (first) W[i] = 0; W[i] = clamp(W[i] + sg * ex * Math.min(1, dt * 16), -1, 1); if (ex === 0) W[i] *= 1 - damp(0.09, dt); }
      // ---- fingers wrap the ball
      const grip = (0.42 * this.def.body.handLen) / R, onBall = src === Src.Ball ? 1 : src === Src.Hover || src === Src.Ready ? 0.55 * live : 0, curl = src === Src.Rim ? 1.75 : lerp(C[CH.fgL + c], grip * (1 - sat(C[CH.tpL + c])), onBall);
      this.wristV[2 + i] += (curl - this.wristV[2 + i]) * damp(0.03, dt); K.fingers(i, this.wristV[2 + i], 0.25 + 0.35 * Math.min(1, this.wristV[2 + i]) + C[CH.thL + c]);
      // ---- drag on the wrist: the hand trails the forearm
      if (!first) { const fz = wz - this.foreLag[i * 2], fy = wy - this.foreLag[i * 2 + 1], lag = clamp((-(fz * 1.0 + fy * 0.4) / dt) * 0.05 / Math.max(0.3, K.arm), -0.35, 0.35) * this.style.loose * (src === Src.Fk && ik < 0.5 ? 1 : 0); wobble(this.wrist, this.wristV, i, lag, 5, 0.6, dt); }
      this.foreLag[i * 2] = wz; this.foreLag[i * 2 + 1] = wy;
      // ---- numbers for the tests
      qVec(t, 6, K.gq, H * 4, sg * K.palm, -K.palmT, 0); const g0 = K.gp[H * 3] + t[6] - bl[0], g1 = K.gp[H * 3 + 1] + t[7] - bl[1], g2 = K.gp[H * 3 + 2] + t[8] - bl[2]; this.dbg.ballErr[i] = Math.abs(len3(g0, g1, g2) - R); this.dbg.contact[i] = contact ? 1 : 0;
    }
    { const X = this.ext, r = damp(0.05, dt), cap = Math.min((this.rimOn ? 0.45 : 0.2) * K.leg, Math.max(0, p.pos.y - this.ground) * 0.6);
      if (en[3]) { const g = Math.min(1, dt * 22) / en[3]; for (let k = 0; k < 3; k++) X[k] += en[k] * g; X[1] = Math.min(X[1], 0); } else for (let k = 0; k < 3; k++) X[k] -= X[k] * r;
      const m = len3(X[0], X[1], X[2]); if (m > cap) { const f = cap / m; X[0] *= f; X[1] *= f; X[2] *= f; } }
    exF += this.away[0]; exS += this.away[1];
    // reach assist: bend towards a ball that is out of arm's length (integrates, relaxes when not needed)
    const tor = (this.geo.shY - K.off[B.hips * 3 + 1]) || 1, relax = holding || exF || exD ? 0.06 : 0.08;
    s[9] += (exF / tor) * Math.min(1, dt * 34) * 1.1; s[10] += (exS / tor) * Math.min(1, dt * 34) * 0.9; s[13] += exD * Math.min(1, dt * 34);
    if (exF === 0) s[9] *= 1 - damp(relax, dt); if (exS === 0) s[10] *= 1 - damp(relax, dt); if (exD === 0) s[13] *= 1 - damp(relax, dt);
    s[9] = clamp(s[9], -0.5, 0.75); s[10] = clamp(s[10], -0.4, 0.4); s[13] = clamp(s[13], 0, this.airborne ? 0 : 0.45 * K.leg);
  }
  /** Last frame's hand caught between ball and face: x, z, depth. */
  private squeeze = V(3);
  /** Torso shift that takes the head away from the ball (forward, left). */
  private away = V(2);
  /** Your own ball never goes through your own head: the neck gives way first, then the torso. Looks a little ahead of the ball. */
  private duck(p: PlayerState, dt: number, first: boolean, holding: boolean): void {
    const K = this.skel, c = B.chest * 4, bl = this.bl, W = this.blWas, N = this.dodge, A = this.away, o = this.shove; A[0] = A[1] = 0;
    if (first) { this.hdRelP[0] = 0; this.hdRelP[1] = K.off[B.neck * 3 + 1] + K.off[B.head * 3 + 1]; this.hdRelP[2] = 0; qId(this.hdRelQ, 0); N.fill(0); }
    qVec(this.hdP, 0, K.gq, c, this.hdRelP[0], this.hdRelP[1], this.hdRelP[2]); for (let k = 0; k < 3; k++) this.hdP[k] += K.gp[B.chest * 3 + k]; qMul(this.hdQ, 0, K.gq, c, this.hdRelQ, 0);
    // speed of the ball as the head sees it: a dropping body runs into its ball as much as the ball into it
    const P = this.hdP, rx = bl[0] - P[0], ry = bl[1] - P[1], rz = bl[2] - P[2]; let vx = (rx - W[0]) / dt, vy = (ry - W[1]) / dt, vz = (rz - W[2]) / dt; W[0] = rx; W[1] = ry; W[2] = rz; const U = this.blVel; if (first || vx * vx + vy * vy + vz * vz > 300) { vx = vy = vz = 0; U.fill(0); } const f = damp(0.02, dt); vx = U[0] += (vx - U[0]) * f; vy = U[1] += (vy - U[1]) * f; vz = U[2] += (vz - U[2]) * f;
    const G = this.squeeze; let deep = G[2], dx = G[0], dz = G[1]; if ((holding || p.ballHands !== 'none' || this.incoming > 0.05) && p !== this.solo) for (let k = 0; k < 3; k++) { const a = k * 0.035, d = this.clearHead(bl[0] + vx * a, bl[1] + vy * a, bl[2] + vz * a, COURT.ballR + 0.015); if (d > deep) { deep = d; dx = o[0]; dz = o[2]; } }
    // eased in and out, so the head gives way instead of twitching
    const E = this.lean, e = damp(deep > 0 ? 0.016 : 0.05, dt); if (first) E.fill(0); E[0] += ((deep > 0 ? dz : 0) - E[0]) * e; E[1] += ((deep > 0 ? dx : 0) - E[1]) * e;
    const g = Math.min(1, dt * 16) / (0.55 * this.def.body.headH), r = deep > 0 ? 1 : 1 - damp(0.12, dt); N[0] = clamp(N[0] * r - E[0] * g * 0.5, -0.6, 0.3); N[1] = clamp(N[1] * r - E[1] * g * 0.5, -0.5, 0.5);
    if (deep > 0) { A[0] = -E[0] * 0.7; A[1] = -E[1] * 0.7; }
  }
  private anchorOf(i: number): Anchor | undefined { const c = this.pick.clip; if (!c) return undefined; return this.anchors[(i === 0) === !this.pick.mirror ? c.aL : c.aR]; }
  private anchors: Record<string, Anchor>; private anWas: (Anchor | undefined)[] = [undefined, undefined];

  /** Natural elbow direction for a wrist position: down and a little out, relative to the chest. Result in t[15..17]. */
  private elbow(i: number, wx: number, wy: number, wz: number, lift: number, two: boolean): void {
    const K = this.skel, t = this.t, q = this.q, sg = i ? -1 : 1, A = (i ? B.armR : B.armL) * 3, c = B.chest * 4;
    q[16] = -K.gq[c]; q[17] = -K.gq[c + 1]; q[18] = -K.gq[c + 2]; q[19] = K.gq[c + 3]; qVec(t, 18, q, 16, wx - K.gp[A], wy - K.gp[A + 1], wz - K.gp[A + 2]);
    // measured from straight ahead, so the singular direction is straight behind the shoulder where no hand goes
    const a = lift + D(28), dx = t[18], dy = t[19], dz = t[20]; this.swing(0, 0, 1, dx, dy, dz, sg * Math.sin(a), -Math.cos(a), 0, 15);
    // a hand behind the back keeps its elbow out at the side: swung round, it would stick up beside the ear. In a two-handed hold that starts earlier
    const back = smooth(two ? 0.15 : -0.1, two ? -0.35 : -0.8, dz / Math.max(1e-6, len3(dx, dy, dz))); t[15] = lerp(t[15], sg * 0.85, back); t[16] = lerp(t[16], two ? -0.52 : -0.4, back); t[17] = lerp(t[17], 0, back); qVec(t, 15, K.gq, c, t[15], t[16], t[17]);
  }

  /**
   * Elbow swivel without flips: last frame's elbow direction is carried along with the arm by the shortest rotation,
   * then turns towards the wanted one (t[3..5]) at a limited rate. Result replaces t[3..5].
   */
  private carryPole(i: number, dx: number, dy: number, dz: number, first: boolean, dt: number): void {
    const t = this.t, P = this.pole, D0 = this.armDir, h = i * 3, l = 1 / Math.max(1e-6, len3(dx, dy, dz)); dx *= l; dy *= l; dz *= l;
    let k = t[3] * dx + t[4] * dy + t[5] * dz, wx = t[3] - k * dx, wy = t[4] - k * dy, wz = t[5] - k * dz; const wl = len3(wx, wy, wz);
    if (first || wl < 1e-5) { if (first) { P[h] = wx / (wl || 1); P[h + 1] = wy / (wl || 1); P[h + 2] = wz / (wl || 1); } }
    else {
      this.swing(D0[h], D0[h + 1], D0[h + 2], dx, dy, dz, P[h], P[h + 1], P[h + 2], 24); let ax = t[24], ay = t[25], az = t[26]; k = ax * dx + ay * dy + az * dz; ax -= k * dx; ay -= k * dy; az -= k * dz; const n = 1 / Math.max(1e-6, len3(ax, ay, az)); ax *= n; ay *= n; az *= n;
      wx /= wl; wy /= wl; wz /= wl; const cx = dy * az - dz * ay, cy = dz * ax - dx * az, cz = dx * ay - dy * ax;            // d x a completes the frame
      // an elbow on its way over the top hurries down, and a long way round goes underneath
      let ang = wrapPi(Math.atan2(wx * cx + wy * cy + wz * cz, wx * ax + wy * ay + wz * az) + this.swivel[i]); const top = smooth(0.15, 0.6, ay); if (Math.abs(ang) > 1.9 && ang * cy > 0) ang -= Math.sign(ang) * 2 * Math.PI;
      const lim = (15 + 20 * top) * dt, st = clamp(ang * damp(0.022 - 0.01 * top, dt) * smooth(0.02, 0.2, wl), -lim, lim), c = Math.cos(st), s = Math.sin(st);
      P[h] = ax * c + cx * s; P[h + 1] = ay * c + cy * s; P[h + 2] = az * c + cz * s;
    }
    D0[h] = dx; D0[h + 1] = dy; D0[h + 2] = dz; t[3] = P[h]; t[4] = P[h + 1]; t[5] = P[h + 2];
  }

  /**
   * How far a point (char space) must move to clear the head by `pad`: result in shove[0..2], depth in shove[3], 0 when clear.
   * Outward, with a pull towards the front, so something crossing the middle of the head never changes its mind about the side.
   */
  private clearHead(x: number, y: number, z: number, pad: number): number {
    const o = this.shove, h = this.def.body.headH, hd = this.hd, Q = this.hdQ, P = this.hdP, q = this.q; o[3] = 0;
    x -= P[0]; y -= P[1]; z -= P[2]; if (x * x + y * y + z * z > (h + pad) * (h + pad) * 1.3) return 0;
    q[16] = -Q[0]; q[17] = -Q[1]; q[18] = -Q[2]; q[19] = Q[3]; qVec(o, 0, q, 16, x, y, z);
    const lx = o[0], ly = o[1] - 0.4 * h, lz = o[2] - 0.008 * this.def.body.height + 0.02 * h, e = smooth(0, 0.2 * h, ly) * lerp(hd[2], hd[1], smooth(-0.12 * h, 0.12 * h, lz));
    const rx = (hd[0] + e) * h + pad, ry = (0.5 + e) * h + pad, rz = (0.41 + e) * h + pad, ux = lx / rx, uy = ly / ry, uz = lz / rz, k2 = ux * ux + uy * uy + uz * uz; if (k2 >= 1) return 0;
    let dx = ux, dy = uy, dz = uz + 0.45; const n = 1 / Math.max(0.05, len3(dx, dy, dz)); dx *= n; dy *= n; dz *= n;
    const b = ux * dx + uy * dy + uz * dz, k = -b + Math.sqrt(b * b + 1 - k2); qVec(o, 0, Q, 0, dx * k * rx, dy * k * ry, dz * k * rz); return o[3] = len3(o[0], o[1], o[2]);
  }

  /** Where this hand will meet the ball next in an authored action. False when it has no upcoming touch. */
  private ready(i: number, p: PlayerState): boolean {
    if (this.catchT[i] < p.t) {
      this.catchT[i] = 1e9; const want = i ? 'R' : 'L';
      for (let k = p.t + 0.012; k < Math.min(p.dur, 2) + 0.001; k += 0.02) { actionPath(this.geo, p.action, p.variant, k, p.hand, p.dir, this.po); if (this.po.hands === want || this.po.hands === 'both') { this.catchT[i] = k; this.catchP[i * 3] = this.po.x; this.catchP[i * 3 + 1] = this.po.y; this.catchP[i * 3 + 2] = this.po.z; break; } }
    }
    return this.catchT[i] - p.t < 0.24;
  }

  /** A ball about to arrive (pass, rebound, tip): both hands go out to where it will be. `incoming` = how far they are committed, 0..1. */
  private incoming = 0;
  private receive(p: PlayerState, ctx: AnimContext, cy: number, sy: number): void {
    const b = ctx.ball; this.incoming = 0; if (b.holder >= 0 || p === this.solo || b.mode === 'held' || b.mode === 'dribble') return;
    const g = this.geo, rx = b.pos.x - p.pos.x, rz = b.pos.z - p.pos.z, vx = b.vel.x - this.vf[0], vz = b.vel.z - this.vf[1], v2 = vx * vx + vz * vz, G = 9.8, top = g.shY + 0.8 * g.R, h = b.pos.y - p.pos.y - top;
    // when: closest approach, but not before it has come down into reach
    let tc = v2 > 1 ? -(rx * vx + rz * vz) / v2 : 0; const vy = b.vel.y - this.vy; if (h > 0) tc = Math.max(tc, (vy + Math.sqrt(vy * vy + 2 * G * h)) / G);
    if (tc < -0.03 || tc > 0.42) return; tc = Math.max(0, tc); const mx = rx + vx * tc, mz = rz + vz * tc; if (mx * mx + mz * mz > (0.95 * g.R) ** 2) return;
    // where: at arm's length, on its line of flight
    const sp = Math.sqrt(v2), early = Math.max(0, tc - (0.62 * g.R) / Math.max(sp, 3)), wx = rx + vx * early, wz = rz + vz * early, y = b.pos.y + vy * early - 0.5 * G * early * early - p.pos.y;
    if (y < 0.45 * g.shY) return; const lx = wx * cy - wz * sy, lz = wx * sy + wz * cy, up = clamp((y - g.shY) / g.R, -0.8, 0.85), far = Math.sqrt(1 - up * up) * 0.9 * g.R, d = len2(lx, lz) || 1, k = Math.min(1, far / d); if (lz < -0.4 * d && d > 0.4 * g.R) return;
    for (let i = 0; i < 2; i++) { this.catchP[i * 3] = lx * k; this.catchP[i * 3 + 1] = Math.min(y, top); this.catchP[i * 3 + 2] = Math.max(0.16 * g.R, lz * k); this.catchT[i] = -1; }
    this.incoming = smooth(0.42, 0.14, tc);
  }

  /** After the slam the hand grabs the rim and holds it for as long as the body hangs within reach. */
  private rim(p: PlayerState): void {
    const mv: MoveDef = MOVES[p.action], key = mv.key ?? 0, hang = mv.kind === 'dunk' && p.t >= key && p.ballHands === 'none' && this.airborne;
    if (!hang) { this.rimOn = 0; return; }
    const hx = Math.sign(p.pos.x || 1) * COURT.hoopX, dx = hx - p.pos.x, dz = 0 - p.pos.z, cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), d = len2(dx, dz) || 1, k = (d - COURT.rimR) / d;
    const wx = dx * k, wz = dz * k; this.rimP[0] = wx * cy - wz * sy; this.rimP[1] = COURT.rimY - p.pos.y + 0.012; this.rimP[2] = wx * sy + wz * cy;
    const reach = len3(this.rimP[0], this.rimP[1] - this.geo.shY, this.rimP[2]) < this.geo.R * (this.rimOn ? 1.03 : 1.12); const two = this.pick.clip ? this.pick.clip.hang : 0;
    if (this.rimOn === 0 && reach && p.t < key + 0.12) this.rimOn = two === 2 ? 3 : (this.pick.mirror ? 1 : 2); else if (this.rimOn && !reach) this.rimOn = 0;
  }

  // ==================== head and face ====================
  private head(p: PlayerState, dt: number, first: boolean): void {
    const K = this.skel, C = this.C, t = this.t, q = this.q, s = this.s, sv = this.sv, S = this.style; K.place(B.neck);
    const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), dx = p.look.x - p.pos.x, dz = p.look.z - p.pos.z, ey = this.geo.eyeY; const c = B.chest * 4;
    // direction to the target, relative to the chest's heading
    const lx = dx * cy - dz * sy - K.gp[B.neck * 3], lz = dx * sy + dz * cy - K.gp[B.neck * 3 + 2], ly = p.look.y - p.pos.y - (ey + K.gp[B.hips * 3 + 1] - K.off[B.hips * 3 + 1]);
    qVec(t, 0, K.gq, c, 0, 0, 1); const cyaw = Math.atan2(t[0], t[2]), flat = len2(lx, lz); let want = flat > 0.05 ? wrapPi(Math.atan2(lx, lz) - cyaw) : 0, down = Math.atan2(ly, Math.max(flat, 0.3));
    // showing off on court is for the people watching: the head leaves the ball and turns to the camera as far as is comfortable
    const show = p !== this.solo && (this.poseT >= 0 || p.action === 'victory') ? 1 : 0; this.showK = first ? show : this.showK + (show - this.showK) * damp(0.1, dt);
    if (this.showK > 0.001) { const cam = wrapPi(-p.yaw), a = clamp(cam, -0.7, 0.7) * smooth(2.6, 1.6, Math.abs(cam)); want = lerp(want, wrapPi(a - cyaw), this.showK); down *= 1 - this.showK; }
    const w = sat(C[CH.lk]) * smooth(2.75, 2.1, Math.abs(want)), yawT = clamp(want, -1.25, 1.25) * w, pitT = clamp(-down, -0.75, 0.62) * w;
    const h = first ? 0.001 : 0.06 / S.loose ** 0.3; spring(s, sv, 5, yawT, h, dt); spring(s, sv, 6, pitT, h * 1.1, dt);
    // the head stays level while the torso leans: undo the chest's pitch and roll, keep a little for life
    const lookQ = 4; qId(q, lookQ); qRotY(q, lookQ, cyaw + s[5]); qRotX(q, lookQ, s[6]);
    qCopy(q, 8, K.gq, c); qRotY(q, 8, s[5]); qRotX(q, 8, s[6]); qNlerp(q, 0, q, 8, q, lookQ, 0.84 * sat(C[CH.lk]));
    // looking up and a chin-up in the clip do not add up to a broken neck: the eyes do the rest. A big head tips back less
    const up = -(s[6] + C[CH.np]), u0 = lerp(0.5, 0.3, this.geo.small), u1 = lerp(0.35, 0.28, this.geo.small), ease = up > u0 ? Math.min(up - u0 - u1 * (1 - Math.exp((u0 - up) / u1)), Math.max(0, -s[6])) : 0;
    qRotY(q, 0, C[CH.nw]); qRotX(q, 0, C[CH.np] + ease + this.dodge[0]); qRotZ(q, 0, -C[CH.nr] - this.dodge[1]);
    const N4 = B.neck * 4; qNlerp(K.gq, N4, K.gq, c, q, 0, 0.45); K.place(B.head); qCopy(K.gq, B.head * 4, q, 0);
    { const H = B.head, D0 = this.hdRelP; q[16] = -K.gq[c]; q[17] = -K.gq[c + 1]; q[18] = -K.gq[c + 2]; q[19] = K.gq[c + 3]; qVec(D0, 0, q, 16, K.gp[H * 3] - K.gp[B.chest * 3], K.gp[H * 3 + 1] - K.gp[B.chest * 3 + 1], K.gp[H * 3 + 2] - K.gp[B.chest * 3 + 2]); qMul(this.hdRelQ, 0, q, 16, K.gq, H * 4); }
    // eyes do what the neck has not done yet
    const f = this.face; f[4] = clamp((want * w - s[5]) * 1.6 + C[CH.gx], -1, 1); f[5] = clamp(-(pitT - s[6]) * 1.8 + C[CH.gy], -1, 1);
  }
  private faceUpdate(dt: number): void {
    const m = this.model.face, C = this.C, f = this.face, k = damp(0.045, dt);
    this.blinkT -= dt; if (this.blinkT < -0.16) this.blinkT = 1.4 + 3.2 * frac(Math.sin(this.time * 91.7 + this.seed) * 437.58) - (Math.abs(this.sv[5]) > 4 ? 1.2 : 0);
    this.blink = this.blinkT < 0 ? (this.blinkT > -0.05 ? -this.blinkT / 0.05 : 1 - (-this.blinkT - 0.05) / 0.11) : 0;
    f[0] += (C[CH.sm] - f[0]) * k; f[1] += (C[CH.mo] - f[1]) * k; f[2] += (C[CH.br] - f[2]) * k;
    m.smile = clamp(f[0], -1, 1); m.mouth = sat(f[1]); m.brow = clamp(f[2], -1, 1); m.blink = sat(Math.max(this.blink, C[CH.bl])); m.eyeX += (f[4] - m.eyeX) * damp(0.02, dt); m.eyeY += (f[5] - m.eyeY) * damp(0.02, dt);
  }
}

export function createAnimator(model: CharacterModel, def: CharDef): Animator { return new Anim(model, def); }
