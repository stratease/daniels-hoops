// Who picks which seat, in which order. Pure logic behind the character select screen.
import type { Mode, TeamPick } from '../core/api';
import type { HumanId, TeamId } from '../core/types';
import { CHAR_IDS, type CharId, type OutfitId } from '../data/roster';
import { ownsOutfit } from './economy';

export type Size = 1 | 2 | 3;
export interface Seat { team: TeamId; slot: number; human: HumanId | null }
export const COLS = 5;
export const OUTFITS: OutfitId[] = ['signature', 'jersey', 'special'];

/** Humans on each team, matching how the host assigns them: humans always take the first slots of their team. */
export function seatQueues(mode: Mode, size: Size, players: 1 | 2): [Seat[], Seat[]] {
  const q: [Seat[], Seat[]] = [[], []], add = (p: HumanId, team: TeamId, slot: number, human: HumanId | null = null) => q[p].push({ team, slot, human });
  if (mode === 'practice') { add(0, 0, 0, 0); if (players === 2) add(1, 1, 0, 1); return q; }
  if (mode === 'versus') { for (const p of [0, 1] as HumanId[]) for (let s = 0; s < size; s++) add(p, p, s, s === 0 ? p : null); return q; }
  if (mode === 'coop' || (mode === 'tour' && players === 2)) {
    add(0, 0, 0, 0); add(1, 0, 1, 1); if (size > 2) add(0, 0, 2);
    if (mode === 'coop') for (let s = 0; s < size; s++) add(s === 0 ? 0 : 1, 1, s);
    return q;
  }
  for (let s = 0; s < size; s++) add(0, 0, s, s === 0 ? 0 : null);
  if (mode === 'solo') for (let s = 0; s < size; s++) add(0, 1, s);
  return q;
}

export type LockResult = 'ok' | 'taken' | 'unowned' | 'done';
export class SelectModel {
  readonly queues: [Seat[], Seat[]]; cursor: [number, number] = [0, 3]; outfit: [OutfitId, OutfitId] = ['signature', 'signature'];
  picks: [TeamPick[], TeamPick[]] = [[], []];      // per picker, in seat order
  constructor(readonly mode: Mode, readonly size: Size, readonly players: 1 | 2, private rnd: () => number = Math.random) { this.queues = seatQueues(mode, size, players); }

  seat(p: HumanId): Seat | null { return this.queues[p][this.picks[p].length] ?? null; }
  done(p: HumanId) { return this.picks[p].length >= this.queues[p].length; }
  get allDone() { return this.done(0) && this.done(1); }
  char(p: HumanId): CharId { return CHAR_IDS[this.cursor[p]]; }
  takenBy(c: CharId): HumanId | null { for (const p of [0, 1] as HumanId[]) if (this.picks[p].some(x => x.char === c)) return p; return null; }
  free(): CharId[] { return CHAR_IDS.filter(c => this.takenBy(c) === null); }

  move(p: HumanId, dir: 'up' | 'down' | 'left' | 'right') {
    if (this.done(p)) return false; const i = this.cursor[p], col = i % COLS, row = (i / COLS) | 0, rows = Math.ceil(CHAR_IDS.length / COLS);
    this.cursor[p] = dir === 'left' ? row * COLS + (col + COLS - 1) % COLS : dir === 'right' ? row * COLS + (col + 1) % COLS : ((row + 1) % rows) * COLS + col;
    this.outfit[p] = 'signature'; return true;
  }
  cycle(p: HumanId, by = 1) { if (this.done(p)) return false; this.outfit[p] = OUTFITS[(OUTFITS.indexOf(this.outfit[p]) + by + OUTFITS.length) % OUTFITS.length]; return true; }

  lock(p: HumanId, owned: string[]): LockResult {
    if (this.done(p)) return 'done'; const char = this.char(p);
    if (this.takenBy(char) !== null) return 'taken';
    if (!ownsOutfit(owned, char, this.outfit[p])) return 'unowned';
    this.picks[p].push({ char, outfit: this.outfit[p] }); if (!this.done(p)) this.hop(p); return 'ok';
  }
  /** Takes back the last pick. False when there is nothing left to undo: the screen should go back. */
  unlock(p: HumanId) { const x = this.picks[p].pop(); if (!x) return false; this.cursor[p] = CHAR_IDS.indexOf(x.char); this.outfit[p] = x.outfit; return true; }
  random(p: HumanId) {
    if (this.done(p)) return false; const f = this.free().filter(c => c !== this.char(p)); if (!f.length) return false;
    this.cursor[p] = CHAR_IDS.indexOf(f[(this.rnd() * f.length) | 0]); this.outfit[p] = 'signature'; return true;
  }
  /** Fills every remaining bot seat of this picker with random free family members. */
  autofill(p: HumanId) {
    while (!this.done(p)) {
      if (this.seat(p)!.human !== null) return false; const other = (1 - p) as HumanId, f = this.free();
      // leave whoever the other player is looking at, if we can
      const pool = !this.done(other) && f.length > 1 ? f.filter(c => c !== this.char(other)) : f;
      this.picks[p].push({ char: pool[(this.rnd() * pool.length) | 0], outfit: this.rnd() < 0.5 ? 'signature' : 'jersey' });
    }
    return true;
  }
  /** Moves the cursor to the nearest free character after a pick. */
  private hop(p: HumanId) { for (let i = 1; i <= CHAR_IDS.length; i++) { const k = (this.cursor[p] + i) % CHAR_IDS.length; if (this.takenBy(CHAR_IDS[k]) === null) { this.cursor[p] = k; break; } } this.outfit[p] = 'signature'; }

  /** Full teams of equal length. Seats nobody picks (practice sparring partner, tour crews) are left to the caller. */
  teams(): [TeamPick[], TeamPick[]] {
    const t: [TeamPick[], TeamPick[]] = [[], []];
    for (const p of [0, 1] as HumanId[]) this.picks[p].forEach((x, i) => { const s = this.queues[p][i]; t[s.team][s.slot] = x; });
    if (this.mode === 'practice' && !t[1].length && t[0].length) { const f = this.free(); t[1].push({ char: f[(this.rnd() * f.length) | 0], outfit: 'jersey' }); }
    return t;
  }
}

export const hasBots = (mode: Mode, size: Size) => mode === 'solo' || mode === 'coop' || mode === 'tour' || (mode === 'versus' && size > 1);
/** Two humans on one team need at least two seats. */
export const minSize = (mode: Mode, players: 1 | 2): Size => (mode === 'coop' || (mode === 'tour' && players === 2) ? 2 : 1);
