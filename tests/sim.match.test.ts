// Whole matches: nothing breaks, nothing hangs, and the same seed gives the same game.
import { describe, expect, it, vi } from 'vitest';
import { COURT, NO_INPUT, type MatchConfig } from '../src/core/types';
import { createMatch } from '../src/sim/index';
import { newFree, stepFree } from '../src/sim/ballPhysics';
import { ALL, cfg, live, person, place, play, run } from './sim.kit';
import { Rng } from '../src/sim/rng';

vi.setConfig({ testTimeout: 90000 });
const team = (n: number, k: number) => Array.from({ length: n }, (_, i) => ALL[(k + i * 3) % 10]);
const bots = (n: number, seed: number, o: Partial<MatchConfig> = {}) => cfg({ teams: [team(n, seed), team(n, seed * 3 + 4)], humans: [], seed, shotClock: 24, ...o });
const rnd = (seed: number) => { const r = new Rng(seed); return () => r.next(); };

describe('bot matches', () => {
  for (const [n, level] of [[1, 'baller'], [1, 'rookie'], [2, 'legend'], [3, 'baller']] as const) it(`${n} on ${n} ${level}: sound on every tick, always finishes, score adds up`, () => {
    for (let seed = 1; seed <= (n === 3 ? 3 : 5); seed++) {
      const m = createMatch(bots(n, seed, { difficulty: level, scoreTo: 15 })), r = play(m, []); expect(r.bad).toBeNull(); expect(m.state.phase).toBe('over');
      expect(r.longScored).toBeLessThan(3.5); expect(r.longCheck).toBeLessThan(3.5); expect(r.longLoose).toBeLessThan(4); expect(r.shortHop, 'ticks from jump to land').toBeGreaterThan(6); expect(r.flips / Math.max(1, r.changes)).toBeLessThan(0.2);
      expect(r.pts).toEqual(m.state.score); for (const t of [0, 1]) expect(m.state.players.reduce((a, p) => a + (p.team === t ? m.state.stats[p.idx].pts : 0), 0)).toBe(m.state.score[t]);
      expect(Math.max(...m.state.score)).toBeGreaterThanOrEqual(15); expect(m.state.winner).toBe(m.state.score[0] > m.state.score[1] ? 0 : 1); expect(m.state.players[m.state.mvp].team).toBe(m.state.winner);
      for (const s of m.state.stats) { expect(s.fgm).toBeLessThanOrEqual(s.fga); expect(s.dunks + s.threes).toBeLessThanOrEqual(s.fgm); }
      run(m, 240); expect(m.state.players.every(p => p.action === (p.team === m.state.winner ? 'victory' : 'defeat'))).toBe(true);
    }
  });
  it('is deterministic, and different seeds differ', () => {
    const sig = (seed: number) => { const m = createMatch(bots(2, seed)); let h = 0; for (let i = 0; i < 3600; i++) { m.step([NO_INPUT, NO_INPUT]); const b = m.state.ball.pos; h = (h * 31 + Math.round((b.x + b.y * 7 + b.z * 13) * 1e6)) | 0; } return h + JSON.stringify(m.state.score); };
    expect(sig(5)).toBe(sig(5)); expect(sig(5)).not.toBe(sig(6));
  });
  it('a shot clock violation gives the ball to the other side', () => {
    const m = createMatch(cfg({ shotClock: 5, teams: [['daddy'], ['mommy']] })); let who = -1, saw = false;
    for (let i = 0; i < 900 && !saw; i++) for (const e of m.step([NO_INPUT, NO_INPUT])) if (e.type === 'whistle' && e.why === 'shotclock') { saw = true; } else if (!saw) who = m.state.possession;
    expect(saw).toBe(true); for (let i = 0; i < 300 && m.state.phase !== 'live'; i++) m.step([NO_INPUT, NO_INPUT]); expect(m.state.phase).toBe('live'); expect(m.state.possession).toBe(1 - who);
  });
});

describe('loose balls', () => {
  it('never come to rest where nobody can reach them', () => {
    const late: string[] = [];
    for (const x of [-14.4, -13.6, 0, 7, 13.6, 14.4]) for (const z of [-8.9, -8.2, 0, 8.2, 8.9]) for (const v of [0, 1.8, -1.8]) {
      const b = newFree(); Object.assign(b, { x, y: 0.12, z, vx: v, vz: -v }); let t = 0; const out = () => Math.abs(b.x) > COURT.length / 2 + COURT.playPad + 0.5 || Math.abs(b.z) > COURT.width / 2 + COURT.playPad + 0.5;
      while (t < 6 && out()) { stepFree(b, 1 / 60); t += 1 / 60; } if (t > 1.6) late.push(`${x},${z} v${v}: ${t.toFixed(1)}s`);
    }
    expect(late).toEqual([]);
  });
  it('two people who chase one get it back in play at once', () => {
    for (const [x, z] of [[-14.2, 7], [14.3, -8.8], [2, 8.9]]) {
      const m = live(), w = m.world; w.s.ball.holder = -1; w.s.ball.mode = 'loose'; Object.assign(w.free, { x, y: 0.12, z, vx: 0, vy: 0, vz: 0 }); place(m, 0, Math.sign(x) * 11, Math.sign(z) * 5); place(m, 1, Math.sign(x) * 9, Math.sign(z) * 5);
      const a = person(0, 0.7, rnd(1)), b = person(1, 0.7, rnd(2)); let n = 0; while (m.state.ball.holder < 0 && n < 600) { m.step([a(m), b(m)]); n++; } expect(n / 60).toBeLessThan(2);
    }
  });
});

