// The padded pole behind each hoop, at x = +-POLE_X, z = 0 (see `px` in src/courts/hoop.ts). Round for players, ball and bots alike.
import { COURT } from '../core/types';
import { hyp } from './math';

export const POLE_X = 13.2, POLE_R = 0.3;                              // players keep a little air between body and padding
export const PAD_R = 0.194, PAD_TOP = 2.06, PIPE_R = 0.085, PIPE_TOP = 3.3;   // what the ball bounces off
const EDGE = COURT.length / 2 + COURT.playPad;
interface V { x: number; z: number }

/** Moves a body of radius `rad` out of the pole and turns its speed along the padding. (wx, wz) is the speed it is trying for: running into
 *  the pole is a slide, not a stop. */
export function poleSlide(o: V, v: V, rad: number, wx = 0, wz = 0) {
  const g = o.x > 0 ? 1 : -1, dx = o.x - g * POLE_X, R = POLE_R + rad; if (dx * g < -R || Math.abs(o.z) >= R) return;
  const d = hyp(dx, o.z); if (d >= R) return;
  const nx = d > 0.01 ? dx / d : -g, nz = d > 0.01 ? o.z / d : 0, into = -(v.x * nx + v.z * nz); o.x += nx * (R - d); o.z += nz * (R - d);
  if (into <= 0) return;
  const tx = -nz, tz = nx, along = v.x * tx + v.z * tz, want = wx * tx + wz * tz, wish = hyp(wx, wz), past = wz * o.z < 0 && Math.abs(wz) > 0.35 * wish;
  const side = past ? (tx * g < 0 ? 1 : -1) : Math.abs(want) > 0.03 * wish ? Math.sign(want) : o.z * tz >= 0 ? 1 : -1;   // behind it is the edge of the floor: past the pole is always round the front
  const k = wx * nx + wz * nz < 0 ? Math.max(along * side, Math.min(0.6 * wish, Math.abs(along) + 1)) * side : along; v.x = tx * k; v.z = tz * k;
}

const at: V = { x: 0, z: 0 };
/** Where to walk to get to (x, z): the point itself, the nearest spot a body fits, or a point in front of the pole when that is in the way. */
export function around(p: V, rad: number, x: number, z: number): V {
  at.x = x; at.z = z; if (Math.abs(x) < 11.5 && Math.abs(p.x) < 11.5) return at;
  const g = (Math.abs(x) > Math.abs(p.x) ? x : p.x) > 0 ? 1 : -1, R = POLE_R + rad, cx = g * POLE_X, ex = Math.max(-EDGE, Math.min(EDGE, x));
  if (hyp(ex - cx, z) < R + 0.04) { at.x = g * EDGE; at.z = (z || p.z || 1) > 0 ? R : -R; } else if (Math.abs(z) < R && Math.abs(x) > EDGE) at.x = ex;
  const sx = at.x - p.x, sz = at.z - p.z, l2 = sx * sx + sz * sz; if (l2 < 0.01) return at;
  const t = ((cx - p.x) * sx - p.z * sz) / l2; if (t <= 0 || t >= 1) return at;
  if (hyp(p.x + sx * t - cx, p.z + sz * t) < R - 0.06 && at.z * p.z < 0) { at.x = g * (POLE_X - R - 0.12); at.z = 0; }
  return at;
}
