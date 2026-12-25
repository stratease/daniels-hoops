// Free flight of the ball: gravity, spin, floor, rim torus, backboard box, hoop pole, fence, net. No randomness, so flights can be simulated ahead.
import { COURT } from '../core/types';
import { PAD_R, PAD_TOP, PIPE_R, PIPE_TOP, POLE_X } from './pole';

export const G = 10.4;                       // a touch heavier than real: rebounds come down sooner
const BR = COURT.ballR, TUBE = 0.011, SUB = 4, RY = COURT.rimY;
export const FENCE_X = COURT.length / 2 + COURT.fencePad, FENCE_Z = COURT.width / 2 + COURT.fencePad;
export const BOARD_X1 = COURT.boardX + 0.05;
export const HIT = { floor: 1, rim: 2, board: 4, fence: 8, in0: 16, in1: 32 } as const;   // in0: through the hoop team 0 attacks (+X)

export interface Free { x: number; y: number; z: number; vx: number; vy: number; vz: number; wx: number; wy: number; wz: number; net: number; rimT: number; noRim: boolean }
export const newFree = (): Free => ({ x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, net: 0, rimT: 0, noRim: false });
export const impact = { speed: 0, x: 0, y: 0, z: 0 };   // details of the strongest contact of the last step

function bounce(b: Free, nx: number, ny: number, nz: number, e: number, f: number): number {
  const vn = b.vx * nx + b.vy * ny + b.vz * nz; if (vn >= 0) return 0;
  const rx = -nx * BR, ry = -ny * BR, rz = -nz * BR;
  const cx = b.vx + b.wy * rz - b.wz * ry, cy = b.vy + b.wz * rx - b.wx * rz, cz = b.vz + b.wx * ry - b.wy * rx;
  const tx = -f * (cx - vn * nx), ty = -f * (cy - vn * ny), tz = -f * (cz - vn * nz), k = 1.5 / (BR * BR);
  b.vx += -(1 + e) * vn * nx + tx; b.vy += -(1 + e) * vn * ny + ty; b.vz += -(1 + e) * vn * nz + tz;
  b.wx += (ry * tz - rz * ty) * k; b.wy += (rz * tx - rx * tz) * k; b.wz += (rx * ty - ry * tx) * k;
  return -vn;
}
function hit(b: Free, s: number) { if (s > impact.speed) { impact.speed = s; impact.x = b.x; impact.y = b.y; impact.z = b.z; } }

const EDGE_X = COURT.length / 2 + COURT.playPad + 0.3, EDGE_Z = COURT.width / 2 + COURT.playPad + 0.3, SLOPE = 3.5, SPRING = 2.6;
function fence(b: Free, nx: number, nz: number): number {
  const s = bounce(b, nx, 0, nz, 0.62, 0.12), out = b.vx * nx + b.vz * nz; if (out < SPRING) { b.vx += nx * (SPRING - out); b.vz += nz * (SPRING - out); }
  if (s <= 0.3) return 0; hit(b, s); return HIT.fence;
}