describe('people', () => {
  it('two humans, 1 on 1, no bots: the default mode flows', () => {
    let secs = 0; const N = 5, tot: Record<string, number> = {};
    for (let seed = 1; seed <= N; seed++) {
      const m = createMatch(cfg({ seed, teams: [[ALL[seed % 10]], [ALL[(seed * 7 + 3) % 10]]] })), r = play(m, [person(0, 0.7, rnd(seed)), person(1, 0.7, rnd(seed + 99))]);
      expect(r.bad).toBeNull(); expect(m.state.phase).toBe('over'); expect(Math.min(...m.state.score)).toBeGreaterThan(1); expect(r.longScored).toBeLessThan(3.5); expect(r.longLoose).toBeLessThan(6); expect(r.shortHop).toBeGreaterThan(6); secs += m.state.time; for (const k in r.events) tot[k] = (tot[k] ?? 0) + r.events[k] / N;
    }
    expect(secs / N).toBeGreaterThan(100); expect(secs / N).toBeLessThan(400); for (const k of ['dunk', 'block', 'trick', 'rebound', 'steal']) expect(tot[k] ?? 0, k).toBeGreaterThan(0.3);
  });
  it('co-op, solo and 3 on 3 with people on both sides', () => {
    const setups: Partial<MatchConfig>[] = [
      { teams: [team(2, 0), team(2, 5)], humans: [{ id: 0, team: 0 }, { id: 1, team: 0 }] }, { teams: [team(1, 2), team(1, 6)], humans: [{ id: 0, team: 0 }] }, { teams: [team(1, 2), team(1, 6)], humans: [{ id: 1, team: 1 }] },
      { teams: [team(3, 1), team(3, 2)], humans: [{ id: 0, team: 0 }, { id: 1, team: 1 }] }, { teams: [team(3, 1), team(3, 2)], humans: [{ id: 0, team: 1 }, { id: 1, team: 1 }] }];
    for (const [i, o] of setups.entries()) {
      const m = createMatch(cfg({ ...o, seed: i + 1, scoreTo: 11, shotClock: 24 })), r = play(m, [person(0, 0.7, rnd(i)), person(1, 0.7, rnd(i + 50))].map((f, id) => (o.humans!.some(h => h.id === id) ? f : () => NO_INPUT))); expect(r.bad).toBeNull(); expect(r.shortHop).toBeGreaterThan(6); expect(m.state.phase).toBe('over');
      expect(m.state.players.filter(p => p.human !== null).length).toBe(o.humans!.length);
    }
  });
  it('nobody touching the pads never breaks anything', () => { const m = createMatch(cfg({ shotClock: 24 })), r = play(m, [], 120); expect(r.bad).toBeNull(); expect(r.longScored).toBeLessThan(3.5); });
  it('standing still for a long time is not a jump', () => { const m = live(), log = run(m, 1300); expect(log.filter(e => e.type === 'jump' || e.type === 'land')).toEqual([]); });
});

describe('practice', () => {
  for (const [name, o] of [['alone against the sparring bot', { humans: [{ id: 0, team: 0 }] }], ['two people', { humans: [{ id: 0, team: 0 }, { id: 1, team: 1 }] }], ['two people sharing a side', { teams: [team(2, 0), team(2, 5)], humans: [{ id: 0, team: 0 }, { id: 1, team: 0 }] }], ['no opponent at all', { teams: [['robert'], []], humans: [{ id: 0, team: 0 }] }]] as [string, Partial<MatchConfig>][]) it(`${name}: never ends, the ball keeps coming back`, () => {
    const m = createMatch(cfg({ ...o, practice: true, scoreTo: 5, shotClock: 24, seed: 4 })), a = person(0, 0.7, rnd(1)), b = person(1, 0.7, rnd(2)), two = o.humans!.length > 1; let away = 0, worst = 0, full = 0; const secs = 100;
    const r = play(m, [mm => { const h = mm.state.ball.holder; away = h >= 0 && mm.state.players[h].human !== null ? 0 : away + 1 / 60; worst = Math.max(worst, away); if (mm.state.hype[0] >= 1) full++; return a(mm); }, two ? b : () => NO_INPUT], secs);
    expect(r.bad).toBeNull(); expect(m.state.phase).not.toBe('over'); expect(m.state.time).toBeGreaterThan(secs - 1); expect(m.state.score[0] + m.state.score[1]).toBeGreaterThan(20); expect(worst).toBeLessThan(8); expect(r.events.gameOver ?? 0).toBe(0); expect(r.events.hypeFull ?? 0).toBeGreaterThan(0); expect(m.state.winner).toBeNull();
    if (r.events.whistle) expect(m.state.shotClock).toBeGreaterThanOrEqual(0);
  });
});
