// The simulation's working state: the public MatchState plus what each module needs to remember between ticks.
import { COURT, type GameEvent, type Hand, type HumanId, type MatchConfig, type MatchState, type PadInput, type PlayerState, type TeamId } from '../core/types';
import { MOVES, type ActionId, type MoveDef } from '../data/moves';
import { geoOf, type Geo } from './geo';
import type { Stats } from '../data/roster';
import { newFree, type Free } from './ballPhysics';
import type { PathOut } from './ballPaths';
import { Rng } from './rng';
import { hyp } from './math';

/** Controls for one player for one tick. Humans fill the first part; bots may add hints, but obey the same rules. */
export interface Pad extends PadInput { passTo: number; trickId: ActionId | null; trickSide: number }
export interface Fly { t0: number; tk: number; hang: number; x0: number; z0: number; vx0: number; vz0: number; x1: number; z1: number; vx1: number; vz1: number; rate: number; vy: number; g: number; yaw1: number; turns: number; yaw0: number }
export interface ShotTry { held: boolean; relT: number; charge: number; q: number; label: 'perfect' | 'good' | 'early' | 'late'; long: boolean; tap: boolean; x0: number; z0: number }
export interface AiMem { think: number; mode: string; modeT: number; tx: number; tz: number; side: number; relAt: number; jumpAt: number; stealAt: number; trickCd: number; burst: number; fooled: number; fooledX: number; fooledZ: number; cutT: number; holdT: number; noise: number; passCd: number; seenShot: number; plan: 'drive' | 'pull' | 'three'; rush: boolean; sized: boolean; spot: number }
export interface OopJob { at: number; T: number; self: boolean; move: ActionId; started: boolean; dead: number }

export interface Pl {
  kind: MoveDef['kind'];                   // of the current action, kept by setAction
  serial: number;                          // counts actions, so others can tell a new one from the one they already reacted to
  runUp: number;                           // seconds left of a dunk run-up: SHOOT came a little early
  i: number; s: PlayerState; g: Geo; st: Stats; atk: 1 | -1;
  pad: Pad; was: { shoot: boolean; pass: boolean; trick: boolean };
  bufShoot: number; bufPass: number; bufTrick: number; trickTurbo: boolean;
  air: boolean; vy: number; gy: number; fly: Fly | null; landHard: boolean;
  slowT: number; stealCd: number; shoveCd: number; jumpCd: number; safeT: number; ankleSafe: number; noGrab: number; mash: number; burstT: number;
  combo: number; comboT: number; lastTrick: ActionId | null; same: number; trickSeen: boolean; dashX: number; dashZ: number; trickYaw: number;
  handsUp: boolean; gassed: boolean; faceT: number; faceYaw: number; swiped: boolean;
  shot: ShotTry | null; oop: OopJob | null; blockRolled: boolean; possT: number; dribbled: boolean; passTo: number; passOop: boolean;
  // ball in hand: decaying offset between the authored path and where the ball really was when the action began
  reblend: boolean; bt: number; bT: number; ox: number; oy: number; oz: number; ovx: number; ovy: number; ovz: number;
  dFwd: number; dLow: number; yv: number; running: boolean; sx: number; sz: number;
  stride: number; ai: AiMem; auto: boolean; ax: number; az: number; aFace: number; aSpeed: number;
  histX: Float32Array; histZ: Float32Array;
}
export interface ShotInfo { idx: number; team: TeamId; kind: 'jumper' | 'layup' | 'dunk' | 'oop'; three: boolean; sig: boolean; make: boolean; swish: boolean; t: number; touched: boolean; assist: number; missed: boolean }
export interface PassInfo { from: number; to: number; t: number; T: number; oop: boolean; self: boolean; tried: number; boardT: number; qx: number; qy: number; qz: number }

