// Shared contracts. Units: metres, seconds, radians. +Y up.
// Court: length along X (hoops at x = +-HOOP_X), width along Z. The main camera sits on +Z looking toward -Z.
// Yaw: 0 faces +Z, +PI/2 faces +X  (forward = (sin yaw, 0, cos yaw)).
import type { CharId, OutfitId } from '../data/roster';
import type { ActionId } from '../data/moves';

export interface Vec3 { x: number; y: number; z: number }

export const COURT = {
  length: 24, width: 13,
  hoopX: 10.6,          // rim centre |x|
  rimY: 3.05, rimR: 0.23,
  boardX: 11.02,        // backboard front face |x|
  boardHalfW: 0.92, boardY0: 2.92, boardY1: 4.0,
  threeR: 6.6,          // arc radius from rim centre
  playPad: 0.9,         // players may step this far past the lines
  fencePad: 2.6,        // the ball bounces off the fence this far past the lines: there is no out of bounds
  ballR: 0.12,
} as const;

/** One player's controls for one tick. Move is camera-relative = world: +x right, +z toward the camera. */
export interface PadInput {
  mx: number; mz: number;             // -1..1
  shoot: boolean; pass: boolean; trick: boolean; turbo: boolean;  // held state; sim does edge detection
}
export const NO_INPUT: PadInput = { mx: 0, mz: 0, shoot: false, pass: false, trick: false, turbo: false };

export type TeamId = 0 | 1;           // team 0 attacks +X, team 1 attacks -X
export type HumanId = 0 | 1;          // local player 1 / player 2
export type Difficulty = 'rookie' | 'baller' | 'legend';
export type CourtId = 'lagos' | 'rooftop' | 'xmas';

export interface MatchConfig {
  teams: [CharId[], CharId[]];        // 1..3 each, same length
  humans: { id: HumanId; team: TeamId }[];   // 0, 1 or 2 humans (0 = attract mode, both on one team = co-op)
  difficulty: Difficulty;
  scoreTo: number;                    // first to N wins (2s and 3s)
  shotClock: number;                  // seconds, 0 = off
  seed: number;
  practice?: boolean;                 // free play: never ends, light sparring bot, ball keeps coming back to the humans
}

export type Hand = 'L' | 'R';
export interface PlayerState {
  idx: number; char: CharId; team: TeamId; slot: number;
  human: HumanId | null;              // who controls this player right now
  pos: Vec3;                          // feet. pos.y > 0 while airborne
  vel: Vec3;
  yaw: number;
  action: ActionId;                   // see data/moves.ts
  t: number;                          // seconds since the action began
  dur: number;                        // length of this action instance (Infinity for loops)
  variant: number;                    // small int, action specific (e.g. jumper style)
  dir: number;                        // -1 | 1, mirrored tricks/steals (+1 = move goes to the player's left)
  hand: Hand;                         // dribbling / main ball hand
  dribble: number;                    // dribble phase 0..1: 0 = ball in hand at top, 0.5 = ball on the floor
  ballHands: 'none' | 'L' | 'R' | 'both';  // hands that must touch the ball THIS tick (animation IKs them to it)
  turboOn: boolean; turbo: number;    // 0..1
  charge: number;                     // shot meter 0..1 while a jumper is held (0 otherwise)
  look: Vec3;                         // point the head looks at
  mood: 'calm' | 'focus' | 'hype' | 'sad';
}

export type BallMode = 'held' | 'dribble' | 'pass' | 'shot' | 'loose' | 'dead';
export interface BallState {
  pos: Vec3; vel: Vec3;
  spin: Vec3;                         // angular velocity, world axes
  holder: number;                     // player idx or -1
  mode: BallMode;
  fire: boolean;                      // signature flame trail
}

export type Phase = 'intro' | 'check' | 'live' | 'scored' | 'over';
export interface PlayerStats { pts: number; fgm: number; fga: number; threes: number; dunks: number; ast: number; reb: number; stl: number; blk: number; ankles: number; tricks: number }

export interface MatchState {
  tick: number; time: number;
  phase: Phase; phaseT: number;
  score: [number, number];
  hype: [number, number];             // 0..1. At 1, TURBO+SHOOT is the signature move
  shotClock: number;
  possession: TeamId;
  players: PlayerState[];
  ball: BallState;
  stats: PlayerStats[];               // by player idx
  streak: number[];                   // consecutive makes by player idx; 3+ = heating up
  winner: TeamId | null;
  mvp: number;                        // player idx, valid when over
}

export type GameEvent =
  | { type: 'whistle'; why: 'start' | 'shotclock' | 'check' }
  | { type: 'bounce'; pos: Vec3; speed: number; surface: 'floor' | 'rim' | 'board' | 'fence' }
  | { type: 'dribble'; idx: number; pos: Vec3 }
  | { type: 'step'; idx: number; hard: boolean }
  | { type: 'jump'; idx: number } | { type: 'land'; idx: number; speed: number }
  | { type: 'pass'; from: number; to: number; oop: boolean }
  | { type: 'catch'; idx: number }
  | { type: 'shotStart'; idx: number }
  | { type: 'release'; idx: number; quality: 'perfect' | 'good' | 'early' | 'late' | 'heavy'; three: boolean; signature: boolean }
  | { type: 'dunkStart'; idx: number; signature: boolean; oop: boolean }
  | { type: 'dunk'; idx: number; hoop: TeamId; signature: boolean; oop: boolean; move: ActionId }   // ball slammed through
  | { type: 'score'; idx: number; team: TeamId; pts: number; how: 'jumper' | 'layup' | 'dunk' | 'oop'; signature: boolean; assist: number; swish: boolean }
  | { type: 'miss'; idx: number }
  | { type: 'block'; idx: number; victim: number }
  | { type: 'steal'; idx: number; victim: number }
  | { type: 'swipe'; idx: number }
  | { type: 'shove'; idx: number; victim: number }
  | { type: 'rebound'; idx: number; offensive: boolean }
  | { type: 'trick'; idx: number; move: ActionId; combo: number }
  | { type: 'ankles'; idx: number; victim: number }          // defender's ankles broken
  | { type: 'hypeFull'; team: TeamId }
  | { type: 'onFire'; idx: number }
  | { type: 'switch'; human: HumanId; to: number }
  | { type: 'gameOver'; winner: TeamId };
