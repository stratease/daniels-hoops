// Module boundaries. Each folder implements the interface here; src/game wires them together.
import type * as THREE from 'three';
import type { CharId, OutfitId, CharDef } from '../data/roster';
import type { ActionId } from '../data/moves';
import type { PoseCue, PoseFx, PoseId } from '../data/poses';
import type { Rig } from '../characters/rig';
import type { BallState, CourtId, Difficulty, GameEvent, HumanId, MatchConfig, MatchState, PadInput, PlayerState, TeamId, Vec3 } from './types';

export type Quality = 'low' | 'medium' | 'high';

// ---------- characters (src/characters/index.ts) ----------
export interface FaceControls {
  blink: number;      // 0..1
  smile: number;      // -1 frown .. 1 grin
  mouth: number;      // 0..1 open
  brow: number;       // -1 angry .. 1 raised
  eyeX: number; eyeY: number;  // -1..1 gaze, +x = character's left
}
export interface CharacterModel {
  id: CharId; outfit: OutfitId; rig: Rig;
  object: THREE.Group;            // add to scene; holds root bone + skinned meshes; caller sets position/rotation.y
  face: FaceControls;             // write freely, applied in update()
  update(dt: number): void;       // call AFTER animation wrote bones: applies face, runs hair/cloth/belly springs
  setTeam(color: string): void;   // trims the outfit (jersey colour, wristbands)
  dispose(): void;
}
//   export function loadCharacter(id: CharId, outfit: OutfitId, opts?: { teamColor?: string; quality?: Quality }): Promise<CharacterModel>

// ---------- animation (src/anim/index.ts) ----------
export interface AnimContext { ball: BallState; ballR: number; players: PlayerState[]; time: number }
export interface Animator {
  update(dt: number, p: PlayerState, ctx: AnimContext): void;    // positions model.object and writes every bone + face; ends with model.update(dt)
  play(action: ActionId, variant?: number): void;                 // menu / sideline use without a sim player
  updateSolo(dt: number): void;                                   // drives play()
  /** Lays a personality pose (src/data/poses.ts) over the current action; null ends it. It ends by itself when it is over or the player is needed. */
  pose(id: PoseId | null, rate?: number): void;
  readonly poseT: number;                                         // seconds into the running pose, -1 = none
  /** Centre of a palm (0 left, 1 right) in the character's own space after the last update: x y z, then the hand's rotation x y z w. */
  palm(hand: 0 | 1, out: Float64Array): void;
}
//   export function createAnimator(model: CharacterModel, def: CharDef): Animator

// ---------- simulation (src/sim/index.ts) ----------
export interface Match {
  readonly cfg: MatchConfig; state: MatchState;
  step(inputs: [PadInput, PadInput]): GameEvent[];                // exactly 1/60 s
}
//   export function createMatch(cfg: MatchConfig): Match

// ---------- courts, renderer, effects (src/courts, src/render) ----------
export interface CourtView {
  group: THREE.Group;                                             // everything incl. lights, sky, hoops
  update(dt: number, state: MatchState | null): void;             // nets, rims, props
  onEvent(e: GameEvent, state: MatchState): void;                 // net swish, rim shake, board flash
  sideline: { pos: Vec3; yaw: number; seated: boolean }[];        // spots for family members who are not playing (at least 8)
  dispose(): void;
}
//   export function createCourt(id: CourtId, quality: Quality): Promise<CourtView>
export interface GameRenderer {
  renderer: THREE.WebGLRenderer; canvas: HTMLCanvasElement;
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, dt: number): void;
  /** Compiles every shader the next frame will need, in parallel, for the target it really renders to. Resolves when ready. */
  compile(scene: THREE.Scene, camera: THREE.PerspectiveCamera): Promise<void>;
  setLook(court: CourtId | 'menu'): void;                         // exposure, grading, bloom per scene
  setQuality(q: Quality): void; resize(w: number, h: number): void;
  punch: { flash: number; chroma: number; vignette: number };     // decays by itself, bumped by effects
  dynamic: boolean;                                               // let the internal resolution follow the frame time
}
//   export function createGameRenderer(canvas: HTMLCanvasElement, quality: Quality): GameRenderer
export interface Fx {
  object: THREE.Object3D;
  onEvent(e: GameEvent, state: MatchState): void;
  update(dt: number, state: MatchState | null): void;
  clear(): void;
  /** One effect of a personality pose, attached to a bone or object. `tall` = the character's height. Set `dead` on the result to end it early. `stage` = holograms float in front of the belly instead of beside the person. */
  pose(k: PoseFx, follow: THREE.Object3D, tall: number, stage?: boolean): { dead: boolean };
}
//   export function createFx(quality: Quality): Fx      (src/render/fx.ts)
//   export function createBall(skin: string): { object: THREE.Object3D; update(b: BallState, dt: number): void; setSkin(s: string): void }   (src/render/ball.ts)