export interface World {
  cfg: MatchConfig; s: MatchState; rng: Rng; ps: Pl[]; ev: GameEvent[]; free: Free;
  shot: ShotInfo | null; pass: PassInfo | null; ctl: [number, number]; levels: [number, number]; practice: boolean;
  lastTouch: number; lastPass: { from: number; to: number; time: number }; looseT: number; missT: number;
  receiver: number; restartTeam: TeamId; hypeTold: [boolean, boolean]; fire: boolean[]; overT: number; chaser: number[]; path: PathOut; bpx: number; bpy: number; bpz: number; stallT: number; kicked: boolean; victim: number; homeX: number; marks: number[]; marksT: number; spotsT: number; landX: number; landZ: number; landT: number;
}
export const HIST = 48;
export const MV: Record<ActionId, MoveDef> = MOVES;
const newMem = (): AiMem => ({ think: 0, mode: '', modeT: 0, tx: 0, tz: 0, side: 1, relAt: 0.46, jumpAt: -1, stealAt: 0, trickCd: 0, burst: 0, fooled: 0, fooledX: 0, fooledZ: 0, cutT: 0, holdT: 0, noise: 0, passCd: 0, seenShot: -1, plan: 'drive', rush: false, sized: false, spot: -1 });

/** Bot level per team. Team-mates of a lone side of humans are never worse than 'baller': they are there to help. */
function teamLevels(cfg: MatchConfig): [number, number] {
  const l = cfg.practice ? 0 : { rookie: 0, baller: 1, legend: 2 }[cfg.difficulty], a = cfg.humans.some(h => h.team === 0), b = cfg.humans.some(h => h.team === 1);
  return [a && !b ? Math.max(1, l) : l, b && !a ? Math.max(1, l) : l];
}

