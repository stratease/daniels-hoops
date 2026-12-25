import { describe, expect, it } from 'vitest';
import type { MatchConfig, PadInput } from '../src/core/types';
import { createMatch } from '../src/sim';
import { chargeAt, contestOn, sweetHalf } from '../src/sim/shots';
import { SWEET, SweetSpot } from '../src/ui/sweet';

const cfg = (seed: number): MatchConfig => ({ teams: [['daddy', 'favour'], ['jeremiah', 'grandma']], humans: [{ id: 0, team: 0 }, { id: 1, team: 1 }], scoreTo: 99, shotClock: 24, difficulty: 'baller', seed });
const idle = (): PadInput => ({ mx: 0, mz: 0, shoot: false, pass: false, trick: false, turbo: false } as PadInput);

/** Two people wander about, shoot with random timing, and put their hands up without the ball. */
function play(seed: number, ticks: number, each: (m: ReturnType<typeof createMatch>, events: any[], judged: number[], half: number[]) => void) {
  const m = createMatch(cfg(seed)), spot = new SweetSpot(), pads: [PadInput, PadInput] = [idle(), idle()], hold = [0, 0]; let r = seed * 7919 + 1; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < ticks; t++) {
    pads.forEach((p, k) => { if (t % 40 === k * 9) { p.mx = (k ? -1 : 1) * (rnd() * 1.6 - 0.5); p.mz = rnd() * 2 - 1; } if (hold[k] > 0) hold[k]--; else if (rnd() < 0.03) hold[k] = 12 + Math.floor(rnd() * 30); p.shoot = hold[k] > 0; p.pass = !p.shoot && t % 200 > 120; });
    // What the verdict will use: the clock has already moved on for a button still down; the charge is frozen once it is up.
    const judged = m.world.ps.map(p => p.shot?.held ? chargeAt(p.s.t) : p.s.charge), half = m.state.players.map(p => spot.half(m.state, p.idx)); each(m, m.step(pads), judged, half);
  }
}
describe('shot meter', () => {
  it('draws the same zone the simulation uses, for every player on every tick', () => {
    const spot = new SweetSpot(); let worst = 0, off = 0, all = 0; const seen = new Set<number>();
    for (const seed of [3, 11]) play(seed, 2500, m => { for (const p of m.world.ps) { const d = Math.abs(spot.half(m.state, p.i) - sweetHalf(m.world, p, contestOn(m.world, p))); all++; if (d > 1e-9) off++; worst = Math.max(worst, d); if (p.s.charge > 0) seen.add(Math.round(spot.half(m.state, p.i) * 200)); } });
    // The public state cannot tell raised hands apart for a few ticks between actions; the bar is drawn in steps of 0.005.
    expect(worst).toBeLessThan(0.005); expect(off / all).toBeLessThan(0.005); expect(seen.size).toBeGreaterThan(3);
  }, 30000);
  it('a release inside the drawn zone is perfect and one outside is not', () => {
    let inside = 0, outside = 0; const wrong: string[] = [];
    for (let seed = 1; seed <= 6; seed++) play(seed, 2500, (_m, ev, judged, half) => { for (const e of ev) if (e.type === 'release' && !e.signature && judged[e.idx] > 0.5) {
      const c = judged[e.idx], gap = Math.abs(c - SWEET) - half[e.idx]; if (Math.abs(gap) < 0.004) continue;
      if (gap < 0) inside++; else outside++; if ((e.quality === 'perfect') !== gap < 0) wrong.push(`${c.toFixed(3)} half ${half[e.idx].toFixed(3)} ${e.quality}`);
    } });
    expect(wrong).toEqual([]); expect(inside).toBeGreaterThan(10); expect(outside).toBeGreaterThan(10);
  }, 30000);
});
