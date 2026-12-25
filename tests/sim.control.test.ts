// A scripted human: every button does what it says, for everybody.
import { describe, expect, it, vi } from 'vitest';
import type { GameEvent } from '../src/core/types';
import { COURT, NO_INPUT } from '../src/core/types';
import { TRICKS_SHOW } from '../src/data/moves';
import { ALL, find, live, P, place, problem, run } from './sim.kit';
import type { SimMatch } from '../src/sim/index';
import { distRim } from '../src/sim/world';
import { POLE_X } from '../src/sim/pole';

vi.setConfig({ testTimeout: 60000 });
const speed = (m: SimMatch, i = 0) => Math.hypot(m.state.players[i].vel.x, m.state.players[i].vel.z);
/** Presses SHOOT for `ticks` ticks from x (rim at 10.6) and reports what happened. */
function jumper(seed: number, char: (typeof ALL)[number], x: number, ticks: number, foe = -8) {
  const m = live({ seed, teams: [[char], ['wealth']] }); place(m, 1, foe, 0); place(m, 0, x, 1); run(m, 3);
  const log = run(m, ticks, P({ shoot: true })); run(m, 150, NO_INPUT, NO_INPUT, log);
  return { made: log.some(e => e.type === 'score' && e.idx === 0), q: find(log, 'release')?.quality, log };
}

describe('moving', () => {
  it('reaches top speed at once, stops crisply, sprints faster', () => {
    for (const c of ALL) {
      const m = live({ teams: [[c], ['wealth']] }); place(m, 0, -9, 2); place(m, 1, 9, -5); run(m, 14, P({ mx: 1 })); const v = speed(m); expect(v).toBeGreaterThan(4.3);
      run(m, 45, P({ mx: 1, turbo: true })); const t = speed(m); expect(t).toBeGreaterThan(v * 1.2); expect(t).toBeLessThan(7.9);
      run(m, 14); expect(speed(m)).toBeLessThan(0.6);
    }
  });
  it('turns to face where it runs and never leaves the court', () => {
    const m = live(); place(m, 0, 0, 0); run(m, 30, P({ mz: -1 })); expect(Math.cos(m.state.players[0].yaw)).toBeLessThan(-0.95);
    run(m, 400, P({ mx: 1, mz: 1, turbo: true })); expect(problem(m)).toBeNull(); expect(m.state.players[0].pos.x).toBeLessThanOrEqual(COURT.length / 2 + COURT.playPad);
  });
  it('turbo drains and comes back', () => {
    const m = live(); place(m, 0, -10, 3); run(m, 100, P({ mx: 1, turbo: true })); const t = m.state.players[0].turbo; expect(t).toBeLessThan(0.7); run(m, 120); expect(m.state.players[0].turbo).toBeGreaterThan(t + 0.2);
  });
});

describe('shooting', () => {
  it('rewards timing: perfect > 92%, bad < 45%, a tap is decent', () => {
    let perfect = 0, bad = 0, tap = 0, n = 0;
    for (const [k, c] of ALL.entries()) for (let i = 0; i < 14; i++) {
      n++; const s = i + k * 97; const a = jumper(s * 7 + 1, c, 5.6, 28); expect(a.q).toBe('perfect'); if (a.made) perfect++;
      const b = jumper(s * 7 + 2, c, 5.6, s % 2 ? 14 : 60); expect(['early', 'late']).toContain(b.q); if (b.made) bad++;
      if (jumper(s * 7 + 3, c, 5.6, 3).made) tap++;
    }
    expect(perfect / n).toBeGreaterThan(0.92); expect(bad / n).toBeLessThan(0.45); expect(bad / n).toBeGreaterThan(0.05); expect(tap / n).toBeGreaterThan(0.35); expect(tap / n).toBeLessThan(0.75);
  });
  it('a defender in your face matters', () => {
    let made = 0; for (let s = 0; s < 60; s++) if (jumper(s * 3 + 5, 'mommy', 5.6, 28, 6.75).made) made++;
    expect(made / 60).toBeLessThan(0.88); expect(made / 60).toBeGreaterThan(0.45);
  });
  it('counts 3 from outside and 2 from inside', () => {
    for (let s = 1; s < 40; s++) { const r = jumper(s, 'grandma', 3.3, 28); if (!r.made) continue; expect(find(r.log, 'score')!.pts).toBe(3); break; }
    for (let s = 1; s < 40; s++) { const r = jumper(s, 'grandma', 6, 28); if (!r.made) continue; expect(find(r.log, 'score')!.pts).toBe(2); break; }
  });
  it('the meter rises from 0 to 1 while held and clears afterwards', () => {
    const m = live(); place(m, 0, 5, 0); place(m, 1, -8, 0); run(m, 2); let last = 0; for (let i = 0; i < 25; i++) { run(m, 1, P({ shoot: true })); const c = m.state.players[0].charge; expect(c).toBeGreaterThanOrEqual(last); last = c; }
    expect(last).toBeGreaterThan(0.8); run(m, 10); expect(m.state.players[0].charge).toBe(0);
  });
});

