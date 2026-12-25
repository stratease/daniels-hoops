// The Family Tour: five crews, all family, each game harder than the last.
import type { MatchSetup, TeamPick } from '../core/api';
import type { CourtId, Difficulty } from '../core/types';
import { CHAR_IDS, type CharId } from '../data/roster';
import type { Size } from './flow';

export interface Stage { name: string; short: string; line: string; crew: [CharId, CharId, CharId]; size: Size; court: CourtId; difficulty: Difficulty; scoreTo: number; reward: number }
export const STAGES: Stage[] = [
  { name: 'THE NAP TIME BANDITS', short: 'NAP TIME', line: 'They missed their nap. You will pay for it.', crew: ['robert', 'nathan', 'bright'], size: 1, court: 'lagos', difficulty: 'rookie', scoreTo: 11, reward: 150 },
  { name: 'HOMEWORK CAN WAIT', short: 'HOMEWORK', line: 'Due tomorrow. Dunking today.', crew: ['favour', 'bright', 'nathan'], size: 2, court: 'rooftop', difficulty: 'rookie', scoreTo: 11, reward: 250 },
  { name: 'THE DRIP DEPARTMENT', short: 'THE DRIP', line: 'They iron their socks. Dress like you mean it.', crew: ['frednard', 'wealth', 'jeremiah'], size: 2, court: 'lagos', difficulty: 'baller', scoreTo: 15, reward: 350 },
  { name: 'THE COOKOUT COMMITTEE', short: 'COOKOUT', line: 'The grill is hot and so are they.', crew: ['daddy', 'jeremiah', 'wealth'], size: 3, court: 'rooftop', difficulty: 'baller', scoreTo: 15, reward: 500 },
  { name: 'BECAUSE WE SAID SO', short: 'THE BOSSES', line: 'Last stop. Grandma has never lost at home.', crew: ['grandma', 'mommy', 'daddy'], size: 3, court: 'xmas', difficulty: 'legend', scoreTo: 21, reward: 1000 },
];

export const stageSize = (stage: number, players: 1 | 2): Size => Math.max(STAGES[stage].size, players) as Size;
/** `tour` counts games won in a row up the ladder: 0..5. Beaten stages can be replayed, the next one is open, the rest are locked. */
export const stageOpen = (tour: number, stage: number) => stage >= 0 && stage < STAGES.length && stage <= tour;
export const tourDone = (tour: number) => tour >= STAGES.length;

/** The crew for a stage without anyone the players already picked; family friends step in for missing members. */
export function crewFor(stage: number, taken: CharId[], size: Size): TeamPick[] {
  const s = STAGES[stage], subs = CHAR_IDS.filter(c => !s.crew.includes(c)), out: TeamPick[] = [];
  for (const c of [...s.crew, ...subs]) if (out.length < size && !taken.includes(c)) out.push({ char: c, outfit: 'jersey' });
  return out;
}
/** Extends a squad to the size a stage needs, avoiding that stage's crew when possible. */
export function squadFor(stage: number, squad: TeamPick[], size: Size): TeamPick[] {
  const out = squad.slice(0, size), has = (c: CharId) => out.some(x => x.char === c), crew = STAGES[stage].crew;
  for (const c of [...CHAR_IDS.filter(x => !crew.includes(x)), ...CHAR_IDS]) if (out.length < size && !has(c)) out.push({ char: c, outfit: 'jersey' });
  return out;
}
export function tourSetup(stage: number, squad: TeamPick[], players: 1 | 2, ball: string, shotClock: boolean): MatchSetup {
  const s = STAGES[stage], size = stageSize(stage, players), us = squadFor(stage, squad, size);
  return { mode: 'tour', teams: [us, crewFor(stage, us.map(x => x.char), size)], court: s.court, difficulty: s.difficulty, scoreTo: s.scoreTo, shotClock, tourStage: stage, ball, players };
}
/** Progress after a game. Replaying an old stage never moves the ladder. */
export const tourAfter = (tour: number, stage: number, won: boolean) => (won && stage === tour ? Math.min(STAGES.length, tour + 1) : tour);
