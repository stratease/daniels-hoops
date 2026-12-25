// Standard-mapping gamepads: reading, dead zones and who owns which pad.
import type { PadButton } from '../core/api';

export interface PadSample { x: number; y: number; dir: PadButton | null; down: Record<'shoot' | 'pass' | 'trick' | 'turbo' | 'start', boolean>; any: boolean }
export const newSample = (): PadSample => ({ x: 0, y: 0, dir: null, down: { shoot: false, pass: false, trick: false, turbo: false, start: false }, any: false });

const DEAD = 0.22, FULL = 0.94;
/** Radial dead zone: direction is kept exactly, length is rescaled so slow walking starts right outside the dead zone. */
export function radial(x: number, y: number, out: { x: number; y: number }) {
  const r = Math.hypot(x, y); if (r <= DEAD) { out.x = out.y = 0; return; }
  const k = Math.min(1, (r - DEAD) / (FULL - DEAD)) / r; out.x = x * k; out.y = y * k;
}

const pressed = (g: Gamepad, i: number, at = 0.5) => { const b = g.buttons[i]; return !!b && (b.pressed || b.value > at); };
export function readPad(g: Gamepad, s: PadSample) {
  const d = s.down;
  d.shoot = pressed(g, 0); d.trick = pressed(g, 1); d.pass = pressed(g, 2); d.turbo = pressed(g, 7, 0.3) || pressed(g, 5); d.start = pressed(g, 9);
  radial(g.axes[0] ?? 0, g.axes[1] ?? 0, s);
  const dx = +pressed(g, 15) - +pressed(g, 14), dy = +pressed(g, 13) - +pressed(g, 12);
  if (dx || dy) { const k = dx && dy ? Math.SQRT1_2 : 1; s.x = dx * k; s.y = dy * k; }
  // menu direction: one axis at a time, with hysteresis so a resting thumb does not chatter
  const lim = s.dir ? 0.35 : 0.55, ax = Math.abs(s.x), ay = Math.abs(s.y);
  s.dir = Math.max(ax, ay) < lim ? null : ax > ay ? (s.x > 0 ? 'right' : 'left') : (s.y > 0 ? 'down' : 'up');
  s.any = d.shoot || d.trick || d.pass || d.turbo || d.start || ax > 0.3 || ay > 0.3;
}

/** owner[p] = gamepad index or -1. One pad goes to P2 so that P1 keeps the keyboard; a pad never changes hands because another one appears. */
export function assignPads(owner: [number, number], connected: number[]): [number, number] {
  const o: [number, number] = [connected.includes(owner[0]) ? owner[0] : -1, connected.includes(owner[1]) ? owner[1] : -1];
  const free = connected.filter(i => i !== o[0] && i !== o[1]);
  if (o[0] < 0 && o[1] < 0) { if (free.length >= 2) { o[0] = free[0]; o[1] = free[1]; } else if (free.length) o[1] = free[0]; return o; }
  for (const i of free) { if (o[1] < 0) o[1] = i; else if (o[0] < 0) o[0] = i; }
  return o;
}
