import { describe, expect, it } from 'vitest';
import type { MatchSetup, Mode } from '../src/core/api';
import type { GameEvent, MatchState } from '../src/core/types';
import { CHAR_IDS } from '../src/data/roster';
import { CallQueue, describe as call, isGamePoint, type Call } from '../src/ui/calls';
import { BALLS, FIT_PRICE, ballKey, buy, fitKey, matchCash, ownsOutfit } from '../src/ui/economy';
import { SelectModel, hasBots, seatQueues, type Size } from '../src/ui/flow';
import { cleanLast, cleanProfile, cleanSettings, readRaw, writeRaw } from '../src/ui/store';
import { STAGES, crewFor, squadFor, stageOpen, stageSize, tourAfter, tourSetup } from '../src/ui/tour';

const uniq = (s: Pick<MatchSetup, 'teams'>) => new Set(s.teams.flat().map(t => t.char)).size === s.teams.flat().length;
const pick = (c: string) => ({ char: c as any, outfit: 'signature' as const });

describe('character select', () => {
  it('fills every seat of every mode exactly once, with equal teams and no doubles', () => {
    for (const [mode, sizes, players] of [['versus', [1, 2, 3], 2], ['solo', [1, 2, 3], 1], ['coop', [2, 3], 2], ['practice', [1], 1], ['practice', [1], 2]] as [Mode, Size[], 1 | 2][]) for (const size of sizes) {
      const m = new SelectModel(mode, size, players); let guard = 0;
      while (!m.allDone && guard++ < 60) for (const p of [0, 1] as const) { if (m.done(p)) continue; if (m.seat(p)!.human === null) m.autofill(p); else if (m.lock(p, []) !== 'ok') m.random(p); }
      const teams = m.teams(); expect(teams.map(t => t.length)).toEqual([size, size]); expect(teams.flat().every(Boolean)).toBe(true); expect(uniq({ teams })).toBe(true);
    }
  });
  it('puts humans first, the way the host reads the teams', () => {
    expect(seatQueues('versus', 3, 2).map(q => q[0])).toEqual([{ team: 0, slot: 0, human: 0 }, { team: 1, slot: 0, human: 1 }]);
    expect(seatQueues('coop', 3, 2).map(q => q[0])).toEqual([{ team: 0, slot: 0, human: 0 }, { team: 0, slot: 1, human: 1 }]); expect(seatQueues('tour', 3, 1)[0].every(s => s.team === 0)).toBe(true);
  });
  it('refuses a taken character and lets the other player have it back after undo', () => { const m = new SelectModel('versus', 1, 2); m.cursor = [4, 4]; expect(m.lock(1, [])).toBe('ok'); expect(m.lock(0, [])).toBe('taken'); expect(m.unlock(1)).toBe(true); expect(m.lock(0, [])).toBe('ok'); expect(m.unlock(1)).toBe(false); });
  it('shows special fits to everyone but only lets owners wear them', () => { const m = new SelectModel('versus', 1, 2); m.cursor[0] = 0; m.cycle(0); m.cycle(0); expect(m.outfit[0]).toBe('special'); expect(m.lock(0, [])).toBe('unowned'); expect(m.lock(0, [fitKey('daddy')])).toBe('ok'); });
  it('wraps the cursor in both directions', () => { const m = new SelectModel('versus', 1, 2); m.cursor[0] = 0; m.move(0, 'left'); expect(m.cursor[0]).toBe(4); m.move(0, 'down'); expect(m.cursor[0]).toBe(9); m.move(0, 'right'); expect(m.cursor[0]).toBe(5); m.move(0, 'up'); expect(m.cursor[0]).toBe(0); });
  it('never auto-fills a human seat', () => { const m = new SelectModel('versus', 2, 2); expect(m.autofill(0)).toBe(false); expect(m.picks[0].length).toBe(0); m.lock(0, []); expect(m.autofill(0)).toBe(true); expect(m.done(0)).toBe(true); });
  it('keeps two player one on one free of bots', () => { expect(hasBots('versus', 1)).toBe(false); expect(hasBots('versus', 2)).toBe(true); expect(hasBots('solo', 1)).toBe(true); });
});

