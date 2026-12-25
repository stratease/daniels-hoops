// Cash in, cash out.
import type { MatchSetup, Profile } from '../core/api';
import type { MatchState } from '../core/types';
import { CHAR_IDS, type CharId, type OutfitId } from '../data/roster';
import { STAGES } from './tour';

export const FIT_PRICE = 400;
export interface BallSkin { id: string; name: string; line: string; price: number }
export const BALLS: BallSkin[] = [
  { id: 'classic', name: 'CLASSIC', line: 'Straight from the park.', price: 0 },
  { id: 'candy', name: 'CANDY', line: 'Do not lick the ball.', price: 200 },
  { id: 'ankara', name: 'ANKARA', line: 'Wax print. Loud and proud.', price: 300 },
  { id: 'galaxy', name: 'GALAXY', line: 'Shoots from way downtown. And space.', price: 400 },
  { id: 'gold', name: 'GOLD', line: 'For people who have won something.', price: 600 },
];
export const fitKey = (c: CharId) => 'special:' + c, ballKey = (b: string) => 'ball:' + b;
export const ownsOutfit = (owned: string[], c: CharId, o: OutfitId) => o !== 'special' || owned.includes(fitKey(c));
export const ownsBall = (owned: string[], b: string) => b === 'classic' || owned.includes(ballKey(b));
export const priceOf = (key: string): number | null => {
  const [kind, id] = key.split(':');
  if (kind === 'special') return CHAR_IDS.includes(id as CharId) ? FIT_PRICE : null;
  return kind === 'ball' ? BALLS.find(b => b.id === id)?.price ?? null : null;
};
/** Returns a new profile, or null when it is unknown, already owned or too expensive. */
export function buy(p: Profile, key: string): Profile | null {
  const price = priceOf(key); if (price === null || p.owned.includes(key) || p.cash < price || price === 0) return null;
  return { ...p, cash: p.cash - price, owned: [...p.owned, key] };
}

export interface CashLine { label: string; n: number; cash: number }
/** What the humans' side earned. Head to head, both players feed the one family wallet. */
export function matchCash(state: MatchState, setup: MatchSetup, tourBefore = 0): { lines: CashLine[]; total: number } {
  if (setup.mode === 'practice') return { lines: [], total: 0 };
  const both = setup.mode === 'versus', won = both || state.winner === 0, sum = { dunks: 0, tricks: 0, ankles: 0, threes: 0, blk: 0 };
  state.players.forEach((p, i) => { if (!both && p.team !== 0) return; const s = state.stats[i]; for (const k in sum) sum[k as keyof typeof sum] += s[k as keyof typeof sum]; });
  const lines: CashLine[] = [{ label: 'GAME PLAYED', n: 1, cash: 40 }];
  const add = (label: string, n: number, each: number, cap = Infinity) => { if (n > 0) lines.push({ label, n, cash: Math.min(cap, n * each) }); };
  if (won) add(both ? 'BRAGGING RIGHTS' : 'WIN', 1, both ? 60 : { rookie: 60, baller: 90, legend: 140 }[setup.difficulty]);
  add('DUNKS', sum.dunks, 12); add('ANKLES BROKEN', sum.ankles, 20); add('TRICKS', sum.tricks, 2, 80); add('THREES', sum.threes, 6); add('BLOCKS', sum.blk, 6);
  if (setup.mode === 'tour' && won && setup.tourStage !== undefined) {
    const s = STAGES[setup.tourStage]; if (s) add(setup.tourStage >= tourBefore ? 'TOUR PRIZE' : 'TOUR REMATCH', 1, setup.tourStage >= tourBefore ? s.reward : Math.round(s.reward / 5));
  }
  return { lines, total: lines.reduce((a, l) => a + l.cash, 0) };
}