describe('at the rim', () => {
  it('everybody can dunk, and the ball goes through the middle', () => {
    for (const c of ALL) for (const z of [0, 2, -2.4]) {
      const m = live({ teams: [[c], ['wealth']], seed: 3 }); place(m, 1, -8, 0); place(m, 0, z ? 7.1 : 6.6, z, 6); run(m, 6, P({ mx: 1, mz: -z * 0.2, turbo: true }));
      const log: GameEvent[] = []; let at: number[] | null = null, bad: string | null = null;
      for (let i = 0; i < 120; i++) { const ev = m.step([P({ mx: 1, turbo: true, shoot: true }), NO_INPUT]); log.push(...ev); bad ??= problem(m); if (ev.some(e => e.type === 'dunk')) at = [m.state.ball.pos.x, m.state.ball.pos.y, m.state.ball.pos.z]; }
      expect(bad).toBeNull(); expect(find(log, 'dunkStart'), `${c} dunkStart`).toBeTruthy(); expect(at, `${c} dunk`).toBeTruthy(); expect(Math.hypot(at![0] - COURT.hoopX, at![2])).toBeLessThan(0.16); expect(Math.abs(at![1] - COURT.rimY)).toBeLessThan(0.3);
      expect(find(log, 'score')).toMatchObject({ idx: 0, pts: 2, how: 'dunk' });
    }
  });
  it('close shots without turbo are layups (or a lucky dunk) and mostly go in', () => {
    let made = 0, lay = 0; for (let s = 0; s < 40; s++) { const m = live({ seed: s + 1 }); place(m, 1, -8, 0); place(m, 0, 8.6, 1.2); run(m, 4); const log = run(m, 20, P({ shoot: true })); run(m, 130, NO_INPUT, NO_INPUT, log); if (find(log, 'score')) made++; if (m.state.stats[0].fga && !log.some(e => e.type === 'dunk')) lay++; }
    expect(made / 40).toBeGreaterThan(0.85); expect(lay).toBeGreaterThan(25);
  });
  it('from behind the board the shot still comes round to the front', () => {
    const m = live(); place(m, 1, -8, 0); place(m, 0, 12.2, 0.4); run(m, 4); const log = run(m, 20, P({ shoot: true })); run(m, 130, NO_INPUT, NO_INPUT, log); expect(find(log, 'score') ?? find(log, 'miss')).toBeTruthy();
  });
  it('PASS on the run in 1v1 is an alley-oop off the backboard; standing it is a pump fake', () => {
    let oops = 0; for (let s = 1; s <= 12; s++) { const m = live({ seed: s, teams: [[ALL[s % 10]], ['wealth']] }); place(m, 1, -8, 0); place(m, 0, 4.4, 1); run(m, 18, P({ mx: 1, turbo: true })); const log = run(m, 6, P({ mx: 1, pass: true })); let bad: string | null = null; for (let i = 0; i < 130; i++) { log.push(...m.step([P({ mx: 1 }), NO_INPUT])); bad ??= problem(m); } expect(bad).toBeNull(); expect(find(log, 'pass')).toMatchObject({ oop: true, from: 0, to: 0 }); const sc = find(log, 'score'); if (sc?.how === 'oop') oops++; }
    expect(oops).toBeGreaterThanOrEqual(11);
    const m = live(); place(m, 0, 4, 0); run(m, 5); run(m, 4, P({ pass: true })); expect(m.state.players[0]).toMatchObject({ action: 'hesi', variant: 1 }); expect(m.state.ball.holder).toBe(0);
  });
  it('full hype: TURBO+SHOOT is the signature, worth 3, from deep it is a flaming sure thing', () => {
    for (const x of [3.6, 1]) { const m = live(); place(m, 1, -8, 0); place(m, 0, x, 1); m.state.hype[0] = 1; const log = run(m, 30, P({ turbo: true, shoot: true })); expect(m.state.ball.fire).toBe(true); run(m, 170, NO_INPUT, NO_INPUT, log); expect(find(log, 'score')).toMatchObject({ pts: 3, signature: true, idx: 0 }); expect(m.state.hype[0]).toBeLessThan(0.5); if (x === 3.6) expect(find(log, 'dunkStart')?.signature).toBe(true); }
  });
});

