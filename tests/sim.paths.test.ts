import { describe, expect, it } from 'vitest';
import { CHAR_IDS } from '../src/data/roster';
import { MOVES, DUNKS, TRICKS_BASIC, TRICKS_SHOW, type ActionId } from '../src/data/moves';
import { geoOf } from '../src/sim/geo';
import { actionPath, dribblePath, dribblePeriod, type PathOut } from '../src/sim/ballPaths';
import { COURT } from '../src/core/types';

const mk = (): PathOut => ({ x: 0, y: 0, z: 0, hands: 'none' });
const reachErr = (id: any, o: PathOut) => {
  const g = geoOf(id); let e = 0;
  for (const s of [-1, 1]) { if (o.hands === 'none' || o.hands === (s < 0 ? 'L' : 'R')) continue; e = Math.max(e, Math.hypot(o.x - s * g.sx, o.y - g.shY, o.z) - g.R); }
  return e;
};
const acts: [ActionId, number][] = [...TRICKS_BASIC, ...TRICKS_SHOW, ...DUNKS, 'layup', 'jumper', 'pass', 'passOop', 'rebound', 'catch', 'holdBall'].map(a => [a as ActionId, 0]);
acts.push(['hesi', 1], ['signature', 0], ['signature', 1]);

describe('ball paths', () => {
  it('stay within reach of the touching hands, clear of the head, above the floor and smooth', () => {
    const bad: string[] = [];
    for (const id of CHAR_IDS) for (const [a, v] of acts) for (const hand of ['L', 'R'] as const) {
      const end = MOVES[a].kind === 'dunk' ? MOVES[a].key! : Math.min(MOVES[a].dur, 1), p = mk(), q = mk(), n = 240;
      let worst = 0, clip = 0, jump = 0, vx = 0, vz = 0;
      for (let i = 0; i <= n; i++) {
        actionPath(geoOf(id), a, v, (i / n) * end, hand, hand === 'R' ? 1 : -1, p);
        worst = Math.max(worst, reachErr(id, p)); { const g = geoOf(id); clip = Math.max(clip, g.headR + COURT.ballR - Math.hypot(p.x, p.y - g.headY, p.z)); } if (p.y < COURT.ballR - 1e-6) bad.push(`${id} ${a} under the floor`);
        if (i) { const nx = (p.x - q.x) / (end / n), nz = (p.z - q.z) / (end / n); if (i > 1) jump = Math.max(jump, Math.hypot(nx - vx, nz - vz)); vx = nx; vz = nz; }
        Object.assign(q, p);
      }
      if (worst > 0.004) bad.push(`${id} ${a}${v} reach +${worst.toFixed(3)}`);
      if (clip > 0.012) bad.push(`${id} ${a}${v} ball ${clip.toFixed(3)} inside the head`);
      if (jump > 1.6) bad.push(`${id} ${a}${v} velocity jump ${jump.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });
  it('dribble is reachable, continuous and quick for everyone', () => {
    const bad: string[] = [];
    for (const id of CHAR_IDS) for (const fwd of [0, 0.5, 1]) for (const low of [0, 0.5, 1]) for (const side of [-1, 1]) {
      const g = geoOf(id), p = mk(); let prev = 0;
      const T = dribblePeriod(g, fwd, low); expect(T).toBeGreaterThan(0.24); expect(T).toBeLessThan(0.7);
      for (let i = 0; i <= 400; i++) {
        dribblePath(g, side, i / 400, fwd, low, p); const e = reachErr(id, p);
        if (e > 0.004) { bad.push(`${id} ${fwd}/${low} ph${i / 400} +${e.toFixed(3)}`); break; }
        if (i && Math.abs(p.y - prev) > 0.03) { bad.push(`${id} jump at ${i / 400} ${Math.abs(p.y - prev).toFixed(3)}`); break; }
        prev = p.y;
      }
      dribblePath(g, side, 0.5, fwd, low, p); expect(p.y).toBeCloseTo(COURT.ballR, 3);
    }
    expect(bad).toEqual([]);
  });
});