describe('tour', () => {
  it('builds a legal game for any squad on any stage, with one or two humans', () => { for (let s = 0; s < STAGES.length; s++) for (const players of [1, 2] as const) for (let k = 0; k < CHAR_IDS.length; k++) { const squad = [0, 1, 2].map(i => pick(CHAR_IDS[(k + i) % 10])); const m = tourSetup(s, squad, players, 'classic', true); expect(m.teams[0].length).toBe(stageSize(s, players)); expect(m.teams[1].length).toBe(m.teams[0].length); expect(uniq(m)).toBe(true); expect(m.teams[0][0].char).toBe(squad[0].char); if (players === 2) expect(m.teams[0].length).toBeGreaterThanOrEqual(2); } });
  it('gets harder and pays more', () => { const d = { rookie: 0, baller: 1, legend: 2 }; for (let i = 1; i < STAGES.length; i++) { expect(d[STAGES[i].difficulty]).toBeGreaterThanOrEqual(d[STAGES[i - 1].difficulty]); expect(STAGES[i].reward).toBeGreaterThan(STAGES[i - 1].reward); } });
  it('sends in a substitute when you picked one of the crew', () => { const c = crewFor(4, ['grandma', 'daddy'], 3).map(x => x.char); expect(c[0]).toBe('mommy'); expect(c).not.toContain('grandma'); expect(c.length).toBe(3); });
  it('grows a small squad for a bigger stage without stealing the crew', () => { const q = squadFor(3, [pick('nathan')], 3).map(x => x.char); expect(q.length).toBe(3); for (const c of STAGES[3].crew) expect(q).not.toContain(c); });
  it('opens stages one by one and never moves on a loss or a replay', () => { expect([0, 1, 2].map(i => stageOpen(1, i))).toEqual([true, true, false]); expect(tourAfter(1, 1, true)).toBe(2); expect(tourAfter(1, 1, false)).toBe(1); expect(tourAfter(3, 0, true)).toBe(3); expect(tourAfter(4, 4, true)).toBe(5); expect(tourAfter(5, 4, true)).toBe(5); expect(stageOpen(5, 5)).toBe(false); });
});

const state = (o: any = {}): MatchState => ({ tick: 1, score: [11, 6], winner: 0, streak: [0, 0], players: [{ idx: 0, char: 'daddy', team: 0, slot: 0, human: 0 }, { idx: 1, char: 'mommy', team: 1, slot: 0, human: 1 }], stats: [0, 1].map(i => ({ pts: 0, fgm: 0, fga: 0, threes: 1, dunks: 2 + i, ast: 0, reb: 0, stl: 0, blk: 1, ankles: 1, tricks: 90 })), ...o }) as any;
const setup = (o: Partial<MatchSetup> = {}): MatchSetup => ({ mode: 'versus', teams: [[pick('daddy')], [pick('mommy')]], court: 'lagos', difficulty: 'baller', scoreTo: 11, shotClock: true, ball: 'classic', players: 2, ...o });
describe('cash', () => {
  const line = (r: ReturnType<typeof matchCash>, l: string) => r.lines.find(x => x.label === l);
  it('pays both players head to head and caps tricks', () => { const r = matchCash(state(), setup()); expect(line(r, 'DUNKS')!.n).toBe(5); expect(line(r, 'TRICKS')!.cash).toBe(80); expect(r.total).toBe(r.lines.reduce((a, l) => a + l.cash, 0)); });
  it('pays only the humans when bots play, and no win bonus for a loss', () => { const won = matchCash(state(), setup({ mode: 'solo', players: 1 })), lost = matchCash(state({ winner: 1 }), setup({ mode: 'solo', players: 1 })); expect(line(won, 'DUNKS')!.n).toBe(2); expect(line(won, 'WIN')).toBeTruthy(); expect(line(lost, 'WIN')).toBeUndefined(); expect(lost.total).toBeGreaterThan(0); });
  it('pays the tour prize once, a small one for replays, nothing for practice', () => { const t = setup({ mode: 'tour', tourStage: 2 }); expect(line(matchCash(state(), t, 2), 'TOUR PRIZE')!.cash).toBe(STAGES[2].reward); expect(line(matchCash(state(), t, 3), 'TOUR REMATCH')!.cash).toBeLessThan(STAGES[2].reward); expect(matchCash(state(), setup({ mode: 'practice' })).total).toBe(0); });
  it('sells things once, for the right price', () => { const p = cleanProfile({ cash: FIT_PRICE + 10 }); const a = buy(p, fitKey('robert'))!; expect(a.cash).toBe(10); expect(ownsOutfit(a.owned, 'robert', 'special')).toBe(true); expect(ownsOutfit(a.owned, 'daddy', 'special')).toBe(false); expect(buy(a, fitKey('robert'))).toBeNull(); expect(buy(a, ballKey('gold'))).toBeNull(); expect(buy(p, 'special:nobody')).toBeNull(); expect(p.owned).toEqual([]); expect(BALLS.map(b => b.id).sort()).toEqual(['ankara', 'candy', 'classic', 'galaxy', 'gold']); });
});