describe('TURBO + SHOOT on a drive is a dunk', () => {
  /** Sprints at the rim from z, presses SHOOT for `hold` ticks once `at` metres away. */
  function drive(char: (typeof ALL)[number], z: number, at: number, hold: number, o: { turbo?: boolean; after?: Parameters<typeof P>[0]; seed?: number } = {}) {
    const m = live({ teams: [[char], ['wealth']], seed: o.seed ?? 3 }), p = m.world.ps[0], log: GameEvent[] = []; place(m, 1, -9, -5); place(m, 0, 1, z, 6);
    const aim = () => { const d = distRim(p); return { mx: (COURT.hoopX - p.s.pos.x) / d, mz: -p.s.pos.z / d }; }, turbo = o.turbo ?? true; let bad: string | null = null, off = 0, top = 0;
    while (distRim(p) > at) log.push(...m.step([P({ ...aim(), turbo: true }), NO_INPUT])); const from = distRim(p), v = speed(m);
    for (let i = 0; i < 130; i++) { const ev = m.step([P(i < hold ? { ...aim(), turbo, shoot: true } : o.after ?? {}), NO_INPUT]); log.push(...ev); bad ??= problem(m); if (ev.some(e => e.type === 'dunkStart')) off = distRim(p); if (p.fly) top = Math.max(top, speed(m)); }
    return { log, bad, off, from, top, v };
  }
  it('from 4.8 m at a sprint, for everybody', () => {
    for (const c of ALL) for (const [z, at] of [[0, 4.75], [2.5, 4.2]]) { const r = drive(c, z, at, 4); expect(r.bad).toBeNull(); expect(r.off, c).toBeGreaterThan(r.from - 0.2); expect(find(r.log, 'shotStart')).toBeFalsy(); expect(find(r.log, 'score'), c).toMatchObject({ idx: 0, how: 'dunk' }); expect(r.top, `${c} flies at ${r.top.toFixed(1)} from a run of ${r.v.toFixed(1)}`).toBeLessThan(10); }
  });
  it('a press up to 1.5 m early keeps running and takes off at the edge of the zone', () => {
    for (const c of ALL) for (const at of [6.2, 5.3]) { const r = drive(c, 1, at, 3); expect(r.bad).toBeNull(); expect(find(r.log, 'shotStart')).toBeFalsy(); expect(r.off, c).toBeGreaterThan(4.2); expect(r.off, c).toBeLessThan(4.81); expect(find(r.log, 'score'), c).toMatchObject({ how: 'dunk' }); }
  });
  it('but without TURBO, or from three-point land, it is still a jumper, and pulling back calls it off', () => {
    for (const r of [drive('mommy', 0, 5.4, 28, { turbo: false }), drive('mommy', 0, 7.2, 28)]) { expect(find(r.log, 'dunkStart')).toBeFalsy(); expect(find(r.log, 'release')).toBeTruthy(); }
    const r = drive('mommy', 0, 6.2, 2, { after: { mx: -1 } }); expect(find(r.log, 'dunkStart')).toBeFalsy(); expect(find(r.log, 'release')).toBeFalsy();
  });
});

