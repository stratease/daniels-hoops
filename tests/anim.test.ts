import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CHAR_IDS, ROSTER, type CharId } from '../src/data/roster';
import { MOVES, type ActionId, type MoveDef } from '../src/data/moves';
import { NO_INPUT, type MatchConfig } from '../src/core/types';
import { createMatch } from '../src/sim';
import { Anim, createAnimator } from '../src/anim';
import { CH, SIDE } from '../src/anim/channels';
import { B } from '../src/anim/skel';
import { Scene, stubModel, type SceneOpts } from '../src/anim/mock';

const ACTIONS = Object.keys(MOVES) as ActionId[], DT = 1 / 60;
const SOME: CharId[] = ['daddy', 'favour', 'nathan', 'robert'];
const TRUNK = new Set<number>([B.hips, B.spine, B.chest, B.neck, B.head]), LEG_LIMIT = 55;
const say = (s: string) => process.stdout.write(s + '\n');

/** Watches one animator: local joint rotations, world toe positions. */
class Probe {
  prev = new Float64Array(26 * 4); has = false; world = new THREE.Vector3();
  constructor(public a: Anim) {}
  /** Largest joint rotation since the last call, radians. */
  trunk = 0;
  turn(): { max: number; bone: number } {
    const q = this.a.skel.lq; let max = 0, bone = -1; this.trunk = 0;
    if (this.has) for (let i = 0; i < 26; i++) { let d = 0; for (let k = 0; k < 4; k++) d += q[i * 4 + k] * this.prev[i * 4 + k]; const an = 2 * Math.acos(Math.min(1, Math.abs(d))); if (an > max) { max = an; bone = i; } if (TRUNK.has(i) && an > this.trunk) this.trunk = an; }
    this.prev.set(q); this.has = true; return { max, bone };
  }
  toe(i: number): THREE.Vector3 { this.a.model.object.updateMatrixWorld(true); return this.world.setFromMatrixPosition(this.a.model.rig.bones[i ? 'toeR' : 'toeL'].matrixWorld); }
  /** Gap between hand and ball surface (or depth inside it), from the bones as they will be drawn: at the palm, or anywhere up to the fingertips while the clip balances the ball on them. */
  touch(i: number, b: { x: number; y: number; z: number }, R: number): number {
    const K = this.a.skel, m = this.a.model, sg = i ? -1 : 1, bone = m.rig.bones[i ? 'handR' : 'handL'], v = this.world; m.object.updateMatrixWorld(true);
    const gap = (x: number, y: number) => { v.set(sg * x, y, 0).applyMatrix4(bone.matrixWorld); return Math.hypot(v.x - b.x, v.y - b.y, v.z - b.z) - R; };
    if (this.a.C[CH.tpL + i * SIDE] < 0.05) return Math.abs(gap(K.palm, -K.palmT));
    let near = 9; for (let k = 0; k <= 6; k++) near = Math.min(near, gap(K.palm + ((m.rig.body.handLen * 0.98 - K.palm) * k) / 6, (-K.palmT * (6 - k)) / 6)); return Math.abs(near);
  }
  finite(): boolean { for (const v of this.a.skel.lq) if (!Number.isFinite(v)) return false; return true; }
  /** Hinge check: the joint must bend forwards for elbows, backwards for knees. Returns the worst wrong-way angle. */
  inverted(): number {
    const g = this.a.skel.gp, gq = this.a.skel.gq; let worst = 0; const ax = new THREE.Vector3(), q = new THREE.Quaternion(), u = new THREE.Vector3(), w = new THREE.Vector3(), c = new THREE.Vector3();
    for (const [a, b, d, arm, s] of [[B.armL, B.foreL, B.handL, 1, -1], [B.armR, B.foreR, B.handR, 1, 1], [B.thighL, B.shinL, B.footL, 0, 1], [B.thighR, B.shinR, B.footR, 0, 1]] as const) {
      u.set(g[b * 3] - g[a * 3], g[b * 3 + 1] - g[a * 3 + 1], g[b * 3 + 2] - g[a * 3 + 2]).normalize(); w.set(g[d * 3] - g[b * 3], g[d * 3 + 1] - g[b * 3 + 1], g[d * 3 + 2] - g[b * 3 + 2]).normalize();
      q.set(gq[a * 4], gq[a * 4 + 1], gq[a * 4 + 2], gq[a * 4 + 3]); ax.set(arm ? 0 : 1, arm ? 1 : 0, 0).applyQuaternion(q); const sin = c.crossVectors(u, w).dot(ax) * s; if (sin < 0) worst = Math.max(worst, -Math.asin(Math.max(-1, sin)));
    }
    return worst;
  }
}
const make = (c: CharId) => createAnimator(stubModel(c), ROSTER[c]) as Anim;
function play(c: CharId, action: ActionId, o: SceneOpts, each: (s: Scene, a: Anim, i: number) => void, tail = 0.5, dt = DT): void {
  const a = make(c), s = new Scene(c, action, o); let i = 0; for (let t = 0; t < 0.7; t += dt) { s.step(dt); a.update(dt, s.p, s.ctx); each(s, a, i++); } s.begin(action); const m: MoveDef = MOVES[action], len = (isFinite(m.dur) ? s.p.dur : 1.6) + tail; for (let t = 0; t < len; t += dt) { s.step(dt); a.update(dt, s.p, s.ctx); each(s, a, i++); }
}

