// Everything the simulation needs to know about one body, derived once from the roster and the rig metrics.
import { ROSTER, type CharDef, type CharId } from '../data/roster';
import { jointPositions, metrics } from '../characters/rig';
import { COURT } from '../core/types';
import { clamp, lerp } from './math';

export interface Geo {
  id: CharId; def: CharDef;
  H: number; shY: number; sx: number;      // height, shoulder height, shoulder half width
  R: number;                               // shoulder to palm centre with a straight arm: how far the ball centre may be
  standReach: number; hipY: number; eyeY: number;
  headY: number; headR: number;
  front: number; back: number; side: number;   // rough half depths and half width of the torso
  rad: number;                             // collision circle
  small: number;                           // 0 adult .. 1 baby
  run: number; sprint: number;
  jumperH: number; blockH: number; blockRise: number;   // jump heights and time to the top
}
const cache = new Map<CharId, Geo>();
export function geoOf(id: CharId): Geo {
  let g = cache.get(id); if (g) return g;
  const def = ROSTER[id], b = def.body, j = jointPositions(b), m = metrics(b), H = b.height;
  const back = 0.062 * H * b.bulk, front = back + b.belly * 0.065 * H, R = b.armLen + m.palm;
  const small = clamp((1.75 - H) / 0.95), s = def.stats.speed;
  const relJ = lerp(j.armL[1] + R * 0.95 + 0.36, 2.35, 0.62);          // release height is levelled out between tall and tiny
  g = {
    id, def, H, shY: j.armL[1], sx: j.armL[0], R, standReach: m.standReach, hipY: b.hipY * H, eyeY: m.eyeY,
    headY: H - b.headH * 0.5, headR: b.headH * 0.42, front, back, side: b.hipW * 0.5 + 0.05 * H * b.bulk,
    rad: 0.25 + 0.07 * b.bulk - 0.07 * small, small,
    run: 5.2 * (0.88 + 0.016 * s), sprint: 7.2 * (0.83 + 0.022 * s),
    jumperH: clamp(relJ - (j.armL[1] + R * 0.95), 0.3, 1.3),
    blockH: clamp(COURT.rimY + 0.2 + 0.03 * (def.stats.defense - 7) - 0.22 * small - m.standReach, 0.55, 2.6),
    blockRise: 0.26 + 0.09 * small,
  };
  cache.set(id, g); return g;
}
