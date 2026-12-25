// Scripted stand-in for the simulation: one player, one ball, any action on demand. Used by dev/anim and the tests only.
import * as THREE from 'three';
import type { AnimContext, CharacterModel } from '../core/api';
import { COURT, type BallState, type PlayerState } from '../core/types';
import { MOVES, type ActionId, type MoveDef } from '../data/moves';
import { ROSTER, type CharId } from '../data/roster';
import { createRig } from '../characters/rig';
import { actionPath, dribblePath, dribblePeriod, holdPos, isTwoHand, slamPoint, type PathOut } from '../sim/ballPaths';
import { geoOf, type Geo } from '../sim/geo';

/** A character without a mesh: enough for the animator and the tests. */
export function stubModel(id: CharId): CharacterModel {
  const rig = createRig(ROSTER[id].body), object = new THREE.Group(); object.add(rig.bones.root);
  return { id, outfit: 'signature', rig, object, face: { blink: 0, smile: 0, mouth: 0, brow: 0, eyeX: 0, eyeY: 0 }, update() {}, setTeam() {}, dispose() {} };
}
const SIG = { power: 0, flash: 1, grace: 2, bounce: 3, baby: 4 } as const;

export interface SceneOpts { speed?: number; heading?: number; face?: number; ball?: boolean; variant?: number; dir?: number; hand?: 'L' | 'R'; pre?: ActionId; exit?: number; /** seconds of run-up before begin() */ lead?: number }
/** Runs `pre` for a while, then the action, then carries on moving. */
export class Scene {
  g: Geo; p: PlayerState; ball: BallState; ctx: AnimContext; time = 0; dribT = 0; out: PathOut = { x: 0, y: 0, z: 0, hands: 'none' };
  speed: number; heading: number; private vy = 0; released = false;
  constructor(public char: CharId, public action: ActionId, public o: SceneOpts = {}) {
    this.g = geoOf(char); const kind = MOVES[action].kind, dunk = kind === 'dunk', air = dunk || action === 'layup';
    this.speed = o.speed ?? (air ? this.g.run * 0.85 : 0); this.heading = o.heading ?? (air ? Math.PI / 2 : 0);
    const ball = o.ball ?? (kind === 'trick' || kind === 'shot' || dunk || action === 'holdBall' || action === 'pass' || action === 'passOop');
    this.p = { idx: 0, char, team: 0, slot: 0, human: 0, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: o.face ?? this.heading, action: o.pre ?? 'move', t: 0, dur: Infinity,
      variant: 0, dir: o.dir ?? 1, hand: o.hand ?? 'R', dribble: 0, ballHands: 'none', turboOn: false, turbo: 1, charge: 0, look: { x: 0, y: 1.4, z: 0 }, mood: 'calm' };
    this.ball = { pos: { x: 0, y: 0.12, z: 0 }, vel: { x: 0, y: 0, z: 0 }, spin: { x: 0, y: 0, z: 0 }, holder: ball ? 0 : -1, mode: ball ? 'dribble' : 'loose', fire: false };
    if (!ball) this.ball.pos.x = 5;
    if (dunk) this.p.pos.x = COURT.hoopX - slamPoint(this.g, isTwoHand(action, 0)).z - this.speed * (0.8 * (MOVES[action] as MoveDef).key! + (o.lead ?? 0.7) - 0.07);
    this.ctx = { ball: this.ball, ballR: COURT.ballR, players: [this.p], time: 0 };
  }
  begin(a: ActionId): void {
    const p = this.p; p.action = a; p.t = a === 'rebound' && this.ball.holder === 0 ? 0.4 : 0; p.dur = MOVES[a].dur; p.variant = this.o.variant ?? (a === 'signature' ? SIG[ROSTER[this.char].signature.style] : 0); this.released = false; p.mood = MOVES[a].kind === 'dunk' || a === 'celebrate' || a === 'victory' ? 'hype' : a === 'dejected' || a === 'defeat' ? 'sad' : 'calm';
    if (MOVES[a].kind === 'dunk') { const Y = COURT.rimY + 0.14 - slamPoint(this.g, isTwoHand(a, p.variant)).y; p.dur = Math.max(p.dur, (MOVES[a] as MoveDef).key! + (a === 'signature' ? 0.42 : 0.26) + Math.sqrt((2 * Y) / 17) + 0.05); const key = (MOVES[a] as MoveDef).key!, s = slamPoint(this.g, isTwoHand(a, p.variant)), v = (COURT.hoopX - s.z - p.pos.x) / key / 0.8; if (v > 0.7 * this.speed && v < 1.4 * this.speed + 1) this.speed = v; else { p.pos.x = COURT.hoopX - s.z - this.speed * key * 0.8; p.pos.z = 0; } }   // arrives at the rim on the slam
  }
  private land(): void { const p = this.p, b = this.ball; if (this.released) { b.holder = -1; b.mode = 'loose'; } p.action = 'land'; p.t = 0; p.dur = MOVES.land.dur; }
  step(dt: number): void {
    const p = this.p, g = this.g, m: MoveDef = MOVES[p.action], b = this.ball; this.time += dt; this.ctx.time = this.time; p.t += dt;
    if (p.t >= p.dur) { p.action = 'move'; p.t = 0; p.dur = Infinity; if (this.released) { b.holder = -1; b.mode = 'loose'; } if (this.o.exit !== undefined) this.speed = this.o.exit; }
    const dunk = m.kind === 'dunk', key = m.key ?? 0, t = p.t; let v = this.speed, y = 0;
    // same arcs as sim/shots.ts and sim/players.ts
    if (dunk) {
      v *= t < key ? 0.8 : 0; const sig = p.action === 'signature', t0 = sig ? 0.18 : 0.1, hang = key + (sig ? 0.42 : 0.26), over = sig ? 0.9 : 0.05, Y = COURT.rimY + 0.14 - slamPoint(g, isTwoHand(p.action, p.variant)).y, Ya = Y + over, G = ((Math.sqrt(2 * Ya) + Math.sqrt(2 * over)) / (key - t0)) ** 2, q = Math.min(t, key) - t0;
      y = q <= 0 ? 0 : Math.sqrt(2 * G * Ya) * q - 0.5 * G * q * q; if (t > key) y = Y - 0.25 * Math.min(1, (t - key) / (hang - key)) ** 2 * (hang - key); if (t > hang) y = Math.max(0, y - 0.5 * 17 * (t - hang) ** 2); if (t > hang && y <= 0) this.land();
    } else if (p.action === 'jumper') { v *= Math.max(0, 1 - t / 0.2); y = arc(t, 0.15, 0.48, 0.81, g.jumperH); if (t > 0.81) this.land(); } else if (p.action === 'layup') { v *= t < 0.42 ? 0.8 : 0.4; const Y = 0.6 + g.small * 0.8, T = Math.sqrt((2 * Y) / 17); y = arc(t, 0.09, 0.44, 0.44 + T, Y); if (t > 0.44 + T) this.land(); }
    else if (p.action === 'block' || p.action === 'rebound') { v *= Math.max(0, 1 - t / 0.3); const T = g.blockRise; y = arc(t, 0.05, 0.05 + T, 0.05 + 2 * T, p.action === 'block' ? g.blockH : 0.9); if (t > 0.06 + 2 * T) this.land(); }
    if (p.action === 'spin') p.yaw = (this.o.face ?? this.heading) - p.dir * 2 * Math.PI * smooth((t / 0.58 - 0.06) / 0.76); else if (p.action === 'threeSixty') p.yaw = this.heading + p.dir * 2 * Math.PI * smooth((t - 0.1) / (key - 0.15)); else p.yaw = this.o.face ?? this.heading;
    if (p.action === 'ankleBreak' || p.action === 'stumble') v *= 0.2;
    const vx = Math.sin(this.heading) * v, vz = Math.cos(this.heading) * v, k = 1 - Math.exp(-dt * 14); p.vel.x += (vx - p.vel.x) * k; p.vel.z += (vz - p.vel.z) * k; p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt; this.vy = (y - p.pos.y) / dt; p.pos.y = y; p.vel.y = this.vy;
    if (dunk || p.action === 'layup' || p.action === 'jumper') { p.look.x = COURT.hoopX; p.look.y = 3.05; p.look.z = 0; if (p.action === 'jumper') { p.look.x = p.pos.x + Math.sin(p.yaw) * 6; p.look.z = p.pos.z + Math.cos(p.yaw) * 6; } } else { p.look.x = p.pos.x + Math.sin(this.heading) * 4; p.look.y = g.eyeY * 0.9; p.look.z = p.pos.z + Math.cos(this.heading) * 4; }
    this.carry(dt);
  }
  private carry(dt: number): void {
    const p = this.p, g = this.g, b = this.ball, o = this.out, m: MoveDef = MOVES[p.action], key = m.key ?? 0; p.ballHands = 'none';
    if (b.holder !== 0) { if (b.mode !== 'dribble' && b.pos.y > 0.12) { b.vel.y -= 14 * dt; b.pos.x += b.vel.x * dt; b.pos.y = Math.max(0.12, b.pos.y + b.vel.y * dt); b.pos.z += b.vel.z * dt; } return; }
    const ends = (m.kind === 'dunk' || m.kind === 'shot' || p.action === 'pass' || p.action === 'passOop') && p.action !== 'move';
    if (ends && p.t >= key) {
      if (!this.released) { this.released = true; const f = m.kind === 'dunk' ? 0 : p.action === 'pass' ? 11 : 4, up = m.kind === 'dunk' ? -5 : p.action === 'pass' ? 0.5 : 6; b.vel.x = Math.sin(p.yaw) * f; b.vel.z = Math.cos(p.yaw) * f; b.vel.y = up; b.mode = 'shot'; b.holder = -1; }
      b.vel.y -= 14 * dt; b.pos.x += b.vel.x * dt; b.pos.y = Math.max(0.12, b.pos.y + b.vel.y * dt); b.pos.z += b.vel.z * dt; return;
    }
    if (p.action === 'move' || p.action === 'defend') { b.mode = 'dribble'; const fwd = Math.min(1, Math.hypot(p.vel.x, p.vel.z) / g.sprint), low = 0.3; this.dribT += dt; p.dribble = (p.dribble + dt / dribblePeriod(g, fwd, low)) % 1; dribblePath(g, p.hand === 'R' ? -1 : 1, p.dribble, fwd, low, o); }
    else if (p.action === 'holdBall') { b.mode = 'held'; const h = holdPos(g); o.x = h.x; o.y = h.y; o.z = h.z; o.hands = 'both'; }
    else { b.mode = m.kind === 'trick' ? 'dribble' : 'held'; p.dribble = 0; actionPath(g, p.action, p.variant, p.t, p.hand, p.dir, o, { x: 0, y: 1.6, z: 1.1 }); if (p.t > p.dur - 0.02 && (p.action === 'crossover' || p.action === 'betweenLegs' || p.action === 'behindBack' || p.action === 'spin')) p.hand = p.dir > 0 ? 'L' : 'R'; }
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw); b.pos.x = p.pos.x + o.x * c + o.z * s; b.pos.y = p.pos.y + o.y; b.pos.z = p.pos.z - o.x * s + o.z * c; p.ballHands = o.hands;
  }
}
const smooth = (u: number) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
function arc(t: number, t0: number, tTop: number, t1: number, h: number): number { if (t <= t0 || t >= t1) return 0; const u = t < tTop ? (tTop - t) / (tTop - t0) : (t - tTop) / (t1 - tTop); return h * (1 - u * u); }