/** Advances one tick; returns HIT flags. */
export function stepFree(b: Free, dt: number): number {
  const h = dt / SUB; let flags = 0; impact.speed = 0;
  for (let n = 0; n < SUB; n++) {
    b.vy -= G * h; const oy = b.y;
    b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
    if (b.y < BR) {
      b.y = BR; const s = bounce(b, 0, 1, 0, b.vy < -1 ? 0.74 : 0.3, 0.16); if (s > 0.35) { flags |= HIT.floor; hit(b, s); }
      const roll = 1 - 0.9 * h; b.vx *= roll; b.vz *= roll;
    }
    // Players stop at playPad but the ball does not, so the strip along the fence must never keep it: springy fence, floor sloping back in.
    if (b.x > FENCE_X - BR) { b.x = FENCE_X - BR; flags |= fence(b, -1, 0); } else if (b.x < BR - FENCE_X) { b.x = BR - FENCE_X; flags |= fence(b, 1, 0); }
    if (b.z > FENCE_Z - BR) { b.z = FENCE_Z - BR; flags |= fence(b, 0, -1); } else if (b.z < BR - FENCE_Z) { b.z = BR - FENCE_Z; flags |= fence(b, 0, 1); }
    if (b.y < 1) {
      if (b.x > EDGE_X) b.vx -= SLOPE * h; else if (b.x < -EDGE_X) b.vx += SLOPE * h;
      if (b.z > EDGE_Z) b.vz -= SLOPE * h; else if (b.z < -EDGE_Z) b.vz += SLOPE * h;
    }
    const side = b.x > 0 ? 1 : -1, ax = b.x * side; if (b.net > 0) b.net = Math.max(0, b.net - h);
    if (ax > 12.8 && b.y < PIPE_TOP && Math.abs(b.z) < 0.6) {   // the pole; a ball behind it rolls out to one side, where people can get it
      const dx = ax - POLE_X, R = (b.y < PAD_TOP ? PAD_R : PIPE_R) + BR, d = Math.sqrt(dx * dx + b.z * b.z);
      if (d < R) { const nx = d > 1e-4 ? dx / d : -1, nz = d > 1e-4 ? b.z / d : 0; b.x += side * nx * (R - d); b.z += nz * (R - d); const s = bounce(b, side * nx, 0, nz, 0.5, 0.12); if (s > 0.3) { flags |= HIT.fence; hit(b, s); } }
      if (b.y < 1 && dx > 0.05) b.vz += (b.z >= 0 ? 3 : -3) * h;
    }
    if (ax < 9.8 || b.y < 2.2) continue;
    // backboard
    if (b.y > COURT.boardY0 - BR && b.y < COURT.boardY1 + BR && ax > COURT.boardX - BR && ax < BOARD_X1 + BR && Math.abs(b.z) < COURT.boardHalfW + BR) {
      const qx = Math.min(Math.max(ax, COURT.boardX), BOARD_X1), qy = Math.min(Math.max(b.y, COURT.boardY0), COURT.boardY1), qz = Math.min(Math.max(b.z, -COURT.boardHalfW), COURT.boardHalfW);
      let dx = ax - qx, dy = b.y - qy, dz = b.z - qz, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < BR) {
        if (d < 1e-5) { dx = -1; dy = 0; dz = 0; d = 1; b.x = side * (COURT.boardX - BR); } else { dx /= d; dy /= d; dz /= d; b.x += side * dx * (BR - d); b.y += dy * (BR - d); b.z += dz * (BR - d); }
        const s = bounce(b, side * dx, dy, dz, 0.66, 0.1); if (s > 0.25) { flags |= HIT.board; hit(b, s); }
      }
    }
    const cx = b.x - side * COURT.hoopX, cz = b.z, r = Math.sqrt(cx * cx + cz * cz), inside = r < COURT.rimR;
    if (inside && oy >= RY && b.y < RY && !b.net) { flags |= side > 0 ? HIT.in0 : HIT.in1; b.net = 0.32; }
    if (b.net > 0) {   // the net takes the pace off the ball
      const k = 1 - 9 * h; b.vx *= k; b.vz *= k; if (b.vy < -3.4) b.vy += (-3.4 - b.vy) * 14 * h;
    } else if (!b.noRim && r > 0.02) {   // rim
      const ux = cx / r, uz = cz / r, dx = cx - ux * COURT.rimR, dy = b.y - RY, dz = cz - uz * COURT.rimR, d = Math.sqrt(dx * dx + dy * dy + dz * dz), lim = BR + TUBE;
      if (d < lim && d > 1e-5) {
        const nx = dx / d, ny = dy / d, nz = dz / d; b.x += nx * (lim - d); b.y += ny * (lim - d); b.z += nz * (lim - d);
        const s = bounce(b, nx, ny, nz, 0.52, 0.12); if (s > 0.25) { flags |= HIT.rim; hit(b, s); }
      }
    }
    // a ball that settles on the rim or between rim and board rolls off
    if (b.y > RY - 0.1 && b.y < RY + 0.35 && r < 0.6) { b.rimT += h; if (b.rimT > 0.7) { b.vx -= side * 2.4 * h; b.vz += (b.z >= 0 ? 1 : -1) * 2 * h; b.vy += 1.5 * h; } } else b.rimT = 0;
  }
  return flags;
}

/** Velocity that takes a ball from p to q in T seconds. */
export function lob(b: Free, qx: number, qy: number, qz: number, T: number) { b.vx = (qx - b.x) / T; b.vz = (qz - b.z) / T; b.vy = (qy - b.y) / T + 0.5 * G * T; }
/** Flight time of an arc that peaks at height `top`. */
export const arcTime = (y0: number, y1: number, top: number) => Math.sqrt(2 * Math.max(0.01, top - y0) / G) + Math.sqrt(2 * Math.max(0.01, top - y1) / G);

const sim = newFree();
export const flight = { scored: 0, rim: 0, board: 0, contactT: 9, endT: 9, x: 0, z: 0, stuck: false };
/** Looks ahead: does this flight score, what does it touch, where and when does it come down to catching height? */
export function preview(b: Free, max = 3.2) {
  Object.assign(sim, b); flight.scored = 0; flight.rim = 0; flight.board = 0; flight.contactT = 9; flight.endT = 9; flight.stuck = false;
  const n = Math.round(max * 60);
  for (let i = 1; i <= n; i++) {
    const f = stepFree(sim, 1 / 60);
    if (f & HIT.rim) flight.rim++; if (f & HIT.board) flight.board++; if (f & (HIT.rim | HIT.board) && flight.contactT > 8) flight.contactT = i / 60;
    if (f & (HIT.in0 | HIT.in1)) { flight.scored = f & HIT.in0 ? 1 : 2; flight.endT = i / 60; break; }
    if (f & HIT.floor || (sim.y < 2 && sim.vy < 0)) { flight.endT = i / 60; break; }
  }
  flight.x = sim.x; flight.z = sim.z; flight.stuck = flight.endT > 8; return flight;
}
