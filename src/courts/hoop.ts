// Street hoop: steel pole and arm, board, rim on a spring, rope net with a small verlet sim.
import * as THREE from 'three';
import { plainDepth } from '../render/prepass';
import { flatMat, litMat, white } from './mat';
import { COURT } from '../core/types';
import type { BallState } from '../core/types';

export interface HoopStyle {
  board: THREE.Texture; clear?: boolean;           // clear = see through acrylic
  pole: string; pad: [string, string]; rim: string; net: [string, string]; edge: [string, string]; edgeGlow: number; snow?: boolean;   // [hoop at -X, hoop at +X]
}
const COLS = 12, ROWS = 7, NODES = COLS * ROWS;

class Net {
  p = new Float32Array(NODES * 3); q = new Float32Array(NODES * 3); rest = new Float32Array(NODES * 3); a: number[] = []; b: number[] = []; len: number[] = [];
  mesh: THREE.Mesh; energy = 1; private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute; private acc = 0; private segs: [number, number][] = []; private wasIn = false; private lazy = 0;
  constructor(readonly cx: number, readonly cy: number, mat: THREE.Material, cols: [string, string]) {
    const R = COURT.rimR - 0.004;
    for (let r = 0; r < ROWS; r++) { const t = r / (ROWS - 1), rad = R * (1 - 0.47 * Math.pow(t, 0.8)) + (t > 0.8 ? (t - 0.8) * 0.07 : 0), y = -0.012 - t * 0.43; for (let c = 0; c < COLS; c++) { const an = ((c + (r & 1) * 0.5) / COLS) * Math.PI * 2, i = (r * COLS + c) * 3; this.rest[i] = Math.cos(an) * rad; this.rest[i + 1] = y; this.rest[i + 2] = Math.sin(an) * rad; } }
    this.p.set(this.rest); this.q.set(this.rest);
    const id = (r: number, c: number) => r * COLS + ((c + COLS) % COLS), link = (i: number, j: number, k = 1) => { this.a.push(i); this.b.push(j); const d = Math.hypot(this.rest[i * 3] - this.rest[j * 3], this.rest[i * 3 + 1] - this.rest[j * 3 + 1], this.rest[i * 3 + 2] - this.rest[j * 3 + 2]); this.len.push(d * k); };
    for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS; c++) { const j = id(r + 1, c), k = id(r + 1, (r & 1) ? c + 1 : c - 1); link(id(r, c), j); link(id(r, c), k); this.segs.push([id(r, c), j], [id(r, c), k]); }
    for (let c = 0; c < COLS; c++) this.segs.push([id(ROWS - 1, c), id(ROWS - 1, c + 1)]);
    const n = this.segs.length, g = new THREE.BufferGeometry(), idx: number[] = [], col = new Float32Array(n * 6 * 3), c0 = new THREE.Color(cols[0]), c1 = new THREE.Color(cols[1]);
    this.segs.forEach((s, i) => { const o = i * 6; for (let k = 0; k < 3; k++) { const l = (k + 1) % 3; idx.push(o + k, o + l, o + 3 + k, o + l, o + 3 + l, o + 3 + k); } const row = (s[0] / COLS) | 0, cc = row % 2 ? c1 : c0; for (let k = 0; k < 6; k++) cc.toArray(col, (o + k) * 3); });
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 18), 3).setUsage(THREE.DynamicDrawUsage); this.nor = new THREE.BufferAttribute(new Float32Array(n * 18), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.25, 0), 0.7);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = true; this.mesh.customDepthMaterial = plainDepth; this.mesh.userData.moves = true; this.write();
  }
  kick(vy: number, side: number) { for (let r = 1; r < ROWS; r++) { const k = (r / (ROWS - 1)) ** 1.6; for (let c = 0; c < COLS; c++) { const i = (r * COLS + c) * 3; this.q[i + 1] -= vy * k; this.q[i] += side * k * (0.6 + 0.4 * Math.sin(c * 2.1)); this.q[i + 2] += side * k * 0.6 * Math.cos(c * 1.7); } } this.energy = 1; }
  update(dt: number, ball: BallState | null, tilt: number, wind: number, time: number) {
    const bx = ball ? ball.pos.x - this.cx : 99, by = ball ? ball.pos.y - this.cy : 99, bz = ball ? ball.pos.z : 99, near = bx * bx + bz * bz < 0.25 && by > -0.75 && by < 0.3;
    if (near) this.energy = 1; if (this.energy < 0.03 && (!wind || (++this.lazy + (this.cx > 0 ? 2 : 0)) % 4)) return; this.acc = Math.min(this.acc + dt, 0.05); const H = 1 / 120; let did = false;
    while (this.acc >= H) { this.acc -= H; did = true; const p = this.p, q = this.q, rs = this.rest; let e = 0;
      for (let i = COLS * 3; i < NODES * 3; i += 3) { const row = i / 3 / COLS, stiff = 0.012 + 0.0025 * (ROWS - row); for (let k = 0; k < 3; k++) { const v = (p[i + k] - q[i + k]) * 0.972; q[i + k] = p[i + k]; p[i + k] += v + (rs[i + k] - p[i + k]) * stiff; if (v > 0 ? v > e : -v > e) e = v > 0 ? v : -v; } p[i + 1] -= 0.00025; p[i] += wind * 0.00006 * Math.sin(time * 1.7 + row); }
      for (let c = 0; c < COLS * 3; c += 3) { p[c] = rs[c]; p[c + 1] = rs[c + 1] - tilt * (rs[c] * Math.sign(this.cx) * -1 + 0.4); p[c + 2] = rs[c + 2]; q[c] = p[c]; q[c + 1] = p[c + 1]; q[c + 2] = p[c + 2]; }
      if (near && ball) { const R = COURT.ballR + 0.01, vy = ball.vel.y * H; for (let i = COLS * 3; i < NODES * 3; i += 3) { const x = p[i] - bx, y = p[i + 1] - by, z = p[i + 2] - bz, d2 = x * x + y * y + z * z; if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-4, h = Math.hypot(x, z) || 1e-4, u = R / d; p[i] = bx + x * u + (x / h) * 0.002; p[i + 1] = by + y * u + vy * 0.35; p[i + 2] = bz + z * u + (z / h) * 0.002; } } }
      for (let it = 0; it < 3; it++) for (let s = 0; s < this.a.length; s++) { const i = this.a[s] * 3, j = this.b[s] * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-4, L = this.len[s]; if (d <= L * 0.8) continue; const f = (d - L) / d, w = d > L ? 0.5 : 0.12, fi = i < COLS * 3 ? 0 : 1, m = (f * w * 2) / (1 + fi) * 0.9; if (fi) { p[i] += x * m * 0.5 * 1; p[i + 1] += y * m * 0.5; p[i + 2] += z * m * 0.5; p[j] -= x * m * 0.5; p[j + 1] -= y * m * 0.5; p[j + 2] -= z * m * 0.5; } else { p[j] -= x * m * 0.5; p[j + 1] -= y * m * 0.5; p[j + 2] -= z * m * 0.5; } }
      this.energy = Math.max(e * 40, this.energy * 0.985); }
    const inside = near && by < -0.1 && by > -0.5; if (this.wasIn && !inside && by <= -0.5 && ball && ball.vel.y < -1.5) this.kick(Math.min(0.011, 0.0018 * -ball.vel.y), 0.0009 * Math.sin(time * 50)); this.wasIn = inside;
    if (did) this.write();
  }
  private write() {
    const P = this.pos.array as Float32Array, N = this.nor.array as Float32Array, p = this.p, R = 0.0062; let o = 0;
    for (const [a, b] of this.segs) { const i = a * 3, j = b * 3, ax = p[i], ay = p[i + 1], az = p[i + 2], bx = p[j], by = p[j + 1], bz = p[j + 2]; let dx = bx - ax, dy = by - ay, dz = bz - az; const l = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1); dx *= l; dy *= l; dz *= l;
      let ux = ax + bx, uz = az + bz; const h = 1 / (Math.sqrt(ux * ux + uz * uz) || 1); ux *= h; uz *= h; const k = ux * dx + uz * dz; let u0 = ux - dx * k, u1 = -dy * k, u2 = uz - dz * k; const ul = 1 / (Math.sqrt(u0 * u0 + u1 * u1 + u2 * u2) || 1); u0 *= ul; u1 *= ul; u2 *= ul; const v0 = dy * u2 - dz * u1, v1 = dz * u0 - dx * u2, v2 = dx * u1 - dy * u0;
      for (let e = 0; e < 2; e++) for (let s = 0; s < 3; s++) { const c = CS[s * 2], q = CS[s * 2 + 1], x = u0 * c + v0 * q, y = u1 * c + v1 * q, z = u2 * c + v2 * q; P[o] = (e ? bx : ax) + x * R; P[o + 1] = (e ? by : ay) + y * R; P[o + 2] = (e ? bz : az) + z * R; N[o] = x; N[o + 1] = y; N[o + 2] = z; o += 3; } }
    this.pos.needsUpdate = true; this.nor.needsUpdate = true;
  }
}
const CS = [0, 2.094, 4.189].flatMap(a => [Math.cos(a), Math.sin(a)]);