export function createWorld(cfg: MatchConfig): World {
  const rng = new Rng(cfg.seed), ps: Pl[] = [];
  for (const team of [0, 1] as TeamId[]) cfg.teams[team].forEach((char, slot) => {
    const g = geoOf(char), i = ps.length, atk = team === 0 ? 1 : -1;
    const s: PlayerState = {
      idx: i, char, team, slot, human: null, pos: { x: -atk * 3, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: atk * Math.PI / 2, action: 'move', t: 0, dur: Infinity, variant: 0, dir: 1,
      hand: 'R', dribble: 0, ballHands: 'none', turboOn: false, turbo: 1, charge: 0, look: { x: 0, y: 1.5, z: 0 }, mood: 'calm',
    };
    ps.push({
      kind: 'loop', serial: 0, runUp: 0, i, s, g, st: g.def.stats, atk, pad: { mx: 0, mz: 0, shoot: false, pass: false, trick: false, turbo: false, passTo: -1, trickId: null, trickSide: 0 }, was: { shoot: false, pass: false, trick: false },
      bufShoot: 0, bufPass: 0, bufTrick: 0, trickTurbo: false, air: false, vy: 0, gy: 14, fly: null, landHard: false,
      slowT: 0, stealCd: 0, shoveCd: 0, jumpCd: 0, safeT: 0, ankleSafe: 0, noGrab: 0, mash: 0, burstT: 0, combo: 0, comboT: 0, lastTrick: null, same: 0, trickSeen: false, dashX: 0, dashZ: 0, trickYaw: 0,
      handsUp: false, gassed: false, faceT: 0, faceYaw: 0, swiped: false, shot: null, oop: null, blockRolled: false, possT: 0, dribbled: false, passTo: -1, passOop: false,
      reblend: false, bt: 1, bT: 0, ox: 0, oy: 0, oz: 0, ovx: 0, ovy: 0, ovz: 0, dFwd: 0, dLow: 0, yv: 0, running: false, sx: 0, sz: 0, stride: i * 0.31, ai: newMem(), auto: false, ax: 0, az: 0, aFace: NaN, aSpeed: 1,
      histX: new Float32Array(HIST), histZ: new Float32Array(HIST),
    });
  });
  const w: World = {
    cfg, rng, ps, ev: [], free: newFree(), shot: null, pass: null, ctl: [-1, -1], levels: teamLevels(cfg), practice: !!cfg.practice,
    lastTouch: -1, lastPass: { from: -1, to: -1, time: -99 }, looseT: 0, missT: -1, receiver: -1, restartTeam: 0, hypeTold: [false, false], fire: ps.map(() => false), overT: 0, chaser: [-1, -1],
    path: { x: 0, y: 0, z: 0, hands: 'none' }, bpx: 0, bpy: 1, bpz: 0, stallT: 0, kicked: false, victim: -1, homeX: 0, marks: ps.map(() => -1), marksT: 0, spotsT: 0, landX: 0, landZ: 0, landT: 0,
    s: {
      tick: 0, time: 0, phase: 'intro', phaseT: 0, score: [0, 0], hype: [0, 0], shotClock: cfg.shotClock, possession: 0, players: ps.map(p => p.s),
      ball: { pos: { x: 0, y: 1, z: 0 }, vel: { x: 0, y: 0, z: 0 }, spin: { x: 0, y: 0, z: 0 }, holder: -1, mode: 'dead', fire: false },
      stats: ps.map(() => ({ pts: 0, fgm: 0, fga: 0, threes: 0, dunks: 0, ast: 0, reb: 0, stl: 0, blk: 0, ankles: 0, tricks: 0 })), streak: ps.map(() => 0), winner: null, mvp: 0,
    },
  };
  for (const h of cfg.humans) {
    const p = ps.find(q => q.s.team === h.team && q.s.human === null); if (!p) continue;
    p.s.human = h.id; w.ctl[h.id] = p.i;
  }
  return w;
}

// ---------- small shared helpers ----------
export const holder = (w: World): Pl | null => (w.s.ball.holder >= 0 ? w.ps[w.s.ball.holder] : null);
export const has = (w: World, p: Pl) => w.s.ball.holder === p.i;
export const rimX = (p: Pl) => p.atk * COURT.hoopX;
export const distRim = (p: Pl) => hyp(p.s.pos.x - rimX(p), p.s.pos.z);
export const dist = (a: Pl, b: Pl) => hyp(a.s.pos.x - b.s.pos.x, a.s.pos.z - b.s.pos.z);
export const kindOf = (p: Pl) => p.kind;
export const stunned = (p: Pl) => p.s.action === 'stumble' || p.s.action === 'ankleBreak' || p.s.action === 'shotBlocked';

export function setAction(p: Pl, id: ActionId, dur = MOVES[id].dur, variant = 0) {
  const s = p.s; s.action = id; p.kind = MV[id].kind; s.t = 0; s.dur = dur; s.variant = variant; p.reblend = true; p.swiped = false; p.serial++;
  if (id !== 'jumper') { s.charge = 0; p.shot = null; }
}
export function face(p: Pl, x: number, z: number, secs = 0.3) { p.faceT = secs; p.faceYaw = Math.atan2(x - p.s.pos.x, z - p.s.pos.z); }
export function other(h: Hand): Hand { return h === 'L' ? 'R' : 'L'; }
export function nearestFoe(w: World, p: Pl): Pl | null {
  let best: Pl | null = null, bd = 99;
  for (const q of w.ps) if (q.s.team !== p.s.team) { const d = dist(p, q); if (d < bd) { bd = d; best = q; } }
  return best;
}
export function addHype(w: World, team: TeamId, v: number) {
  if (w.s.phase === 'over') return;
  const h = w.s.hype; h[team] = Math.min(1, h[team] + v * (w.practice ? 2.5 : 1.12 - 0.14 * w.cfg.teams[team].length));
  if (h[team] >= 1 && !w.hypeTold[team]) { w.hypeTold[team] = true; w.ev.push({ type: 'hypeFull', team }); }
}
export const humanOf = (w: World, i: number): HumanId | null => (w.ctl[0] === i ? 0 : w.ctl[1] === i ? 1 : null);
/** Hands a human the control of another team-mate. */
export function control(w: World, h: HumanId, to: number) {
  const from = w.ctl[h]; if (from === to || from < 0) return;
  w.ps[from].s.human = null; w.ps[from].ai.think = 0; w.ctl[h] = to; w.ps[to].s.human = h;
  const p = w.ps[to]; p.bufShoot = p.bufPass = p.bufTrick = 0; p.was.shoot = p.was.pass = p.was.trick = true;   // a held button does not fire on the new player
  w.ev.push({ type: 'switch', human: h, to });
}
/** A team's new ball handler is always human if a human is available to take over. */
export function controlHandler(w: World, i: number) {
  if (humanOf(w, i) !== null) return;
  const team = w.ps[i].s.team, a = w.ctl[0] >= 0 && w.ps[w.ctl[0]].s.team === team, b = w.ctl[1] >= 0 && w.ps[w.ctl[1]].s.team === team;
  if (a && b) control(w, dist(w.ps[w.ctl[0]], w.ps[i]) <= dist(w.ps[w.ctl[1]], w.ps[i]) ? 0 : 1, i);
  else if (a) control(w, 0, i); else if (b) control(w, 1, i);
}
