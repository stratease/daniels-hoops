// Shared helpers for the simulation tests.
import type { CharId } from '../src/data/roster';
import { COURT, NO_INPUT, type GameEvent, type MatchConfig, type PadInput } from '../src/core/types';
import { createMatch, type SimMatch } from '../src/sim/index';
import { FENCE_X, FENCE_Z } from '../src/sim/ballPhysics';
import { PAD_R, PAD_TOP, POLE_R, POLE_X } from '../src/sim/pole';

export const P = (o: Partial<PadInput> = {}): PadInput => ({ ...NO_INPUT, ...o });
export const cfg = (o: Partial<MatchConfig> = {}): MatchConfig => ({ teams: [['mommy'], ['wealth']], humans: [{ id: 0, team: 0 }, { id: 1, team: 1 }], difficulty: 'baller', scoreTo: 21, shotClock: 0, seed: 1, ...o });
export type Ev<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;
export function run(m: SimMatch, n: number, a: PadInput = NO_INPUT, b: PadInput = NO_INPUT, log: GameEvent[] = []) { for (let i = 0; i < n; i++) log.push(...m.step([a, b])); return log; }
export const find = <T extends GameEvent['type']>(log: GameEvent[], t: T) => log.find(e => e.type === t) as Ev<T> | undefined;
/** A match in live play where human 1 (team 0, attacks +X) has the ball; the seed decides the tip, so try a few. */
export function live(o: Partial<MatchConfig> = {}): SimMatch {
  for (let s = o.seed ?? 1; ; s += 1000) {
    const m = createMatch(cfg({ ...o, seed: s })); m.state.phaseT = 1.49; for (let i = 0; i < 400 && m.state.phase !== 'live'; i++) m.step([NO_INPUT, NO_INPUT]);
    if (m.state.phase !== 'live') throw new Error('never went live'); if (m.state.possession === 0) { m.step([NO_INPUT, NO_INPUT]); m.step([NO_INPUT, NO_INPUT]); return m; }
  }
}
export function place(m: SimMatch, i: number, x: number, z: number, vx = 0, vz = 0) {
  const p = m.world.ps[i], b = m.state.ball, dx = x - p.s.pos.x, dz = z - p.s.pos.z; p.s.pos.x = x; p.s.pos.z = z; p.s.vel.x = vx; p.s.vel.z = vz; p.histX.fill(x); p.histZ.fill(z);
  if (b.holder === i) { b.pos.x += dx; b.pos.z += dz; }
}
/** Everything that must hold on every tick of every match. Returns a description of the first problem. */
export function problem(m: SimMatch): string | null {
  const s = m.state, b = s.ball; let sum = b.pos.x + b.pos.y + b.pos.z + b.vel.x + b.vel.y + b.vel.z + b.spin.x + b.spin.y + b.spin.z + s.hype[0] + s.hype[1] + s.shotClock;
  for (const p of s.players) sum += p.pos.x + p.pos.y + p.pos.z + p.vel.x + p.vel.y + p.vel.z + p.yaw + p.t + p.turbo + p.charge + p.dribble + p.look.x + p.look.y + p.look.z;
  if (!Number.isFinite(sum)) return 'NaN';
  if (Math.abs(b.pos.x) > FENCE_X - COURT.ballR + 0.02 || Math.abs(b.pos.z) > FENCE_Z - COURT.ballR + 0.02 || b.pos.y < COURT.ballR - 0.01 || b.pos.y > 12) return `ball outside ${b.pos.x.toFixed(2)},${b.pos.y.toFixed(2)},${b.pos.z.toFixed(2)}`;
  if (b.holder < 0 && b.mode !== 'pass' && b.pos.y < PAD_TOP && Math.hypot(Math.abs(b.pos.x) - POLE_X, b.pos.z) < PAD_R + COURT.ballR - 0.02) return `ball inside the pole ${b.pos.x.toFixed(2)},${b.pos.y.toFixed(2)},${b.pos.z.toFixed(2)}`;
  for (const p of m.world.ps) {
    const q = p.s; if (Math.abs(q.pos.x) > COURT.length / 2 + COURT.playPad + 0.05 || Math.abs(q.pos.z) > COURT.width / 2 + COURT.playPad + 0.05 || q.pos.y < -1e-6 || q.pos.y > 5) return `${q.char} outside at ${q.pos.x.toFixed(2)},${q.pos.y.toFixed(2)},${q.pos.z.toFixed(2)}`;
    if (Math.hypot(Math.abs(q.pos.x) - POLE_X, q.pos.z) < POLE_R + p.g.rad - 0.02) return `${q.char} ${q.action} inside the pole at ${q.pos.x.toFixed(2)},${q.pos.z.toFixed(2)}`;
    if (q.turbo < 0 || q.turbo > 1 || q.charge < 0 || q.charge > 1 || q.dribble < 0 || q.dribble > 1) return `${q.char} meter out of range`;
    if (q.ballHands === 'none') continue; if (b.holder !== p.i) return `${q.char} touches a ball he does not hold`;
    if (q.action === 'pickup') continue;
    const c = Math.cos(q.yaw), n = Math.sin(q.yaw), dx = b.pos.x - q.pos.x, dz = b.pos.z - q.pos.z, x = dx * c - dz * n, z = dx * n + dz * c, y = b.pos.y - q.pos.y - p.g.shY;
    for (const side of [-1, 1]) if (q.ballHands === 'both' || q.ballHands === (side > 0 ? 'L' : 'R')) { const d = Math.hypot(x - side * p.g.sx, y, z); if (d > p.g.R + 0.02) return `${q.char} ${q.action} t=${q.t.toFixed(2)} hand ${side > 0 ? 'L' : 'R'} cannot reach: ${(d - p.g.R).toFixed(3)} too far`; }
  }
  return null;
}
export const ALL: CharId[] = ['daddy', 'mommy', 'grandma', 'jeremiah', 'wealth', 'frednard', 'favour', 'bright', 'nathan', 'robert'];

