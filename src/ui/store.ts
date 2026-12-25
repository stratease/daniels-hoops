// Profile and settings in localStorage. Some browsers refuse storage on file://: then everything lives in memory for the session.
import type { Mode, Profile, Settings, TeamPick } from '../core/api';
import type { CourtId, HumanId } from '../core/types';
import { validBindings } from '../input/bindings';
import { CHAR_IDS } from '../data/roster';
import type { Size } from './flow';

export interface Last { size: Size; players: 1 | 2; court: CourtId; picks: [TeamPick | null, TeamPick | null] }
export const DEFAULT_SETTINGS: Settings = { master: 0.8, music: 0.6, sfx: 0.9, quality: 'auto', shake: true, difficulty: 'baller', bindings: null, scoreTo: 11, shotClock: true };
export const DEFAULT_PROFILE: Profile = { cash: 0, owned: [], ball: 'classic', tour: 0, wins: 0, games: 0, seenHowTo: false };
// The game boots with the Christmas court already built, so the first match starts without a wait.
export const DEFAULT_LAST: Last = { size: 1, players: 2, court: 'xmas', picks: [null, null] };
const KEY = 'daniels-hoops.v1.';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const browserStore = (): Store | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };
export const readRaw = (name: string, s: Store | null = browserStore()): any => { try { return JSON.parse(s?.getItem(KEY + name) ?? 'null'); } catch { return null; } };
export const writeRaw = (name: string, v: unknown, s: Store | null = browserStore()): boolean => { try { if (!s) return false; s.setItem(KEY + name, JSON.stringify(v)); return true; } catch { return false; } };

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const one = <T>(v: unknown, of: readonly T[], d: T): T => (of.includes(v as T) ? (v as T) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
export const SCORES = [11, 21, 31] as const;

export function cleanSettings(x: any): Settings {
  const d = DEFAULT_SETTINGS; x = x && typeof x === 'object' ? x : {};
  return { master: num(x.master, 0, 1, d.master), music: num(x.music, 0, 1, d.music), sfx: num(x.sfx, 0, 1, d.sfx), quality: one(x.quality, ['auto', 'low', 'medium', 'high'] as const, d.quality), shake: bool(x.shake, d.shake),
    difficulty: one(x.difficulty, ['rookie', 'baller', 'legend'] as const, d.difficulty), bindings: validBindings(x.bindings) ? x.bindings : null, scoreTo: one(x.scoreTo, SCORES, d.scoreTo as 11), shotClock: bool(x.shotClock, d.shotClock) };
}
export function cleanProfile(x: any): Profile {
  x = x && typeof x === 'object' ? x : {}; const owned = Array.isArray(x.owned) ? [...new Set(x.owned.filter((o: unknown) => typeof o === 'string'))] as string[] : [];
  const int = (v: unknown, hi = 1e9) => Math.round(num(v, 0, hi, 0)); const ball = typeof x.ball === 'string' && (x.ball === 'classic' || owned.includes('ball:' + x.ball)) ? x.ball : 'classic';
  return { cash: int(x.cash), owned, ball, tour: int(x.tour, 5), wins: int(x.wins), games: int(x.games), seenHowTo: bool(x.seenHowTo, false) };
}
export function cleanLast(x: any): Last {
  x = x && typeof x === 'object' ? x : {};
  const pick = (p: any): TeamPick | null => (p && CHAR_IDS.includes(p.char) ? { char: p.char, outfit: one(p.outfit, ['signature', 'jersey', 'special'] as const, 'signature') } : null);
  return { size: one(x.size, [1, 2, 3] as const, 1), players: one(x.players, [1, 2] as const, 2), court: one(x.court, ['lagos', 'rooftop', 'xmas'] as const, 'xmas'), picks: [pick(x.picks?.[0]), pick(x.picks?.[1])] };
}
export type { Mode, HumanId };