describe('stop and pop', () => {
  /** Distance travelled from the press to the landing. */
  const drift = (char: (typeof ALL)[number], run0: number, stick: Parameters<typeof P>[0]) => {
    const m = live({ teams: [[char], ['wealth']] }), p = m.state.players[0]; place(m, 1, -9, -5); place(m, 0, 0, 1); run(m, 3); if (run0) run(m, run0, P({ mx: 1, turbo: true })); const x = p.pos.x, z = p.pos.z, v = speed(m); let v8 = 0;
    for (let i = 0; i < 80 && !(i > 20 && p.pos.y === 0); i++) { m.step([P({ ...stick, shoot: i < 28 }), NO_INPUT]); if (i === 7) v8 = speed(m); } return { d: Math.hypot(p.pos.x - x, p.pos.z - z), x: p.pos.x - x, v, v8 };
  };
  it('a jumper at a full sprint stops within 0.8 m, and within 0.9 m with the stick still held', () => {
    for (const c of ALL) { const a = drift(c, 30, {}), b = drift(c, 30, { mx: 1 }); expect(a.v).toBeGreaterThan(5.5); expect(a.v8).toBeLessThan(0.5); expect(a.d, c).toBeLessThan(0.8); expect(b.d, c).toBeLessThan(0.9); }
  });
  it('the stick leans the jump: fadeaways up to 0.9 m', () => { for (const c of ALL) { const a = drift(c, 0, { mx: -1 }); expect(a.x, c).toBeLessThan(-0.6); expect(a.x, c).toBeGreaterThan(-0.9); expect(drift(c, 0, {}).d).toBeLessThan(0.05); } });
});

describe('the hoop pole', () => {
  it('people slide round it from any side and never stand in it', () => {
    for (const c of ALL) for (const g of [1, -1]) {
      for (const [x, z, mx, mz] of [[11.2, 0, 1, 0], [11.2, 0.3, 1, 0], [11.4, 1.6, 0.7, -0.7], [12.9, 1.8, 0, -1], [12.7, -1.8, 0, 1], [12.4, 2, 0.4, -1], [12.8, 2, 0.7, -0.7]]) for (const turbo of [false, true]) {
        const m = live({ teams: [[c], ['wealth']] }), p = m.state.players[0]; place(m, 1, -9 * g, -5); place(m, 0, x * g, z); let bad: string | null = null;
        for (let i = 0; i < 75; i++) { m.step([P({ mx: mx * g, mz, turbo }), NO_INPUT]); bad ??= problem(m); } expect(bad).toBeNull();
        if (mz) expect(p.pos.z * Math.sign(mz), `${c} gets past from ${x},${z}`).toBeGreaterThan(1); else expect(Math.abs(p.pos.z), `${c} slides off to the side`).toBeGreaterThan(0.35);
      }
    }
  });
  it('the ball bounces off it, and never hides behind it', () => {
    const loose = (m: SimMatch, o: object) => { m.world.s.ball.holder = -1; m.world.s.ball.mode = 'loose'; Object.assign(m.world.free, { x: 0, y: 0.12, z: 0, vx: 0, vy: 0, vz: 0, ...o }); m.world.s.ball.pos.x = m.world.free.x; };
    const m = live(); place(m, 0, -9, 3); place(m, 1, -9, -3); loose(m, { x: 11.5, y: 1, vx: 7, vy: 2, z: 0.05 }); const log = run(m, 30); expect(log.some(e => e.type === 'bounce' && Math.abs(e.pos.x) < POLE_X && e.surface === 'fence')).toBe(true); expect(m.world.free.vx).toBeLessThan(0);
    for (const z of [0, 0.2, -0.3]) for (const from of [-1.3, 0.1, 1.3]) for (const level of ['rookie', 'legend'] as const) {   // bots fetch it from behind the pole
      const q = live({ humans: [], difficulty: level, seed: 5 } as any); place(q, 0, 11.8, from); place(q, 1, -9, 0); loose(q, { x: 13.65, z }); let n = 0, bad: string | null = null; while (q.state.ball.holder < 0 && n < 400) { q.step([NO_INPUT, NO_INPUT]); bad ??= problem(q); n++; } expect(bad).toBeNull(); expect(n / 60, `${level} from ${from} to ${z}`).toBeLessThan(2);
    }
  });
});

