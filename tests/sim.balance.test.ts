// Numbers behind the feel. Prints a short report; bounds are wide enough for luck, tight enough to catch a broken tune.
import { afterAll, describe, expect, it, vi } from 'vitest';
import { NO_INPUT, type Difficulty, type GameEvent } from '../src/core/types';
import { createMatch } from '../src/sim/index';
import { ALL, cfg } from './sim.kit';

vi.setConfig({ testTimeout: 120000 });
const LEVEL = { rookie: 0, baller: 1, legend: 2 }, report: string[] = [];
function series(size: number, a: Difficulty, b: Difficulty, games: number, to = 21) {
  const r = { wins: [0, 0], secs: 0, fga: 0, fgm: 0, dunks: 0, stl: 0, blk: 0, reb: 0, threes: 0, ankles: 0, sig: 0, shots3: 0, tricks: 0, ms: 0, ticks: 0 };
  for (let g = 0; g < games; g++) {
    // both sides get the same bodies over a pair of games, so only the level differs
    const x = Array.from({ length: size }, (_, i) => ALL[(g - (g % 2) + i * 3) % 10]), y = Array.from({ length: size }, (_, i) => ALL[(g - (g % 2) + 5 + i * 3) % 10]);
    const m = createMatch(cfg({ teams: g % 2 ? [y, x] : [x, y], humans: [], scoreTo: to, shotClock: 24, seed: 11 + g * 7 })); m.world.levels = [LEVEL[a], LEVEL[b]]; const on = (e: GameEvent) => { if (e.type === 'score' && e.signature) r.sig++; if (e.type === 'release' && e.three) r.shots3++; };
    const t0 = performance.now(); while (m.state.phase !== 'over' && m.state.time < 900) for (const e of m.step([NO_INPUT, NO_INPUT])) on(e); r.ms += performance.now() - t0; r.ticks += m.state.tick;
    r.wins[m.state.winner!]++; r.secs += m.state.time / games; for (const s of m.state.stats) { r.fga += s.fga; r.fgm += s.fgm; r.dunks += s.dunks / games; r.stl += s.stl / games; r.blk += s.blk / games; r.reb += s.reb / games; r.threes += s.threes; r.ankles += s.ankles / games; r.tricks += s.tricks / games; }
  }
  const f = (v: number) => v.toFixed(1); report.push(`${size}v${size} ${a} v ${b}: ${r.wins.join('-')}, ${r.secs.toFixed(0)}s, FG ${(100 * r.fgm / r.fga).toFixed(0)}% (3P ${(100 * r.threes / Math.max(1, r.shots3)).toFixed(0)}%), per game: dunks ${f(r.dunks)} blocks ${f(r.blk)} steals ${f(r.stl)} rebounds ${f(r.reb)} ankles ${f(r.ankles)} tricks ${f(r.tricks)} signatures ${f(r.sig / games)}, ${(r.ms / r.ticks).toFixed(3)} ms/step`);
  return { ...r, fg: r.fgm / r.fga };
}
afterAll(() => console.log(report.join('\n')));

describe('balance', () => {
  it('1 on 1 between equals: fair, 40-62% shooting, a bit of everything, 2.5 to 5 minutes to 21', () => {
    const r = series(1, 'baller', 'baller', 16); expect(Math.min(...r.wins)).toBeGreaterThanOrEqual(4); expect(r.secs).toBeGreaterThan(150); expect(r.secs).toBeLessThan(300); expect(r.fg).toBeGreaterThan(0.4); expect(r.fg).toBeLessThan(0.62);
    expect(r.dunks).toBeGreaterThan(3); expect(r.dunks).toBeLessThan(13); expect(r.blk).toBeGreaterThan(1); expect(r.blk).toBeLessThan(8); expect(r.stl).toBeGreaterThan(0.5); expect(r.stl).toBeLessThan(6);
  });
  it('levels matter: legend beats rookie', () => { expect(series(1, 'legend', 'rookie', 12, 15).wins[0]).toBeGreaterThanOrEqual(10); expect(series(3, 'legend', 'rookie', 8, 15).wins[0]).toBeGreaterThanOrEqual(7); });
  it('3 on 3 between equals', () => { const r = series(3, 'baller', 'baller', 6); expect(r.fg).toBeGreaterThan(0.36); expect(r.fg).toBeLessThan(0.62); expect(r.dunks).toBeGreaterThan(3); expect(r.stl).toBeLessThan(12); expect(r.secs).toBeLessThan(360); });
  it('a step is cheap', () => {   // best of several runs: other programs may be busy
    const m = createMatch(cfg({ teams: [ALL.slice(0, 3), ALL.slice(3, 6)], humans: [], scoreTo: 99, seed: 3 })); let best = 9; for (let i = 0; i < 1500; i++) m.step([NO_INPUT, NO_INPUT]);
    for (let k = 0; k < 6; k++) { const c = process.cpuUsage(); for (let i = 0; i < 1500; i++) m.step([NO_INPUT, NO_INPUT]); const d = process.cpuUsage(c); best = Math.min(best, (d.user + d.system) / 1500000); }
    report.push(`six players: ${best.toFixed(3)} ms CPU per step`); expect(best).toBeLessThan(0.5);   // 3% of a 60 Hz frame. A laptop throttled to 30% clock measures about 0.17
  });
});