describe('saving', () => {
  it('repairs junk instead of crashing', () => { for (const x of [null, 5, 'x', [], { cash: -5, owned: 'no', tour: 99, ball: 'gold' }]) { const p = cleanProfile(x); expect(p.cash).toBeGreaterThanOrEqual(0); expect(p.tour).toBeLessThanOrEqual(5); expect(p.ball).toBe('classic'); } expect(cleanSettings({ master: 7, quality: 'ultra', scoreTo: 12, bindings: [1, 2] })).toMatchObject({ master: 1, quality: 'auto', scoreTo: 11, bindings: null }); expect(cleanLast({ size: 9, picks: [{ char: 'nobody' }] })).toMatchObject({ size: 1, picks: [null, null] }); });
  it('survives storage that throws or is missing', () => { const bad = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } }; expect(readRaw('profile', bad)).toBeNull(); expect(writeRaw('profile', {}, bad)).toBe(false); expect(readRaw('x', null)).toBeNull(); const mem = new Map<string, string>(), ok = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); } }; writeRaw('profile', { cash: 3 }, ok); expect(readRaw('profile', ok)).toEqual({ cash: 3 }); });
});

describe('announcer', () => {
  const c = (kind: any, pri: number, ms = 1000): Call => ({ kind, pri, text: kind, sub: '', team: 0, ms });
  it('shows one call at a time, louder first, and drops stale ones', () => { const seen: string[] = [], q = new CallQueue(x => seen.push(x.kind)); q.push(c('steal', 2), 0); q.push(c('three', 1), 50); q.push(c('ankles', 6), 100); q.push(c('dunk', 4), 200); q.push(c('point', 3), 300); expect(seen).toEqual(['steal', 'ankles']); q.update(1101); expect(seen).toEqual(['steal', 'ankles', 'dunk']); q.push(c('fire', 3), 1150); q.update(9000); expect(seen.length).toBe(3); });
  it('stays quiet for ordinary events and in practice threes', () => { const s = state(); for (const e of [{ type: 'bounce' }, { type: 'dribble', idx: 0 }, { type: 'step', idx: 0 }, { type: 'pass', from: 0, to: 1 }, { type: 'score', idx: 0, team: 0, pts: 2, how: 'jumper', swish: true }, { type: 'dunk', idx: 0, signature: true, oop: false, move: 'signature' }] as unknown as GameEvent[]) expect(call(e, s, 11)).toBeNull(); expect(call({ type: 'score', idx: 0, team: 0, pts: 3, how: 'jumper', signature: false, assist: -1, swish: true }, s, 0)).toBeNull(); });
  it('names the dunk and the people', () => { const s = state(); expect(call({ type: 'dunk', idx: 0, hoop: 0, signature: false, oop: false, move: 'windmill' }, s, 11)).toMatchObject({ text: 'WINDMILL', sub: 'DADDY' }); expect(call({ type: 'ankles', idx: 1, victim: 0 }, s, 11)!.sub).toMatch(/DADDY|MOMMY|GAP/); });
  it('calls game point once', () => { expect(isGamePoint(8, 2, 11)).toBe(true); expect(isGamePoint(10, 2, 11)).toBe(false); expect(isGamePoint(11, 2, 11)).toBe(false); expect(isGamePoint(7, 2, 11)).toBe(false); });
});
