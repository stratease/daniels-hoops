// Shared types for the shell and its screens.
import type { Audio, GameHost, MatchSetup, PadButton, Profile, Settings } from '../core/api';
import type { HumanId, MatchState } from '../core/types';
import type { CharId, OutfitId } from '../data/roster';
import type { GameInput } from '../input';
import type { Mode } from '../core/api';
import type { SelectModel, Size } from './flow';
import type { GlyphId } from './glyphs';
import type { Last } from './store';
import type { CourtId, Difficulty } from '../core/types';

export type Act = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'alt' | 'rnd' | 'start';
export interface Press { p: HumanId; act: Act; raw: PadButton; code: string }
export type Hint = [GlyphId, string];
export interface Screen { el: HTMLElement; key(k: Press): void; hints?: [Hint[], Hint[]]; leave?(): void; resize?(): void }
export type ScreenName = 'title' | 'menu' | 'options' | 'select' | 'court' | 'splash' | 'card' | 'tour' | 'closet' | 'howto' | 'settings' | 'controls' | 'pause' | 'result' | 'trophy';
export type ScreenFn = (app: App, arg?: any) => Screen;

/** The game being put together while walking through the menus. */
export interface Flow { mode: Mode; size: Size; players: 1 | 2; stage: number; difficulty: Difficulty; model: SelectModel | null; court: CourtId }
export interface ResultArg { state: MatchState; setup: MatchSetup; lines: { label: string; n: number; cash: number }[]; total: number; tourBefore: number }

export interface App {
  readonly host: GameHost; readonly input: GameInput; readonly audio: Audio; readonly root: HTMLElement;
  settings: Settings; profile: Profile; last: Last; flow: Flow; setup: MatchSetup | null;
  go(name: ScreenName | null, arg?: any): void;
  setHints(a: Hint[], b: Hint[]): void;
  saveSettings(): void; saveProfile(): void; saveLast(): void;
  sfx(s: Parameters<Audio['ui']>[0]): void;
  toast(msg: string, tone?: 'bad' | 'good'): void;
  wipe(color?: string): void;
  glyph(p: HumanId, id: GlyphId): HTMLElement;
  /** An image that fills in when the head shot is ready. */
  face(char: CharId, outfit?: OutfitId, cls?: string): HTMLElement;
  startMatch(setup: MatchSetup, quick?: boolean): Promise<void>;
  resume(): void; quitTo(name: ScreenName, arg?: any): void;
}
export const P_COLOR = ['var(--o)', 'var(--b)'] as const;
/** Colour that stands for a human. In co-op both wear orange, so P2 is told apart in yellow. */
export const humanColor = (p: HumanId, mode: Mode) => (p === 0 ? 'var(--o)' : mode === 'coop' || mode === 'tour' ? 'var(--y)' : 'var(--b)');
export const MODE_NAME: Record<Mode, string> = { versus: '2 PLAYERS', solo: 'VS BOT', coop: 'CO-OP VS BOTS', tour: 'FAMILY TOUR', practice: 'PRACTICE' };
export const DIFF_NAME: Record<Difficulty, string> = { rookie: 'ROOKIE', baller: 'BALLER', legend: 'LEGEND' };