describe('tricks', () => {
  it('stick direction chooses the trick, hands change, combos count', () => {
    const go = (mx: number, mz: number, turbo = false) => { const m = live(); place(m, 0, 0, 0); place(m, 1, 9, 5); run(m, 20, P({ mx: 1 })); const log = run(m, 3, P({ mx, mz, trick: true, turbo })); return { m, move: find(log, 'trick')?.move }; };
    expect(go(0, -1).move).toBe('crossover'); expect(go(-1, 0).move).toBe('behindBack'); expect(['hesi', 'betweenLegs']).toContain(go(1, 0).move); expect(go(1, -1).move).toBe('spin'); expect(TRICKS_SHOW).toContain(go(0, 0, true).move);
    const { m } = go(0, -1); expect(m.state.players[0].hand).toBe('R'); run(m, 24, P({ mz: -1 })); expect(m.state.players[0].hand).toBe('L'); expect(m.state.players[0].pos.z).toBeLessThan(-1);
    const log: GameEvent[] = []; for (let i = 0; i < 5; i++) { run(m, 4, P({ mz: i % 2 ? -1 : 1, trick: true }), NO_INPUT, log); run(m, 22, P({ mz: i % 2 ? -1 : 1 }), NO_INPUT, log); }
    const c = log.filter(e => e.type === 'trick').map((e: any) => e.combo); expect(Math.max(...c)).toBeGreaterThanOrEqual(3);
  });
  it('a trick flows into a shot, and a press just too early is remembered', () => {
    const m = live(); place(m, 0, 5.5, 0); place(m, 1, -8, 0); run(m, 10); run(m, 3, P({ trick: true })); run(m, 8); const log = run(m, 40, P({ shoot: true })); expect(find(log, 'shotStart')).toBeTruthy();
  });
  it('makes committed defenders stumble, and sometimes breaks ankles', () => {
    let fooled = 0, ankles = 0, calm = 0; const N = 80;
    for (let s = 0; s < N; s++) for (const wrong of [true, false]) {
      const m = live({ seed: s + 1, teams: [['wealth'], ['mommy']] }); place(m, 0, 3, 0); place(m, 1, 4.5, 0); run(m, 8); const log: GameEvent[] = [];
      for (let k = 0; k < 2; k++) { const z = k ? 1 : -1; run(m, 3, P({ mz: z, trick: true }), wrong ? P({ mz: -z }) : NO_INPUT, log); run(m, 21, P({ mz: z }), wrong ? P({ mz: -z }) : NO_INPUT, log); }
      const hit = m.state.players[1].action === 'stumble' || m.state.players[1].action === 'ankleBreak' || log.some(e => e.type === 'ankles'); if (wrong) { if (hit) fooled++; if (find(log, 'ankles')) ankles++; } else if (hit) calm++;
    }
    expect(fooled).toBeGreaterThan(calm * 1.5); expect(fooled / N).toBeGreaterThan(0.25); expect(ankles).toBeGreaterThan(1); expect(calm / N).toBeLessThan(0.35);
  });
  it('trick hype fills the meter faster with a defender near', () => {
    const f = (x: number) => { const m = live(); place(m, 0, 3, 0); place(m, 1, x, 0); run(m, 5); run(m, 4, P({ trick: true, turbo: true })); return m.state.hype[0]; }; expect(f(4.6)).toBeGreaterThan(f(-9) * 2);
  });
});