interface Part { g: THREE.BufferGeometry; c: string }
/** Merges coloured parts into one vertex coloured geometry. */
export function mergeParts(parts: Part[]): THREE.BufferGeometry {
  let n = 0, m = 0; for (const p of parts) { n += p.g.attributes.position.count; m += p.g.index ? p.g.index.count : p.g.attributes.position.count; }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Uint32Array(m), c = new THREE.Color(); let v = 0, k = 0;
  for (const p of parts) { const q = p.g.attributes.position.count; P.set(p.g.attributes.position.array as any, v * 3); N.set(p.g.attributes.normal.array as any, v * 3); c.set(p.c); for (let i = 0; i < q; i++) c.toArray(C, (v + i) * 3); if (p.g.index) for (let i = 0; i < p.g.index.count; i++) I[k++] = v + p.g.index.getX(i); else for (let i = 0; i < q; i++) I[k++] = v + i; v += q; p.g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
const cylBetween = (a: THREE.Vector3, b: THREE.Vector3, r: number, n = 10) => { const L = a.distanceTo(b), g = new THREE.CylinderGeometry(r, r, L, n, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; };
const boxAt = (w: number, h: number, d: number, x: number, y: number, z: number) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };

export class Hoop {
  group = new THREE.Group(); private boardG = new THREE.Group(); private rimG = new THREE.Group(); private net: Net; private ang = 0; private vel = 0; private sway = 0; private swayV = 0; private flash = 0; private edgeMat: THREE.MeshBasicMaterial; private base: THREE.Color; private own: { dispose(): void }[] = [];
  /** s = +1 for the hoop at +X. */
  constructor(readonly s: 1 | -1, st: HoopStyle) {
    const X = s * COURT.boardX, V = (x: number, y: number, z: number) => new THREE.Vector3(s * x, y, z), k = s > 0 ? 1 : 0, px = 13.2, by = (COURT.boardY0 + COURT.boardY1) / 2, H = COURT.boardY1 - COURT.boardY0, W = COURT.boardHalfW * 2;
    const steel = litMat({ rough: 0.5, metal: 0.15 }); this.own.push(steel);
    // pole, gooseneck and padding stay still
    const parts: Part[] = [], add = (g: THREE.BufferGeometry, c: string) => parts.push({ g, c });
    add(cylBetween(V(px, 0, 0), V(px, 3.15, 0), 0.085, 14), st.pole); add(boxAt(0.5, 0.05, 0.5, s * px, 0.025, 0), '#3a3d44'); for (const a of [-1, 1]) for (const c of [-1, 1]) add(boxAt(0.05, 0.05, 0.05, s * (px + a * 0.19), 0.07, c * 0.19), '#8b8f98');
    const el = [V(px, 3.1, 0), V(px - 0.06, 3.42, 0), V(px - 0.34, 3.62, 0), V(COURT.boardX + 0.16, 3.62, 0)]; for (let i = 0; i < 3; i++) add(cylBetween(el[i], el[i + 1], 0.075, 12), st.pole); for (let i = 0; i < 3; i++) { const b = new THREE.SphereGeometry(0.076, 12, 8); b.translate(el[i].x, el[i].y, 0); add(b, st.pole); }
    add(cylBetween(V(px, 2.5, 0), V(COURT.boardX + 0.14, 3.2, 0), 0.036, 8), st.pole);
    const pad = new THREE.CylinderGeometry(0.19, 0.19, 1.85, 18, 1); pad.translate(s * px, 1.08, 0); add(pad, st.pad[k]); for (const y of [0.36, 1.08, 1.8]) { const r = new THREE.CylinderGeometry(0.194, 0.194, 0.05, 18, 1, true); r.translate(s * px, y, 0); add(r, '#f4f1e8'); }
    const cap = new THREE.CylinderGeometry(0.1, 0.19, 0.06, 18); cap.translate(s * px, 2.03, 0); add(cap, st.pad[k]);
    if (st.snow) { const g = new THREE.CapsuleGeometry(0.06, 1.7, 4, 10); g.rotateZ(Math.PI / 2); g.scale(1, 0.6, 1); g.translate(s * 12.0, 3.7, 0); add(g, '#eef4ff'); const h = new THREE.SphereGeometry(0.2, 14, 6, 0, 7, 0, 1.6); h.scale(1, 0.5, 1); h.translate(s * px, 2.05, 0); add(h, '#eef4ff'); }
    const poleM = new THREE.Mesh(mergeParts(parts), steel); poleM.castShadow = poleM.receiveShadow = true; this.group.add(poleM); this.own.push(poleM.geometry);
    // board
    const F: Part[] = [], f = (g: THREE.BufferGeometry, c: string) => F.push({ g, c }), t = 0.045, back = 0.035;
    f(boxAt(0.05, t, W + t * 2, s * (0.02), -H / 2 - t / 2, 0), st.pole); f(boxAt(0.05, t, W + t * 2, s * 0.02, H / 2 + t / 2, 0), st.pole); for (const z of [-1, 1]) f(boxAt(0.05, H, t, s * 0.02, 0, z * (W / 2 + t / 2)), st.pole);
    f(boxAt(0.05, 0.06, W * 0.86, s * (back + 0.035), -0.28, 0), st.pole); f(boxAt(0.05, 0.06, W * 0.86, s * (back + 0.035), 0.24, 0), st.pole); for (const z of [-0.32, 0.32]) f(boxAt(0.05, 0.62, 0.05, s * (back + 0.05), -0.02, z), st.pole); f(boxAt(0.1, 0.3, 0.3, s * 0.12, 0.05, 0), st.pole);
    f(boxAt(0.05, 0.1, W * 0.99, s * 0.0, -H / 2 - 0.075, 0), st.pad[k]);
    if (st.snow) { const g = new THREE.CapsuleGeometry(0.06, W - 0.04, 4, 10); g.rotateX(Math.PI / 2); g.scale(0.9, 0.85, 1); g.translate(s * 0.02, H / 2 + 0.05, 0); f(g, '#eef4ff'); }
    this.boardG.position.set(X, by, 0); const frame = new THREE.Mesh(mergeParts(F), steel); frame.castShadow = frame.receiveShadow = true; this.boardG.add(frame); this.own.push(frame.geometry);
    const bg = white(new THREE.PlaneGeometry(W, H)); bg.setIndex([0, 2, 1, 2, 3, 1, 0, 1, 2, 2, 1, 3]); bg.rotateY(-s * Math.PI / 2); const bm = litMat({ map: st.board, rough: st.clear ? 0.12 : 0.55, clear: st.clear }); const board = new THREE.Mesh(bg, bm); board.castShadow = !st.clear; board.receiveShadow = !st.clear; if (st.clear) board.renderOrder = 7; this.boardG.add(board); this.own.push(bg, bm);
    // lit edge flashes on scores
    this.base = new THREE.Color(st.edge[k]).multiplyScalar(st.edgeGlow); this.edgeMat = flatMat(this.base); const E: Part[] = [], ew = 0.022; for (const y of [-1, 1]) E.push({ g: boxAt(0.012, ew, W, -s * 0.004, y * (H / 2 + 0.004), 0), c: '#fff' }); for (const z of [-1, 1]) E.push({ g: boxAt(0.012, H, ew, -s * 0.004, 0, z * (W / 2 + 0.004)), c: '#fff' }); const edge = new THREE.Mesh(mergeParts(E), this.edgeMat); this.boardG.add(edge); this.own.push(edge.geometry, this.edgeMat);
    // rim, hinged at the board
    const rd = COURT.boardX - COURT.hoopX, Rm: Part[] = [], ring = new THREE.TorusGeometry(COURT.rimR + 0.009, 0.0105, 8, 36); ring.rotateX(Math.PI / 2); ring.translate(-s * rd, 0, 0); Rm.push({ g: ring, c: st.rim }); const plate = boxAt(0.02, 0.16, 0.2, -s * 0.014, -0.03, 0); Rm.push({ g: plate, c: st.rim }, { g: boxAt(rd - COURT.rimR, 0.018, 0.13, -s * (rd - COURT.rimR) / 2, -0.004, 0), c: st.rim });
    for (const z of [-1, 1]) Rm.push({ g: cylBetween(new THREE.Vector3(-s * 0.01, -0.1, z * 0.07), new THREE.Vector3(-s * (rd - 0.16), -0.012, z * 0.15), 0.008, 6), c: st.rim }); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, h = new THREE.TorusGeometry(0.013, 0.0032, 4, 8); h.rotateY(-a); h.translate(-s * rd + Math.cos(a) * COURT.rimR, -0.013, Math.sin(a) * COURT.rimR); Rm.push({ g: h, c: st.rim }); }
    const rimMat = litMat({ rough: 0.42, metal: 0.2 }), rim = new THREE.Mesh(mergeParts(Rm), rimMat); rim.castShadow = true; this.rimG.position.set(X, COURT.rimY, 0); this.rimG.add(rim); this.own.push(rim.geometry, rimMat);
    const netMat = litMat({ rough: 1, glow: new THREE.Color(st.net[0]).multiplyScalar(0.12) }); this.net = new Net(s * COURT.hoopX, COURT.rimY, netMat, st.net); this.net.mesh.position.set(s * COURT.hoopX, COURT.rimY, 0); this.own.push(netMat, this.net.mesh.geometry);
    this.boardG.userData.moves = this.rimG.userData.moves = true; this.group.add(this.boardG, this.rimG, this.net.mesh);
  }
  hit(k: number) { this.vel += k; this.swayV += k * 0.12; }
  dunk(big: boolean) { this.vel += big ? 9 : 6.5; this.swayV += big ? 0.85 : 0.55; this.net.kick(big ? -0.016 : -0.012, 0.005); }
  swish() { this.net.kick(0.007, 0.0015); }
  light(col: string) { this.flash = 1; this.edgeMat.color.set(col); }
  update(dt: number, ball: BallState | null, time: number, wind: number) {
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let i = 0; i < n; i++) { this.vel += (-900 * this.ang - 9 * this.vel) * h; this.ang += this.vel * h; this.swayV += (-260 * this.sway - 5 * this.swayV) * h; this.sway += this.swayV * h; }
    this.ang = Math.max(-0.12, Math.min(0.4, this.ang)); this.rimG.rotation.z = this.s * this.ang; this.boardG.rotation.z = this.s * this.sway * 0.35; this.boardG.position.y = (COURT.boardY0 + COURT.boardY1) / 2 - Math.abs(this.sway) * 0.12;
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 0.9); const p = this.flash; _c.copy(this.edgeMat.color); this.edgeMat.color.lerp(this.base, 1 - Math.exp(-dt * 2.4)); if (p === 0) this.edgeMat.color.copy(this.base); else if (Math.sin(time * 34) > 0.2) this.edgeMat.color.multiplyScalar(1.02); }
    this.net.update(dt, ball, Math.sin(this.ang), wind, time);
  }
  dispose() { this.own.forEach(o => o.dispose()); }
}
const _c = new THREE.Color();
