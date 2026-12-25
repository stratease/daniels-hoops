// Render-side view of the sim: interpolates between 60 Hz ticks at any display rate, and records a rolling buffer for replays.
import type { MatchState, PlayerState, BallState, Vec3 } from '../core/types';

const cv = (a: Vec3, b: Vec3) => { a.x = b.x; a.y = b.y; a.z = b.z; };
const lv = (o: Vec3, a: Vec3, b: Vec3, k: number) => { o.x = a.x + (b.x - a.x) * k; o.y = a.y + (b.y - a.y) * k; o.z = a.z + (b.z - a.z) * k; };
function copyPlayer(d: PlayerState, s: PlayerState) {
  const { pos, vel, look } = d; Object.assign(d, s); d.pos = pos; d.vel = vel; d.look = look;
  cv(pos, s.pos); cv(vel, s.vel); cv(look, s.look);
}
function copyBall(d: BallState, s: BallState) { cv(d.pos, s.pos); cv(d.vel, s.vel); cv(d.spin, s.spin); d.holder = s.holder; d.mode = s.mode; d.fire = s.fire; }
export interface Snap { players: PlayerState[]; ball: BallState }
export const cloneSnap = (s: MatchState): Snap => structuredClone({ players: s.players, ball: s.ball });
export function copySnap(d: Snap, s: Snap) { for (let i = 0; i < s.players.length; i++) copyPlayer(d.players[i], s.players[i]); copyBall(d.ball, s.ball); }

const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
export function lerpSnap(o: Snap, a: Snap, b: Snap, k: number) {
  for (let i = 0; i < b.players.length; i++) {
    const p = a.players[i], q = b.players[i], d = o.players[i];
    const hop = Math.abs(p.pos.x - q.pos.x) + Math.abs(p.pos.z - q.pos.z) > 1.2;   // teleport (restart): never smear
    copyPlayer(d, q);
    if (hop) continue;
    lv(d.pos, p.pos, q.pos, k); lv(d.vel, p.vel, q.vel, k); lv(d.look, p.look, q.look, k);
    d.yaw = p.yaw + wrap(q.yaw - p.yaw) * k;
    if (p.action === q.action && q.t >= p.t) d.t = p.t + (q.t - p.t) * k;
    let dq = q.dribble; if (dq < p.dribble - 0.5) dq += 1; d.dribble = (p.dribble + (dq - p.dribble) * k) % 1;
    d.charge = p.charge + (q.charge - p.charge) * k; d.turbo = p.turbo + (q.turbo - p.turbo) * k;
  }
  copyBall(o.ball, b.ball);
  if (Math.hypot(a.ball.pos.x - b.ball.pos.x, a.ball.pos.y - b.ball.pos.y, a.ball.pos.z - b.ball.pos.z) < 1.5) lv(o.ball.pos, a.ball.pos, b.ball.pos, k);
}

export class StateView {
  prev: Snap; cur: Snap; view: Snap;
  constructor(s: MatchState) { this.prev = cloneSnap(s); this.cur = cloneSnap(s); this.view = cloneSnap(s); }
  push(s: MatchState) { const t = this.prev; this.prev = this.cur; this.cur = t; copySnap(this.cur, s); }
  sample(k: number): Snap { lerpSnap(this.view, this.prev, this.cur, k); return this.view; }
}

/** Ring buffer of ticks for replays. */
export class Recorder {
  private ring: Snap[] = []; private n = 0; private out: Snap;
  constructor(s: MatchState, private size = 300) { this.out = cloneSnap(s); for (let i = 0; i < size; i++) this.ring.push(cloneSnap(s)); }
  push(s: Snap) { copySnap(this.ring[this.n % this.size], s); this.n++; }
  get end() { return this.n - 1; }
  get start() { return Math.max(0, this.n - this.size); }
  /** Interpolated snapshot at a fractional tick index. */
  at(f: number): Snap {
    const c = Math.min(Math.max(f, this.start), this.end), i = Math.floor(c), j = Math.min(i + 1, this.end);
    lerpSnap(this.out, this.ring[i % this.size], this.ring[j % this.size], c - i); return this.out;
  }
}