describe('animator', () => {
  test('no NaN, no inverted elbows or knees: every character, every action, odd frame times', () => {
    let worst = 0, who = '';
    for (const c of CHAR_IDS) for (const act of ACTIONS) for (const [dir, hand, dt] of [[1, 'R', 1 / 60], [-1, 'L', 0.05], [1, 'R', 0.004]] as const) {
      if (dt === 0.004 && c !== 'robert') continue; let p: Probe | null = null;
      play(c, act, { dir, hand, speed: dir > 0 ? undefined : 4 }, (_s, a) => { p ??= new Probe(a); expect(p.finite(), `${c} ${act}`).toBe(true); const v = p.inverted(); if (v > worst) { worst = v; who = `${c} ${act}`; } }, 0.3, dt);
    }
    say(`worst wrong-way hinge ${(worst * 57.3).toFixed(2)} deg (${who})`); expect(worst).toBeLessThan(0.03);
  }, 120000);

  test('planted feet do not slide', () => {
    const v = new THREE.Vector3();
    for (const c of CHAR_IDS) {
      let line = c.padEnd(9), top = 0;
      for (const [speed, face] of [[1, 0], [2.5, 0], [5, 0], [7.2, 0], [2.5, Math.PI], [3, Math.PI / 2]]) for (const act of ['move', ...(face ? ['defend'] : [])] as ActionId[]) {
        const anchor = [new THREE.Vector3(), new THREE.Vector3()], down = [false, false]; let worst = 0, stances = 0, pr: Probe | null = null;
        play(c, act, { speed, heading: 0.4, face: 0.4 + face, ball: false }, (_s, a, i) => { pr ??= new Probe(a); if (i < 50) return; for (let k = 0; k < 2; k++) { const st = a.feet.state[k] === 0; v.copy(pr.toe(k)); v.y = 0; if (st && !down[k]) { anchor[k].copy(v); stances++; } else if (st) worst = Math.max(worst, v.distanceTo(anchor[k])); down[k] = st; } }, 1.2);
        line += `  ${act === 'defend' ? 'D' : ''}${speed}${face ? (face > 2 ? 'b' : 's') : ''}:${(worst * 100).toFixed(1)}cm/${stances}`; top = Math.max(top, worst); expect(stances, line).toBeGreaterThan(2);
      }
      say(line); expect(top, c).toBeLessThan(0.02);
    }
  }, 60000);

  test('hands are on the ball whenever the sim says so', () => {
    const rows: string[] = []; const bad: string[] = [];
    for (const act of ACTIONS) { const kind = MOVES[act].kind; if (kind === 'emote' || kind === 'react' || kind === 'defense' || act === 'rebound') continue;   // rebound: the mock cannot throw the ball up, the real match below covers it
      let worst = 0, sum = 0, n = 0, off = 0, who = '';
      for (const c of CHAR_IDS) for (const speed of [0, 5]) { const since = [0, 0]; let pr: Probe | null = null; play(c, act, { speed: kind === 'dunk' ? undefined : speed, ball: true }, (s, a, i) => { pr ??= new Probe(a); if (i < 20) return; for (let k = 0; k < 2; k++) { since[k] = a.dbg.contact[k] ? since[k] + 1 : 0; if (since[k] > 3) { const e = pr.touch(k, s.ball.pos, 0.12); sum += e; n++; if (e > 0.03) off++; if (e > worst) { worst = e; who = `${c}@${speed} t=${s.p.t.toFixed(2)}${s.p.action}`; } } } }); }
      rows.push(`${act.padEnd(12)} mean ${((sum / Math.max(1, n)) * 100).toFixed(2)} cm  over 3 cm ${((off / Math.max(1, n)) * 100).toFixed(2)}%  worst ${(worst * 100).toFixed(1)} cm ${who}`);
      if (sum / Math.max(1, n) > 0.01 || off / Math.max(1, n) > 0.01 || worst > 0.1) bad.push(act);
    }
    say(rows.join('\n')); expect(bad).toEqual([]);
  }, 120000);

  // Limbs are speed limited in the rig, so for them the honest number is how often the limiter had to step in. The trunk is not limited.
  test('action changes never pop', () => {
    const rows: string[] = [], bad: string[] = [];
    for (const act of ACTIONS) {
      let limb = 0, trunk = 0, held = 0, frames = 0, who = '';
      for (const c of SOME) for (const speed of [0, 5]) {
        let p: Probe | null = null, last: Anim | null = null;
        play(c, act, { speed }, (s, a, i) => { p ??= new Probe(a); last = a; const r = p.turn(); if (i < 10) return; frames += 14; if (r.max > limb) limb = r.max; if (p.trunk > trunk) { trunk = p.trunk; who = `${c}@${speed} ${s.p.action} t=${s.p.t.toFixed(2)}`; } });
        held += (last as Anim | null)?.skel.limited ?? 0;
      }
      const share = held / frames; rows.push(`${act.padEnd(12)} trunk ${(trunk * 60).toFixed(0)} rad/s ${who.padEnd(28)} limbs ${(limb * 60).toFixed(0)} rad/s  limiter ${(share * 100).toFixed(2)}% of joint-frames`);
      if (trunk * 60 > 25 || limb * 60 > LEG_LIMIT + 1.5 || share > 0.015) bad.push(act);
    }
    say(rows.join('\n')); expect(bad).toEqual([]);
  }, 120000);

  test('a real match: clean poses, planted feet, hands on the ball, fast', () => {
    const cfg: MatchConfig = { teams: [['daddy', 'bright', 'robert'], ['mommy', 'jeremiah', 'nathan']], humans: [], difficulty: 'legend', scoreTo: 99, shotClock: 14, seed: 7 }, m = createMatch(cfg);
    const as = m.state.players.map(p => make(p.char)), pr = as.map(a => new Probe(a)), ctx = { ball: m.state.ball, ballR: 0.12, players: m.state.players, time: 0 }; const cost: number[] = []; let errN = 0, errBad = 0, errMax = 0, pop = 0, popWho = '', slide = 0, inv = 0; const seen = new Map<string, number>(), anchor = as.map(() => [new THREE.Vector3(), new THREE.Vector3()]), down = as.map(() => [false, false]), since = as.map(() => [0, 0]), v = new THREE.Vector3(), hist = new Float64Array(8);
    for (let i = 0; i < 60 * 90; i++) {
      m.step([NO_INPUT, NO_INPUT]); ctx.time = m.state.time; const t0 = performance.now(); for (let k = 0; k < as.length; k++) as[k].update(DT, m.state.players[k], ctx); if (i > 600) cost.push((performance.now() - t0) / as.length);
      m.state.players.forEach((p, k) => { const a = as[k]; seen.set(p.action, (seen.get(p.action) ?? 0) + 1); expect(pr[k].finite(), p.action).toBe(true); inv = Math.max(inv, pr[k].inverted()); const r = pr[k].turn(); if (i > 5) { hist[Math.min(7, Math.floor(r.max * 10))]++; if (r.max > pop) { pop = r.max; popWho = `${p.char} ${p.action} t=${p.t.toFixed(2)} ${a.model.rig.list[r.bone].name}`; } }
        for (let h = 0; h < 2; h++) { since[k][h] = a.dbg.contact[h] ? since[k][h] + 1 : 0; if (since[k][h] > 3) { errN++; const e = pr[k].touch(h, m.state.ball.pos, 0.12); if (e > 0.03) errBad++; if (e > errMax) errMax = e; } const st = a.feet.state[h] === 0; v.copy(pr[k].toe(h)); v.y = 0; if (st && !down[k][h]) anchor[k][h].copy(v); else if (st) slide = Math.max(slide, v.distanceTo(anchor[k][h])); down[k][h] = st; } });
    }
    cost.sort((a, b) => a - b); const us = (f: number) => cost[Math.floor(cost.length * f)] * 1000;
    say(`match: ${us(0.1).toFixed(0)} us per character best tenth, ${us(0.5).toFixed(0)} median | hand error >3cm in ${((errBad / errN) * 100).toFixed(2)}% of ${errN} touches, worst ${(errMax * 100).toFixed(1)} cm | worst slide ${(slide * 100).toFixed(1)} cm | worst joint step ${(pop * 60).toFixed(0)} rad/s ${popWho} | hinge ${(inv * 57.3).toFixed(1)} deg | limiter held back ${as.reduce((q, a) => q + a.skel.limited, 0)} of ${60 * 90 * 6 * 14} joint-frames | per-frame turn histogram (0.1 rad) ${[...hist]}`);
    say([...seen].map(([a, c]) => `${a}:${c}`).join(' ')); expect(us(0.1)).toBeLessThan(300); expect(errBad / errN).toBeLessThan(0.015); expect(slide).toBeLessThan(0.08); expect(inv).toBeLessThan(0.03); expect(pop * 60).toBeLessThan(LEG_LIMIT + 1.5);
  }, 120000);
});
