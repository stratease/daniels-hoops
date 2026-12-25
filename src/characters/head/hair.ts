// Hair built from real silhouettes: scalp-following shells, helical ribbon curls, wisps, braids and long locks,
// all merged into one buffer. Vertex colour carries the tone (dark at the roots), a shared grey texture carries the strands.
import * as THREE from 'three';
import { add, Buf, canvas, clamp, cross, gauss, lerp, lin, mix3, noise3, norm, rng, smooth, sub, texture, type RGB, type V3 } from './kit';
import type { Head } from './sculpt';

export type HairTex = 'curl' | 'strand';
/** Atlas: the top half tiles in u and is opaque (shells), the bottom half holds cut-out cards. v here is texture v (0 bottom). */
export const DENSE = (t: number) => 0.515 + 0.47 * clamp(t);
export type Cell = [number, number, number, number];                   // u0, v0 (root), u1, v1 (tip)
const cell = (x: number, y: number, w: number, h: number): Cell => [x / 1024 + 0.005, 1 - (y + h) / 1024 + 0.003, (x + w) / 1024 - 0.005, 1 - y / 1024 - 0.005];
export const CELLS = {
  curls: [0, 1, 2].map(i => cell(i * 256, 512, 256, 256)), fuzz: [cell(768, 512, 256, 128), cell(768, 640, 256, 128)],
  spring: [0, 1, 2, 3].map(i => cell(0 + (i % 2) * 256, 768 + (i >> 1) * 128, 256, 128)), ring: [cell(512, 768, 256, 256), cell(768, 768, 256, 256)],
  lock: [0, 1, 2, 3, 4, 5].map(i => cell(i * 128, 512, 128, 512)), wisp: [6, 7].map(i => cell(i * 128, 512, 128, 512)),
};
const texCache = new Map<string, { map: THREE.Texture; bump: THREE.Texture }>();
type G2 = CanvasRenderingContext2D; const grey = (v: number, a = 1) => { const k = Math.round(clamp(v) * 255); return `rgba(${k},${k},${k},${a})`; };
/** One hair clump along a path: dark outline, body, broken highlight on top. Strokes are batched in runs to stay cheap. */
function clump(g: G2, pts: [number, number][], w: number, tone: number, hiAt: (t: number) => number, taper = 0.5) {
  const n = pts.length - 1, run = (i: number, j: number, col: string, ww: number) => { g.strokeStyle = col; g.lineWidth = Math.max(0.7, ww); g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); for (let k = i + 1; k <= j; k++) g.lineTo(pts[k][0], pts[k][1]); g.stroke(); }, W = (t: number) => w * (1 - taper * t * t), parts = 3;
  for (const [k, dv] of [[1, -0.3], [0.68, -0.04]] as const) for (let q = 0; q < parts; q++) { const i = Math.floor((q * n) / parts), j = Math.floor(((q + 1) * n) / parts); if (j > i) run(i, j, grey(tone + dv * 1.15), W((q + 0.5) / parts) * k); }
  for (const [lv, k, dv] of [[0.45, 0.6, 0.1], [0.78, 0.3, 0.32]] as const) { let i0 = -1; for (let i = 0; i <= n; i++) { const on = i < n && hiAt(i / n) > lv; if (on && i0 < 0) i0 = i; if (!on && i0 >= 0) { run(i0, i, grey(tone + dv), W(i0 / n) * k); i0 = -1; } } }
}
function drawCurl(g: G2, R: () => number, x: number, y: number, an: number, L: number, r: number, turns: number, w: number, tone: number) {
  const N = Math.round(8 + turns * 9), ph = R() * 6.28, hand = R() < 0.5 ? 1 : -1, pts: [number, number][] = [], bend = (R() - 0.5) * 0.9; let px = x, py = y; const ox = Math.cos(ph) * r * 0.25, oy = Math.sin(ph) * r * 0.25;
  for (let i = 0; i <= N; i++) { const t = i / N, a = ph + hand * t * turns * 6.283, q = r * (0.25 + 0.75 * smooth(0, 0.5, t)), d = an + bend * t, adv = L / N * (1 - 0.75 * smooth(0.55, 1, t)); px += Math.cos(d) * adv; py += Math.sin(d) * adv; pts.push([px + Math.cos(a) * q - ox, py + Math.sin(a) * q * 0.9 - oy]); }
  clump(g, pts, w, tone, t => 0.5 + 0.5 * Math.sin(ph + hand * t * turns * 6.283 - 0.9), 0.45);
}
function curlAtlas(g: G2, R: () => number) {
  g.fillStyle = grey(0.2); g.fillRect(0, 0, 1024, 512); g.save(); g.beginPath(); g.rect(0, 0, 512, 512); g.clip();
  for (let i = 0; i < 620; i++) { const x = (i * 197.3) % 512, y = (i * 0.61803 % 1) * 540 - 14 + R() * 20, r = 9 + R() * 12, tone = 0.3 + 0.36 * (i / 620) * (0.5 + R() * 0.8), s0 = R() * 1e6; for (const dx of x < 70 ? [0, 512] : x > 442 ? [0, -512] : [0]) drawCurl(g, rng(s0), x + dx, y, R() * 6.28, 14 + R() * 22, r, 0.8 + R() * 0.8, 8, tone); }
  g.restore(); g.drawImage(g.canvas, 0, 0, g.canvas.width / 2, g.canvas.height / 2, 512, 0, 512, 512);
  const clip = (x: number, y: number, w: number, h: number, f: () => void) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.clearRect(x, y, w, h); f(); g.restore(); };
  // loose curl clusters: dense at the root, loops at the tips
  for (let c = 0; c < 3; c++) clip(c * 256, 512, 256, 256, () => { const X = c * 256, n = 46; for (let i = 0; i < n; i++) { const t = i / n, u = R() * 2 - 1, y0 = 512 + 268 - R() * 40 - 40 * t * R(), x0 = X + 128 + u * 78, an = -Math.PI / 2 + u * 0.6 + (R() - 0.5) * 0.6, L = (170 - 95 * t) * (1 - 0.4 * u * u) * (0.75 + 0.35 * R()); drawCurl(g, R, x0, y0, an, L, 13 + R() * 11, 1.1 + L / 90 + R() * 0.5, 11, 0.3 + 0.3 * t + 0.14 * R()); } });
  // tight frizz edge
  for (let c = 0; c < 2; c++) clip(768, 512 + c * 128, 256, 128, () => { for (let i = 0; i < 130; i++) { const x = 768 + 6 + R() * 244, u = Math.abs(x - 896) / 128, y = 512 + c * 128 + 130, L = (40 + 75 * Math.pow(R(), 1.6)) * (1 - 0.5 * u ** 4), pts: [number, number][] = [], w = R() * 6; let q = x; for (let k = 0; k <= 9; k++) { q += (R() - 0.5) * 7; pts.push([q + 4 * Math.sin(k * 1.7 + w), y - (L * k) / 9]); } clump(g, pts, 7.5, 0.42 + 0.2 * R(), () => 0.4, 0.6); } });
  // telephone-cord springs lying along u (root on the left)
  for (let c = 0; c < 4; c++) { const X = (c % 2) * 256, Y = 768 + (c >> 1) * 128; clip(X, Y, 256, 128, () => { const turns = 5 + c * 0.8, A = 30 + (c % 3) * 5, P = (t: number): [number, number] => { const a = t * turns * 6.283, e = smooth(0, 0.14, t); return [X + 6 + 226 * t + 12 * Math.cos(a) * e, Y + 64 + 10 * Math.sin(t * 3 + c) + Math.sin(a) * A * e * (1 - 0.18 * t)]; };
    for (const front of [false, true]) for (let k = 0; k < turns; k++) { const a0 = (k + (front ? 0.75 : 0.25)) / turns, seg: [number, number][] = []; for (let j = 0; j <= 14; j++) { const t = a0 + (j / 14) * 0.5 / turns; if (t <= 1) seg.push(P(t)); } if (seg.length > 2) clump(g, seg, front ? 13 : 11, front ? 0.62 : 0.3, t => (front ? 0.35 + 0.65 * Math.sin(t * Math.PI) : 0.2), 0); } }); }
  // flat ringlets seen from the end
  for (let c = 0; c < 2; c++) clip(512 + c * 256, 768, 256, 256, () => { for (let i = 0; i < 17; i++) { const x = 512 + c * 256 + 52 + R() * 152, y = 768 + 52 + R() * 152, r = 20 + R() * 20, a = R() * 6.28, n = 34, tn = 1.3 + R() * 0.8, pts = Array.from({ length: n + 1 }, (_, k): [number, number] => { const t = k / n, q = r * (1 - 0.42 * t); return [x + Math.cos(a + t * tn * 6.28) * q, y + Math.sin(a + t * tn * 6.28) * q]; }); clump(g, pts, 9.5, 0.36 + 0.3 * (i / 17), t => 0.5 + 0.5 * Math.sin(a + t * tn * 6.28 - 0.8), 0.4); } });
}
function strandAtlas(g: G2, R: () => number) {
  g.fillStyle = grey(0.74); g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 1500; i++) { const x = R() * 1024, v = R(), w = 0.7 + R() * 2.4, k = (R() - 0.5) * 14; for (const dx of [-1024, 0, 1024]) { if (x + dx < -20 || x + dx > 1044) continue; g.strokeStyle = v < 0.52 ? `rgba(12,12,12,${0.1 + R() * 0.3})` : `rgba(255,255,255,${0.06 + R() * 0.3})`; g.lineWidth = w; g.beginPath(); g.moveTo(x + dx, -4); g.bezierCurveTo(x + dx + k, 170, x + dx - k, 340, x + dx + k * 0.3, 516); g.stroke(); } }
  for (let c = 0; c < 8; c++) { const X = c * 128, wisp = c >= 6; g.save(); g.beginPath(); g.rect(X, 512, 128, 512); g.clip(); g.clearRect(X, 512, 128, 512); g.lineCap = 'round';
    if (!wisp) {                                                          // solid lock with a few pointed tips, so only the ends are ragged
      const tips = 5, L0 = X + 9, W = 110; g.fillStyle = grey(0.62); g.beginPath(); g.moveTo(L0, 508); g.lineTo(L0 + W, 508); g.lineTo(L0 + W - 6, 800);
      for (let q = tips - 1; q >= 0; q--) { const x1 = L0 + ((q + 1) / tips) * W * 0.86 + 7, x0 = L0 + (q / tips) * W * 0.86 + 7, m = (x0 + x1) / 2 + (R() - 0.5) * 12, yt = 1016 - Math.abs(q - (tips - 1) / 2) * 34 - R() * 40; g.quadraticCurveTo(x1 - 1, yt - 90, m, yt); g.quadraticCurveTo(x0 + 2, yt - 80, x0, 820 + R() * 50); }
      g.lineTo(L0, 800); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-atop'; }
    for (let i = 0; i < (wisp ? 26 : 110); i++) { const u = (R() + R() * 0.8 - 0.9) * (wisp ? 0.75 : 1.05), x0 = X + 64 + u * 56, conv = wisp ? 0.4 + R() * 1.1 : 0.75, x1 = X + 64 + u * 56 * conv + (R() - 0.5) * (wisp ? 40 : 14), end = wisp ? 768 + 245 * R() : 1024, t = R(); g.lineWidth = wisp ? 2 + R() * 2.4 : 1.6 + R() * 3.2; const y1 = end, bend = (R() - 0.5) * (wisp ? 40 : 12);
      const gr = g.createLinearGradient(0, 512, 0, y1), k = wisp ? 0.5 + 0.4 * t : 0.46 + 0.42 * t; gr.addColorStop(0, grey(k * 0.85)); gr.addColorStop(0.35, grey(k * 1.2)); gr.addColorStop(1, grey(k)); g.strokeStyle = gr; g.globalAlpha = wisp ? 1 : 0.6; g.beginPath(); g.moveTo(x0, wisp ? 520 + 110 * R() : 508); g.bezierCurveTo(x0 + bend, 680, x1 - bend, 850, x1, y1); g.stroke(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.restore(); }
}
export function hairTexture(kind: HairTex, size: number) {
  const key = kind + size, hit = texCache.get(key); if (hit) return hit; const [c, g] = canvas(size, size); g.scale(size / 1024, size / 1024); g.lineCap = 'round'; g.lineJoin = 'round'; (kind === 'curl' ? curlAtlas : strandAtlas)(g, rng(kind === 'curl' ? 21 : 22));
  const [bc, bg] = canvas(size / 2, size / 2), hs = size / 2; bg.fillStyle = grey(0.5); bg.fillRect(0, 0, hs, hs); bg.drawImage(c, 0, 0, size, hs, 0, 0, hs, hs / 2);   // relief only on the dense half
  // uploaded premultiplied and divided again in the shader (see hairMaterial): clean cut-out edges without reading pixels back
  const map = texture(c, { aniso: 4 }); map.premultiplyAlpha = true; map.wrapS = THREE.RepeatWrapping;
  const bump = texture(bc, { srgb: false }); bump.wrapS = THREE.RepeatWrapping; const o = { map, bump }; texCache.set(key, o); return o;
}

export class Scalp {
  constructor(readonly H: Head) {}
  vAt(phi: number, y: number): number { return this.H.vAt(phi, y); }
  at(phi: number, v: number, off: number): V3 { return add(this.H.base(phi, v), this.H.normal(phi, v), off); }
  /** Direction hair stands in: like the normal, but it rises instead of jutting over the forehead. */
  grow(phi: number, v: number): V3 { const n = this.H.normal(phi, v), f = Math.max(0, n[2]); return norm([n[0], n[1] + 0.45 * f, n[2] - 0.62 * f]); }
  up(phi: number, v: number, off: number): V3 { return add(this.H.base(phi, v), off < 0.012 ? this.H.normal(phi, v) : this.grow(phi, v), off); }
}
/** Hairline as [degrees from the front, height], mirrored; Catmull-Rom between points. */
export type Line = [number, number][];
export function lineAt(L: Line, phi: number): number {
  const d = Math.abs(phi) * 180 / Math.PI; let i = 0; while (i < L.length - 2 && d > L[i + 1][0]) i++;
  const a = L[Math.max(0, i - 1)], b = L[i], c = L[i + 1], e = L[Math.min(L.length - 1, i + 2)], t = clamp((d - b[0]) / (c[0] - b[0])), m0 = (c[1] - a[1]) / Math.max(1e-3, c[0] - a[0]) * (c[0] - b[0]), m1 = (e[1] - b[1]) / Math.max(1e-3, e[0] - b[0]) * (c[0] - b[0]);
  const y = (2 * t ** 3 - 3 * t * t + 1) * b[1] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * c[1] + (t ** 3 - t * t) * m1; return clamp(y, Math.min(b[1], c[1]) - 0.02, Math.max(b[1], c[1]) + 0.02);
}

export class HairKit {
  readonly b = new Buf(); readonly S: Scalp; readonly R: () => number;
  constructor(readonly H: Head, seed: number, readonly q: number) { this.S = new Scalp(H); this.R = rng(seed); }   // q: 1 high .. 0.5 low
  n(k: number) { return Math.max(3, Math.round(k * this.q)); }
  /** Shell over the scalp from the hairline to the crown with a thickness field. */
  shell(line: Line, th: (phi: number, y: number, t: number) => number, col: (phi: number, y: number, t: number) => RGB, o: { cols?: number; rows?: number; uv?: [number, number]; edge?: number; bump?: number; freq?: number; rise?: boolean; tile?: boolean } = {}) {
    const C = this.n(o.cols ?? 44), Rw = this.n(o.rows ?? 14), e = o.edge ?? 0.1, [us, vs] = o.uv ?? [3, 1];
    const vh = Array.from({ length: C + 1 }, (_, c) => { const phi = -Math.PI + (c / C) * Math.PI * 2; return this.S.vAt(phi, lineAt(line, phi)); });
    return this.b.grid(Rw, C, (r, c) => { const phi = -Math.PI + (c / C) * Math.PI * 2, t0 = r / Rw, t = Math.pow(t0, 1.15), v = lerp(vh[c], 0.9995, t), P = this.H.base(phi, v), y = P[1];
      const lip = r === 0 ? -0.006 : Math.sqrt(clamp(t / e) * (2 - clamp(t / e))); let h = r === 0 ? -0.006 : th(phi, y, t) * lip; if (o.bump && r > 0) h += o.bump * lip * noise3(P[0] * (o.freq ?? 16) + 9, P[1] * (o.freq ?? 16), P[2] * (o.freq ?? 16)) * Math.min(1, th(phi, y, t) * 30);
      return { p: r === Rw ? [0, 1 + th(0, 1, 1), -0.035] : o.rise ? this.S.up(phi, v, h) : this.S.at(phi, v, h), u: (c / C) * us, v: o.tile ? t * vs : DENSE(1 - t * vs), c: col(phi, y, t) }; }, { wrap: true });
  }
  /** Cut-out card growing from `root` along `dir`; `out` is the direction it is lit from. Bends towards `droop`. */
  card(root: V3, dir: V3, out: V3, w: number, h: number, uv: Cell, c0: RGB, c1: RGB, o: { bend?: V3; segs?: number; along?: boolean; side?: V3; flip?: boolean } = {}) {
    const b = this.b, d = norm(dir), side = norm(o.side ?? cross(d, out)), n = o.segs ?? 1, s = b.count, bend = o.bend ?? [0, 0, 0]; const [u0, v0, u1, v1] = uv, fl = o.flip ?? this.R() < 0.5;
    for (let i = 0; i <= n; i++) { const t = i / n, c = add(add(root, d, h * t), bend, h * t * t), N = norm(add(out, d, 0.35 * t)), col = mixRGB(c0, c1, t); for (const e of [0, 1]) { const x = fl ? 1 - e : e, p = add(c, side, (e - 0.5) * w); o.along ? b.v(p, N, lerp(u0, u1, t), lerp(v0, v1, x), col) : b.v(p, N, lerp(u0, u1, x), lerp(v0, v1, t), col); } if (i) { const k = s + i * 2; b.quad(k - 2, k - 1, k + 1, k); } }
  }
  /** Two crossed cards showing a coil from every side. */
  spring(root: V3, dir: V3, out: V3, L: number, r: number, c0: RGB, c1: RGB, bend: V3, segs = 3) { const d = norm(dir), a = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), w = cross(d, a), uv = CELLS.spring[Math.floor(this.R() * 4)]; for (const side of [a, w]) this.card(root, d, out, r * 3.3, L, uv, c0, c1, { along: true, bend, segs, side, flip: false }); }
  /** Thin tapered ribbon through points; normal hint `up` keeps it lit from outside. */
  strand(pts: V3[], w0: number, w1: number, up: (i: number) => V3, c0: RGB, c1: RGB, uv: [number, number] = [0.1, 1], belly = 0) {
    const b = this.b, n = pts.length - 1, s = b.count, U = this.R();
    for (let i = 0; i <= n; i++) { const t = i / n, d = norm(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])), N0 = up(i), side = norm(cross(d, N0)), N = cross(side, d), w = lerp(w0, w1, Math.pow(t, 1.5)) * (belly ? 1 : 0.75 + 0.25 * Math.sin(t * Math.PI)), c = mixRGB(c0, c1, t);
      if (belly) { b.v(add(pts[i], side, -w / 2), norm(add(N, side, -0.75)), U, DENSE(1 - t), c); b.v(add(pts[i], N, belly * w), N, U + uv[0] / 2, DENSE(1 - t), c); b.v(add(pts[i], side, w / 2), norm(add(N, side, 0.75)), U + uv[0], DENSE(1 - t), c); if (i) { const k = s + i * 3; b.quad(k - 3, k - 2, k + 1, k); b.quad(k - 2, k - 1, k + 2, k + 1); } }
      else { b.v(add(pts[i], side, -w / 2), N, U, DENSE(1 - t), c); b.v(add(pts[i], side, w / 2), N, U + uv[0], DENSE(1 - t), c); if (i) { const k = s + i * 2; b.quad(k - 2, k - 1, k + 1, k); } } }
  }
  /** Cut-out lock following points: soft wispy edges and tip. Slightly rounded when `belly` is set. */
  lock(pts: V3[], w: number, up: (i: number) => V3, c: (t: number) => RGB, o: { cell?: Cell; belly?: number; t0?: number; skin?: (p: V3) => void } = {}) {
    const b = this.b, n = pts.length - 1, s = b.count, [u0, v0, u1, v1] = o.cell ?? CELLS.lock[Math.floor(this.R() * 6)], fl = this.R() < 0.5, B = o.belly ?? 0, m = B ? 3 : 2;
    for (let i = 0; i <= n; i++) { const t = i / n, d = norm(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])), N0 = up(i), side = norm(cross(d, N0)), N = cross(side, d), col = c(t), tv = lerp(v1, v0, lerp(o.t0 ?? 0, 1, t)); o.skin?.(pts[i]);
      for (let e = 0; e < m; e++) { const x = e / (m - 1), xx = x * 2 - 1; b.v(add(add(pts[i], side, xx * w / 2), N, B * w * (1 - xx * xx)), norm(add(N, side, xx * (B ? 0.7 : 0.35))), lerp(u0, u1, fl ? 1 - x : x), tv, col); }
      if (i) { const k = s + i * m; for (let e = 0; e < m - 1; e++) b.quad(k - m + e, k - m + e + 1, k + e + 1, k + e); } }
  }
  /** Rows of two-strand twist: a tube whose radius pulses. */
  braid(pts: V3[], r0: number, r1: number, c: RGB, c2: RGB, sides = 5) { const n = pts.length - 1; this.b.tube(pts, t => lerp(r0, r1, t) * (0.72 + 0.42 * Math.abs(Math.sin(t * n * 1.571 + 0.4))), this.q < 0.8 ? Math.max(3, sides - 1) : sides, { c: (t, a) => mixRGB(c, c2, 0.5 + 0.5 * Math.sin(t * n * 3.14 + a * 6.28)), v: DENSE, u1: 0.12, cap: true }); }
  /** Short frizz spikes that break up the outline of a shell. */
  fuzz(n: number, pick: () => { p: V3; n: V3 } | null, L: number, w: number, c: RGB) { const b = this.b, R = this.R; for (let i = 0; i < this.n(n); i++) { const q = pick(); if (!q) continue; const j: V3 = norm([q.n[0] + (R() - 0.5) * 1.1, q.n[1] + (R() - 0.5) * 1.1, q.n[2] + (R() - 0.5) * 1.1]), s = norm(cross(j, [R() - 0.5, R() - 0.5, R() - 0.5])), l = L * (0.5 + R()), k = b.count, u = R(); b.v(add(q.p, s, -w / 2), q.n, u, 0.7, c); b.v(add(q.p, s, w / 2), q.n, u + 0.02, 0.7, c); b.v(add(q.p, j, l), q.n, u + 0.01, 0.75, c); b.tri(k, k + 1, k + 2); } }
}
export const mixRGB = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const scaleRGB = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
export { lin, gauss, mix3, noise3 };