// ---------- input (src/input/index.ts) ----------
export type PadButton = 'up' | 'down' | 'left' | 'right' | 'shoot' | 'pass' | 'trick' | 'turbo' | 'start';
export type Bindings = Record<PadButton, string[]>;               // KeyboardEvent.code values
export interface MenuEvent { player: HumanId; button: PadButton }
export interface Input {
  poll(): [PadInput, PadInput];                                   // keyboard merged with gamepads
  onMenu(cb: (e: MenuEvent) => void): () => void;                 // edge triggered with repeat on directions
  bindings: [Bindings, Bindings]; setBindings(p: HumanId, b: Bindings): void; captureNext(): Promise<string>;
  device(p: HumanId): 'keyboard' | 'gamepad'; rumble(p: HumanId, strength: number, ms: number): void;
  dispose(): void;
}

// ---------- audio (src/audio/index.ts) ----------
export interface Audio {
  unlock(): Promise<void>;                                        // call from a user gesture
  music(track: 'menu' | CourtId | 'none'): void;
  onEvent(e: GameEvent, state: MatchState): void;
  crowd(level: number): void;                                     // 0..1 excitement bed
  ui(s: 'move' | 'ok' | 'back' | 'lock' | 'buy' | 'deny' | 'start'): void;
  setVolumes(v: { master: number; music: number; sfx: number }): void;
  duck(on: boolean): void;                                        // pause menu
  cue(c: PoseCue, gain?: number): void;                           // little sounds of the personality poses
}

// ---------- ui (src/ui/index.ts) ----------
export interface Settings {
  master: number; music: number; sfx: number; quality: Quality | 'auto'; shake: boolean; difficulty: Difficulty;
  bindings: [Bindings, Bindings] | null; scoreTo: number; shotClock: boolean;
}
export interface Profile { cash: number; owned: string[]; ball: string; tour: number; wins: number; games: number; seenHowTo: boolean }   // saved in localStorage
// 'versus' (two humans head to head, no bots unless team size > 1) is the default. Bots are optional.
export type Mode = 'versus' | 'solo' | 'coop' | 'tour' | 'practice';
export interface TeamPick { char: CharId; outfit: OutfitId }
export interface MatchSetup { mode: Mode; teams: [TeamPick[], TeamPick[]]; court: CourtId; difficulty: Difficulty; scoreTo: number; shotClock: boolean; tourStage?: number; ball: string; players: 1 | 2 }
export interface ShowcaseSlot { char: CharId; outfit: OutfitId; x: number; label?: string; locked?: boolean }   // x: -1..1 across the screen
export interface GameHost {
  start(setup: MatchSetup): Promise<void>;
  setPaused(p: boolean): void; quit(): void;
  showcase(slots: ShowcaseSlot[], focus?: number): void;          // live 3D characters behind the menu
  court(id: CourtId): void;                                       // live 3D court fly-by behind the menu
  portrait(char: CharId, outfit?: OutfitId): Promise<string>;     // data URL head shot on a transparent background
  apply(s: Settings): void;
}
export interface UI {
  boot(): void;                                                   // shows the title screen
  matchTick(state: MatchState, project: (v: Vec3) => { x: number; y: number; behind: boolean }): void;  // HUD, name tags
  onEvent(e: GameEvent, state: MatchState): void;                 // callouts
  gameOver(state: MatchState, setup: MatchSetup): void;
  loading(p: number, text?: string): void;                        // 0..1, 1 hides
  /** Speech bubbles, a few fixed slots. text null = away. side: -1 / 1 = left / right of the head. */
  bubble(slot: number, text: string | null, color?: string, side?: -1 | 1, small?: boolean): void;
  bubbleAt(slot: number, x: number, y: number, r: number): void;  // every frame: centre of the head and its radius in CSS pixels
}
//   export function createUI(root: HTMLElement, host: GameHost, input: Input, audio: Audio): UI