/** A simple person: only sees the public state and only has a pad. Skill 0..1 = how well they time things. */
export function person(id: 0 | 1, skill: number, rnd: () => number) {
  let hold = 0, rel = 0, cd = 0, side = 1, waitJump = 0;
  return (m: SimMatch): PadInput => {
    const s = m.state, me = s.players.find(p => p.human === id)!, atk = me.team === 0 ? 1 : -1, rim = atk * COURT.hoopX, b = s.ball, out = P(); cd -= 1 / 60;
    if (hold > 0) { hold--; rel++; out.shoot = hold > 0; out.turbo = false; return out; }
    const go = (x: number, z: number, turbo = false) => { const dx = x - me.pos.x, dz = z - me.pos.z, d = Math.hypot(dx, dz); if (d > 0.2) { out.mx = Math.abs(dx) > 0.15 ? Math.sign(dx) * Math.min(1, Math.abs(dx) * 2) : 0; out.mz = Math.abs(dz) > 0.15 ? Math.sign(dz) * Math.min(1, Math.abs(dz) * 2) : 0; } out.turbo = turbo; };
    if (b.holder === me.idx) {
      const d = Math.hypot(rim - me.pos.x, me.pos.z), foe = s.players.filter(p => p.team !== me.team).sort((p, q) => Math.hypot(p.pos.x - me.pos.x, p.pos.z - me.pos.z) - Math.hypot(q.pos.x - me.pos.x, q.pos.z - me.pos.z))[0], fd = foe ? Math.hypot(foe.pos.x - me.pos.x, foe.pos.z - me.pos.z) : 9;
      go(rim - atk * 0.5, side * (d > 5 ? 1.5 : 0), d < 7); if (rnd() < 0.01) side = -side;
      if (d < 3.4 && cd <= 0) { out.shoot = true; out.turbo = rnd() < 0.7; hold = 6; cd = 0.6; }
      else if (d < 7.4 && fd > 1.7 && cd <= 0 && rnd() < 0.05) { out.shoot = true; out.turbo = false; hold = Math.round(27 + (1 - skill) * 14 * (rnd() - 0.5) * 2); cd = 0.5; }
      else if (fd < 1.8 && cd <= 0 && rnd() < 0.12) { out.trick = true; out.turbo = rnd() < 0.2; out.mx = atk * 0.5; out.mz = side = rnd() < 0.5 ? 1 : -1; cd = 0.35 + rnd() * 0.5; }
    } else if (b.holder >= 0 && s.players[b.holder].team !== me.team) {
      const h = s.players[b.holder], k = 0.18; go(h.pos.x + (-rim - h.pos.x) * k, h.pos.z * (1 - k), Math.hypot(h.pos.x - me.pos.x, h.pos.z - me.pos.z) > 3); const near = Math.hypot(h.pos.x - me.pos.x, h.pos.z - me.pos.z);
      if ((h.action === 'jumper' || h.action === 'layup' || h.pos.y > 0.2) && near < 2.4) { if (waitJump <= 0) waitJump = 0.14 + (1 - skill) * 0.3 * rnd(); else if ((waitJump -= 1 / 60) <= 0) out.shoot = true; } else { waitJump = 0; if (near < 1.4 && cd <= 0 && rnd() < 0.03) { out.trick = true; cd = 0.6; } }
    } else if (b.holder < 0) { go(b.pos.x + b.vel.x * 0.2, b.pos.z + b.vel.z * 0.2, true); if (b.pos.y > 2.3 && b.pos.y < 3.4 && Math.hypot(b.pos.x - me.pos.x, b.pos.z - me.pos.z) < 1 && rnd() < 0.1) out.shoot = true; }
    return out;
  };
}
/** Plays a whole match and reports the worst waiting times. */
export function play(m: SimMatch, pads: ((m: SimMatch) => PadInput)[], maxSecs = 900) {
  const st = { bad: null as string | null, longScored: 0, longLoose: 0, longCheck: 0, flicker: 0, held: 0, events: {} as Record<string, number>, flips: 0, changes: 0, pts: [0, 0], shortHop: 999 }; const upAt: number[] = []; let loose = 0, hands = '', poss = -1, since = 0;
  for (let i = 0; i < maxSecs * 60 && m.state.phase !== 'over'; i++) {
    const ev = m.step([pads[0]?.(m) ?? NO_INPUT, pads[1]?.(m) ?? NO_INPUT]), s = m.state; st.bad ??= problem(m) && `${problem(m)} @${s.tick}`;
    for (const e of ev) { st.events[e.type] = (st.events[e.type] ?? 0) + 1; if (e.type === 'score') st.pts[e.team] += e.pts; if (e.type === 'jump') upAt[e.idx] = s.tick; if (e.type === 'land') { st.shortHop = Math.min(st.shortHop, s.tick - (upAt[e.idx] ?? s.tick)); upAt[e.idx] = s.tick; } }
    if (s.phase === 'scored') st.longScored = Math.max(st.longScored, s.phaseT); if (s.phase === 'check') st.longCheck = Math.max(st.longCheck, s.phaseT);
    loose = s.phase === 'live' && s.ball.holder < 0 && s.ball.mode === 'loose' ? loose + 1 / 60 : 0; st.longLoose = Math.max(st.longLoose, loose); since += 1 / 60;
    if (s.ball.holder >= 0) { const h = s.players[s.ball.holder]; st.held++; const now = h.ballHands; if (h.action !== 'move' && now !== hands && h.t > 0.02) st.flicker++; hands = now; if (h.team !== poss) { if (s.phase === 'live') { st.changes++; if (since < 0.9) st.flips++; } since = 0; poss = h.team; } }
  }
  return st;
}