describe('defending', () => {
  const guard = (seed: number, gap = 1.1) => { const m = live({ seed }); place(m, 0, 2, 0); place(m, 1, 2 + gap, 0); run(m, 40); return m; };
  it('faces the ball handler by itself', () => { const m = guard(1, 2); expect(m.state.players[1].action).toBe('defend'); expect(Math.sin(m.state.players[1].yaw)).toBeLessThan(-0.95); });
  it('steals: showboats get robbed, mashing does not pay', () => {
    let show = 0, plain = 0, mash = 0; const N = 60;
    for (let s = 0; s < N; s++) {
      let m = guard(s + 1); m.world.ps[0].safeT = 0; let log = run(m, 12, P({ trick: true, turbo: true })); run(m, 40, NO_INPUT, P({ trick: true }), log); if (m.state.stats[1].stl) show++;
      m = guard(s + 1); m.world.ps[0].safeT = 0; log = run(m, 40, NO_INPUT, P({ trick: true })); expect(find(log, 'swipe')).toBeTruthy(); if (m.state.stats[1].stl) plain++;
      m = guard(s + 1); for (let k = 0; k < 6; k++) { run(m, 4, NO_INPUT, P({ trick: true })); run(m, 26); } if (m.state.stats[1].stl) mash++;
    }
    expect(plain / N).toBeGreaterThan(0.05); expect(plain / N).toBeLessThan(0.4); expect(show / N).toBeGreaterThan(plain / N + 0.1); expect(mash / N).toBeLessThan(0.75);
  });
  it('a well-timed reach pays: in the middle of a trick, or when he runs straight at you; mashing gets less than waiting', () => {
    const N = 80, lost = (m: SimMatch) => (m.state.ball.holder !== 0 ? 1 : 0), reach = P({ trick: true }); let idle = 0, trick = 0, charge = 0, mash = 0, patient = 0;
    for (let s = 1; s <= N; s++) {
      let m = guard(s); m.world.ps[0].safeT = 0; run(m, 14, NO_INPUT, reach); idle += lost(m);
      m = guard(s); m.world.ps[0].safeT = 0; run(m, 7, P({ trick: true, mz: s % 2 ? 0.6 : -0.6 })); run(m, 14, NO_INPUT, reach); trick += lost(m);
      m = guard(s, 3.2); m.world.ps[0].safeT = 0; for (let i = 0; i < 90 && m.state.players[1].action !== 'steal'; i++) m.step([P({ mx: 1 }), m.world.ps[1].s.pos.x - m.world.ps[0].s.pos.x < 1.8 ? reach : NO_INPUT]); run(m, 14, P({ mx: 1 }), reach); charge += lost(m);
      // the same handler does a trick every 1.5 s: one defender hammers the button, the other waits for the trick
      for (const wait of [false, true]) {
        m = guard(s); m.world.ps[0].safeT = 0; let k = 0;
        for (let i = 0; i < 360 && !lost(m); i++) { k = i % 90; const a = m.world.ps[0].s.pos, b = m.world.ps[1].s.pos, far = Math.hypot(a.x - b.x, a.z - b.z) > 1 ? 0.5 : 0; m.step([P({ trick: k < 3, mz: Math.floor(i / 90) % 2 ? 0.4 : -0.4 }), P({ mx: Math.sign(a.x - b.x) * far, mz: Math.sign(a.z - b.z) * far, trick: wait ? k > 7 && k < 12 : i % 8 < 4 })]); }
        if (wait) patient += lost(m); else mash += lost(m);
      }
    }
    const say = `idle ${(idle / N).toFixed(2)} trick ${(trick / N).toFixed(2)} charge ${(charge / N).toFixed(2)}; within 6 s: mashing ${(mash / N).toFixed(2)} waiting ${(patient / N).toFixed(2)}`;
    expect(idle / N, say).toBeLessThan(0.3); expect(trick / N, say).toBeGreaterThan(0.35); expect(charge / N, say).toBeGreaterThan(0.35); expect(Math.min(trick, charge), say).toBeGreaterThan(idle * 1.4); expect(patient, say).toBeGreaterThan(mash * 1.15);
  });
  it('blocks jumpers when the jump is timed, not when it is late', () => {
    let good = 0, late = 0; const N = 60;
    for (let s = 0; s < N; s++) for (const wait of [12, 40]) { const m = guard(s + 1, 0.85); const log: GameEvent[] = []; for (let i = 0; i < 70; i++) log.push(...m.step([P({ shoot: i < 28 }), P({ mx: -0.4, shoot: i >= wait })])); if (find(log, 'block')) { if (wait === 12) good++; else late++; } }
    expect(good / N).toBeGreaterThan(0.3); expect(late / N).toBeLessThan(0.1);
  });
  it('contests dunks: some are blocked, the rest are posters', () => {
    let blk = 0, dunk = 0; const N = 60;
    for (let s = 0; s < N; s++) { const m = live({ seed: s + 1, teams: [['jeremiah'], ['frednard']] }); place(m, 0, 6.6, 0.3, 6); place(m, 1, 9.6, 0.2); run(m, 6, P({ mx: 1, turbo: true })); const log: GameEvent[] = []; for (let i = 0; i < 90; i++) log.push(...m.step([P({ mx: 1, turbo: true, shoot: true }), P({ shoot: i > 13 })])); if (find(log, 'block')) blk++; else if (find(log, 'dunk')) dunk++; }
    expect(blk / N).toBeGreaterThan(0.12); expect(dunk / N).toBeGreaterThan(0.3);
  });
  it('shoves: short stun, costs turbo, has a cooldown', () => {
    const m = guard(4, 1); const log = run(m, 14, NO_INPUT, P({ turbo: true, trick: true })); expect(find(log, 'shove')).toMatchObject({ idx: 1, victim: 0 }); expect(m.state.players[0].action).toBe('stumble'); expect(m.state.players[1].turbo).toBeLessThan(0.75);
    const more = run(m, 40); run(m, 14, NO_INPUT, P({ turbo: true, trick: true }), more); expect(find(more, 'shove')).toBeFalsy(); expect(m.state.players[0].action).not.toBe('stumble');
  });
  it('PASS held is a hands-up contest in 1v1', () => { const m = guard(1); run(m, 5, NO_INPUT, P({ pass: true })); expect(m.state.players[1]).toMatchObject({ action: 'defend', variant: 1 }); });
  it('catches loose balls just by being there', () => {
    const m = guard(1); const w = m.world; w.s.ball.holder = -1; w.s.ball.mode = 'loose'; Object.assign(w.free, { x: 0, y: 1, z: 3, vx: 0, vy: 0, vz: 0 }); place(m, 0, -6, 0); place(m, 1, 1.5, 3); run(m, 60, NO_INPUT, P({ mx: -1 })); expect(m.state.ball.holder).toBe(1);
  });
});

