// The whole game as a deterministic 60 Hz simulation. No clock, no DOM, no Math.random: same config and inputs, same match.
import type { Match } from '../core/api';
import type { GameEvent, MatchConfig, PadInput } from '../core/types';
import { scout, think } from './ai';
import { pickups, updateFree, updateHeld } from './ball';
import { DT, hyp } from './math';
import { act, blocks, collide, move, readPad } from './players';
import { begin, phases, referee, scripted } from './rules';
import { updateShooter } from './shots';
import { createWorld, HIST, holder, kindOf, rimX, type Pl, type World } from './world';

/** Match plus the internals tests and debug views look at. */
export interface SimMatch extends Match { readonly world: World }

export function createMatch(cfg: MatchConfig): SimMatch {
  const w = createWorld(cfg); begin(w); expressions(w);
  return { cfg, state: w.s, world: w, step: inputs => step(w, inputs) };
}

function step(w: World, inputs: [PadInput, PadInput]): GameEvent[] {
  const S = w.s, ps = w.ps, n = ps.length; w.ev = []; S.tick++; S.time = S.tick * DT;
  const live = S.phase === 'live', free = live || (w.practice && S.phase === 'scored');
  if (live) scout(w); else scripted(w);
  for (const p of ps) {
    const h = p.s.human;
    if (h !== null && free) {
      const a = inputs[h], q = p.pad; p.auto = false; q.mx = num(a.mx); q.mz = num(a.mz); q.shoot = !!a.shoot; q.pass = !!a.pass; q.trick = !!a.trick; q.turbo = !!a.turbo; q.passTo = -1; q.trickId = null; q.trickSide = 0;
    } else if (live) { p.auto = false; think(w, p); }
    readPad(p);
  }
  // alternate the order so that no seat has an advantage
  for (let k = 0; k < n; k++) { const p = ps[S.tick & 1 ? k : n - 1 - k]; act(w, p); updateShooter(w, p); }
  for (let k = 0; k < n; k++) move(w, ps[S.tick & 1 ? k : n - 1 - k]);
  collide(w);
  let flags = 0; const h = holder(w);
  for (const p of ps) if (p !== h) { p.s.ballHands = 'none'; p.s.dribble = 0; }
  if (h) updateHeld(w, h); else flags = updateFree(w);
  if (S.phase === 'live') blocks(w);
  referee(w, flags); pickups(w); phases(w, flags); expressions(w);
  const i = S.tick % HIST; for (const p of ps) { p.histX[i] = p.s.pos.x; p.histZ[i] = p.s.pos.z; }
  return w.ev;
}
const num = (v: number) => (v > 1 ? 1 : v < -1 ? -1 : v || 0);

/** Eyes and mood. */
function expressions(w: World) {
  const S = w.s, b = S.ball, h = holder(w);
  for (const p of w.ps) {
    const s = p.s, l = s.look, mine = h === p; let x = b.pos.x, y = b.pos.y, z = b.pos.z;
    if (mine) { if (kindOf(p) === 'shot' || kindOf(p) === 'dunk' || distToRim(p) < 8) { x = rimX(p); y = 3.05; z = 0; } else { x = s.pos.x + Math.sin(s.yaw) * 5; y = p.g.eyeY; z = s.pos.z + Math.cos(s.yaw) * 5; } }
    else if (h && h.s.team !== s.team && Math.abs(h.s.pos.x - s.pos.x) < 3) { x = h.s.pos.x; y = h.s.pos.y + h.g.H * 0.75; z = h.s.pos.z; }
    l.x += (x - l.x) * 0.2; l.y += (y - l.y) * 0.2; l.z += (z - l.z) * 0.2;
    const won = S.phase === 'over' ? S.winner === s.team : S.phase === 'scored' ? S.possession !== s.team : null;
    s.mood = won === true ? 'hype' : won === false ? 'sad' : w.fire[p.i] || S.hype[s.team] >= 1 ? 'hype' : mine || s.action === 'defend' || kindOf(p) === 'defense' ? 'focus' : 'calm';
  }
}
const distToRim = (p: Pl) => hyp(rimX(p) - p.s.pos.x, p.s.pos.z);
