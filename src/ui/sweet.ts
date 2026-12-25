// The bright zone of the shot meter, asked from the simulation itself, so what is drawn is what gets judged.
import type { MatchState } from '../core/types';
import { ROSTER } from '../data/roster';
import { contestOn, sweetHalf } from '../sim/shots';
import type { Pl, World } from '../sim/world';

/** Centre of the zone: SWEET in sim/shots.ts, which does not export it. */
export const SWEET = 0.92;
const TYPICAL = 0.06;
/** Rebuilds, from the public match state, the few simulation fields those two functions read. Allocates once per match. */
export class SweetSpot {
  private ps: { i: number; s: MatchState['players'][number]; st: unknown; atk: number; air: boolean; handsUp: boolean }[] = []; private fire: boolean[] = [];
  half(m: MatchState, idx: number): number {
    const { ps, fire } = this; ps.length = fire.length = m.players.length;
    for (let i = 0; i < ps.length; i++) {
      const s = m.players[i], p = ps[i] ??= { i, s, st: null, atk: 1, air: false, handsUp: false };
      p.s = s; p.st = ROSTER[s.char].stats; p.atk = s.team === 0 ? 1 : -1; p.air = s.pos.y > 0; p.handsUp = s.action === 'defend' && s.variant === 1; fire[i] = (m.streak[i] ?? 0) >= 3;
    }
    const w = this as unknown as World, me = ps[idx] as unknown as Pl, v = sweetHalf(w, me, contestOn(w, me));
    return v > 0 && v < 0.2 ? v : TYPICAL;
  }
}