describe('team play', () => {
  const two = { teams: [['mommy', 'jeremiah'], ['wealth', 'bright']] as any };
  it('passes, takes control of the receiver and switches defenders', () => {
    const m = live(two); expect(m.state.players[0].human).toBe(0); place(m, 0, 2, 0); place(m, 1, 5, -4); place(m, 2, -9, 3); place(m, 3, -9, -3); const log = run(m, 6, P({ mz: -1, mx: 0.6, pass: true })); run(m, 50, NO_INPUT, NO_INPUT, log);
    expect(find(log, 'pass')).toMatchObject({ from: 0, to: 1, oop: false }); expect(find(log, 'switch')).toMatchObject({ human: 0, to: 1 }); expect(m.state.ball.holder).toBe(1); expect(m.state.players[1].human).toBe(0); expect(m.state.players[0].human).toBeNull();
    const at = m.state.players.findIndex(p => p.human === 1), mate = at === 2 ? 3 : 2; place(m, mate, m.state.players[1].pos.x + 1.6, m.state.players[1].pos.z); place(m, at, -11, 4); run(m, 2); run(m, 3, NO_INPUT, P({ pass: true })); expect(m.state.players[mate].human).toBe(1);
  });
  it('TURBO+PASS lobs an alley-oop that the mate finishes', () => {
    let done = 0; for (let s = 1; s <= 12; s++) { const m = live({ ...two, seed: s }); place(m, 0, 3, 2); place(m, 1, 6.5, -2.5); place(m, 2, -9, 3); place(m, 3, -9, -3); run(m, 2); const log = run(m, 4, P({ turbo: true, pass: true })); let bad: string | null = null; for (let i = 0; i < 140; i++) { log.push(...m.step([NO_INPUT, NO_INPUT])); bad ??= problem(m); } expect(bad).toBeNull(); expect(find(log, 'pass')?.oop).toBe(true); const sc = find(log, 'score'); if (sc?.how === 'oop' && sc.idx === 1 && sc.assist === 0) done++; }
    expect(done).toBeGreaterThanOrEqual(10);
  });
  it('two humans on one team control two different players', () => {
    const m = live({ ...two, humans: [{ id: 0, team: 0 }, { id: 1, team: 0 }] }); place(m, 0, 0, 0); place(m, 1, 3, 3); expect(m.state.players.map(p => p.human)).toEqual([0, 1, null, null]);
    const log = run(m, 6, P({ mx: 1, mz: 1, pass: true })); run(m, 40, NO_INPUT, NO_INPUT, log); expect(find(log, 'switch')).toBeFalsy(); expect(m.state.players[1].human).toBe(1);
  });
});
