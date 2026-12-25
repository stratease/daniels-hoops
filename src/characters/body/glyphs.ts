// Our own lettering, so prints look the same on every PC: a block face (varsity = chamfered corners, condensed = round corners)
// and a broad-nib script.
type C2 = CanvasRenderingContext2D;
type Pt = [number, number, number?]; // x, y in a unit box; third value 1 = soften this corner
interface G { w: number; s: Pt[][]; closed?: number[] }
const B: Record<string, G> = {
  A: { w: 1, s: [[[0, 1], [0, 0, 1], [1, 0, 1], [1, 1]], [[0, 0.62], [1, 0.62]]] },
  B: { w: 1, s: [[[0.5, 0.48], [0, 0.48], [0, 0], [0.94, 0, 1], [0.94, 0.48, 1], [0.4, 0.48]], [[0, 0.48], [1, 0.48, 1], [1, 1, 1], [0, 1], [0, 0.4]]] },
  C: { w: 1, s: [[[1, 0.3], [1, 0, 1], [0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 0.7]]] },
  D: { w: 1, s: [[[0, 0.5], [0, 0], [1, 0, 1], [1, 1, 1], [0, 1], [0, 0.45]]] },
  E: { w: 0.86, s: [[[1, 0], [0, 0], [0, 1], [1, 1]], [[0, 0.49], [0.82, 0.49]]] },
  F: { w: 0.86, s: [[[1, 0], [0, 0], [0, 1]], [[0, 0.5], [0.8, 0.5]]] },
  G: { w: 1, s: [[[1, 0.28], [1, 0, 1], [0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 0.54], [0.55, 0.54]]] },
  H: { w: 1, s: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]] },
  I: { w: 0, s: [[[0, 0], [0, 1]]] },
  K: { w: 1, s: [[[0, 0], [0, 1]], [[1, 0], [0.12, 0.55]], [[0.35, 0.42], [1, 1]]] },
  L: { w: 0.84, s: [[[0, 0], [0, 1], [1, 1]]] },
  M: { w: 1.3, s: [[[0, 1], [0, 0], [0.5, 0.62], [1, 0], [1, 1]]] },
  N: { w: 1.05, s: [[[0, 1], [0, 0], [1, 1], [1, 0]]] },
  O: { w: 1, s: [[[0.5, 0], [1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1], [0.55, 0]]] },
  P: { w: 1, s: [[[0, 1], [0, 0], [1, 0, 1], [1, 0.54, 1], [0, 0.54]]] },
  Q: { w: 1, s: [[[0.5, 0], [1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1], [0.55, 0]], [[0.6, 0.7], [1.08, 1.12]]] },
  R: { w: 1, s: [[[0, 1], [0, 0], [1, 0, 1], [1, 0.52, 1], [0, 0.52]], [[0.5, 0.52], [1, 1]]] },
  S: { w: 1, s: [[[1, 0.27], [1, 0, 1], [0, 0, 1], [0, 0.49, 1], [1, 0.49, 1], [1, 1, 1], [0, 1, 1], [0, 0.73]]] },
  T: { w: 1, s: [[[0, 0], [1, 0]], [[0.5, 0], [0.5, 1]]] },
  U: { w: 1, s: [[[0, 0], [0, 1, 1], [1, 1, 1], [1, 0]]] },
  V: { w: 1.05, s: [[[0, 0], [0.5, 1], [1, 0]]] },
  W: { w: 1.45, s: [[[0, 0], [0.25, 1], [0.5, 0.25], [0.75, 1], [1, 0]]] },
  X: { w: 1, s: [[[0, 0], [1, 1]], [[1, 0], [0, 1]]] },
  Y: { w: 1, s: [[[0, 0], [0.5, 0.52], [1, 0]], [[0.5, 0.5], [0.5, 1]]] },
  '0': { w: 1, s: [[[0.5, 0], [1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1], [0.55, 0]]] },
  '1': { w: 0.5, s: [[[0.05, 0.14], [0.62, 0.14]], [[0.62, 0], [0.62, 1]], [[0, 1], [1.24, 1]]] },
  '2': { w: 1, s: [[[0, 0.3], [0, 0, 1], [1, 0, 1], [1, 0.45, 1], [0, 0.98], [1, 1]], [[0, 1], [1, 1]]] },
  '3': { w: 1, s: [[[0, 0.26], [0, 0, 1], [1, 0, 1], [1, 0.49, 1], [0.35, 0.49]], [[0.35, 0.49], [1, 0.49, 1], [1, 1, 1], [0, 1, 1], [0, 0.74]]] },
  '4': { w: 1, s: [[[0.75, 1], [0.75, 0], [0, 0.68], [1.1, 0.68]]] },
  '5': { w: 1, s: [[[0.95, 0], [0, 0], [0, 0.44], [1, 0.44, 1], [1, 1, 1], [0, 1, 1], [0, 0.76]]] },
  '6': { w: 1, s: [[[1, 0.24], [1, 0, 1], [0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 0.47, 1], [0, 0.47]]] },
  '7': { w: 1, s: [[[0, 0], [1, 0], [0.4, 1]]] },
  '8': { w: 1, s: [[[0.5, 0], [1, 0, 1], [1, 0.48, 1], [0, 0.48, 1], [0, 0, 1], [0.55, 0]], [[0.5, 0.48], [1, 0.48, 1], [1, 1, 1], [0, 1, 1], [0, 0.48, 1], [0.55, 0.48]]] },
  '9': { w: 1, s: [[[0, 0.76], [0, 1, 1], [1, 1, 1], [1, 0, 1], [0, 0, 1], [0, 0.53, 1], [1, 0.53]]] },
  '%': { w: 1.5, s: [[[0.18, 0], [0.36, 0, 1], [0.36, 0.42, 1], [0, 0.42, 1], [0, 0, 1], [0.2, 0]], [[0.82, 0.58], [1, 0.58, 1], [1, 1, 1], [0.64, 1, 1], [0.64, 0.58, 1], [0.84, 0.58]], [[0.8, 0], [0.2, 1]]] },
  '.': { w: 0, s: [[[0, 0.94], [0, 1.0]]] }, '-': { w: 0.6, s: [[[0, 0.52], [1, 0.52]]] }, "'": { w: 0, s: [[[0, 0], [0, 0.22]]] }, '&': { w: 1.1, s: [[[1, 1], [0.15, 0.25, 1], [0.35, 0, 1], [0.65, 0.12, 1], [0, 0.72, 1], [0.35, 1, 1], [1, 0.55]]] },
};
export interface Block { h: number; ratio?: number; weight?: number; gap?: number; round?: boolean; serif?: boolean; fill: string; lines?: [number, string][]; arch?: number; skew?: number }
/** Draws block text centred on x with its top at y. Sizes are in the current (metre) units. */
export function block(c: C2, text: string, x: number, y: number, o: Block): number {
  const h = o.h, W = h * (o.ratio ?? 0.55), t = h * (o.weight ?? 0.2), gap = h * (o.gap ?? 0.12), ih = h - t; const adv = (ch: string) => (ch === ' ' ? W * 0.55 : (B[ch]?.w ?? 1) * (W - t) + t);
  let tot = 0; for (const ch of text) tot += adv(ch) + gap; tot -= gap;
  const cr = Math.min(W * 0.34, h * 0.2);
  const pass = (lw: number, col: string) => { c.lineWidth = lw; c.strokeStyle = col; let px = x - tot / 2; const extra = lw - t; c.lineCap = 'butt'; c.lineJoin = 'miter'; c.miterLimit = 3;
    for (const ch of text) { const g = B[ch], a = adv(ch); if (g) { const iw = g.w * (W - t); c.save(); const cx = px + a / 2 - x; const r = tot / 2 || 1; c.translate(px + t / 2, y + t / 2 + (o.arch ? o.arch * ((cx / r) ** 2) : 0)); if (o.arch) c.transform(1, o.arch * 2 * cx / (r * r), 0, 1, 0, 0); if (o.skew) c.transform(1, 0, -o.skew, 1, o.skew * ih, 0);
      const M = (p: Pt): [number, number] => [p[0] * iw, p[1] * ih];
      for (const s of g.s) { c.beginPath(); s.forEach((p, i) => { const [X, Y] = M(p); if (i === 0) { const [NX, NY] = M(s[1]); const l = Math.hypot(NX - X, NY - Y) || 1, e = (p[1] === 0 || p[1] === 1 ? t / 2 : 0) + extra / 2; const onEnd = !p[2] && (Math.abs(NX - X) < 1e-6 || Math.abs(NY - Y) < 1e-6 || ch === 'N' || ch === 'M'); c.moveTo(X - (onEnd ? ((NX - X) / l) * e : 0), Y - (onEnd ? ((NY - Y) / l) * e : 0)); return; }
          if (i === s.length - 1) { const [PX, PY] = M(s[i - 1]); const l = Math.hypot(PX - X, PY - Y) || 1, e = (p[1] === 0 || p[1] === 1 ? t / 2 : 0) + extra / 2; c.lineTo(X + ((X - PX) / l) * e, Y + ((Y - PY) / l) * e); return; }
          if (!p[2]) { c.lineTo(X, Y); return; } const [PX, PY] = M(s[i - 1]), [NX, NY] = M(s[i + 1]); const l0 = Math.hypot(PX - X, PY - Y) || 1, l1 = Math.hypot(NX - X, NY - Y) || 1, k0 = Math.min(cr, l0 * 0.5), k1 = Math.min(cr, l1 * 0.5); const ax = X + ((PX - X) / l0) * k0, ay = Y + ((PY - Y) / l0) * k0, bx = X + ((NX - X) / l1) * k1, by = Y + ((NY - Y) / l1) * k1;
          c.lineTo(ax, ay); if (o.round) c.quadraticCurveTo(X, Y, bx, by); else c.lineTo(bx, by); }); c.stroke(); }
      if (o.serif) { c.beginPath(); const sv = t * 0.32, lines: [number, number][] = []; for (const s of g.s) for (const p of [s[0], s[s.length - 1]]) if ((p[1] === 0 || p[1] === 1) && !'SCGOEBD0123456789'.includes(ch)) lines.push([p[0] * iw, p[1] * ih]); if ('BDE'.includes(ch)) lines.push([0, 0], [0, ih]); const lw0 = c.lineWidth; c.lineWidth = t * 0.42 + extra; for (const [X, Y] of lines) { const yy = Y === 0 ? -t * 0.29 : ih + t * 0.29; c.moveTo(X - t / 2 - sv - extra / 2, yy); c.lineTo(X + t / 2 + extra / 2 + (ch === 'B' || ch === 'D' || ch === 'E' ? 0 : sv), yy); } c.stroke(); c.lineWidth = lw0; }
      c.restore(); } px += a + gap; } };
  for (const [w, col] of [...(o.lines ?? [])].sort((a, b) => b[0] - a[0])) pass(t + w * 2 * h, col); pass(t, o.fill); return tot;
}

// script: each stroke is a chain of cubic beziers in em units (x right, y down, baseline 1, x-height ~0.45)
const S: Record<string, { w: number; p: number[][] }> = {
  M: { w: 1.12, p: [[-0.06, 0.3, -0.02, 0.05, 0.14, 0.02, 0.2, 0.12, 0.26, 0.4, 0.1, 0.8, -0.02, 1.0], [0.18, 0.08, 0.3, 0.35, 0.36, 0.7, 0.42, 0.92], [0.42, 0.92, 0.55, 0.6, 0.68, 0.3, 0.86, 0.04], [0.86, 0.04, 0.8, 0.4, 0.74, 0.86, 0.84, 0.98, 0.92, 1.04, 1.02, 0.96, 1.08, 0.86]] },
  o: { w: 0.52, p: [[0.36, 0.46, 0.14, 0.4, 0.02, 0.62, 0.04, 0.8, 0.06, 1.02, 0.3, 1.04, 0.4, 0.86, 0.5, 0.66, 0.42, 0.48, 0.28, 0.46], [0.34, 0.5, 0.42, 0.6, 0.5, 0.58, 0.56, 0.5]] },
  n: { w: 0.6, p: [[0.0, 0.56, 0.06, 0.44, 0.14, 0.44, 0.13, 0.56, 0.12, 0.72, 0.08, 0.86, 0.05, 0.99], [0.1, 0.7, 0.2, 0.52, 0.34, 0.42, 0.42, 0.48, 0.5, 0.56, 0.38, 0.8, 0.4, 0.92, 0.42, 1.02, 0.54, 0.96, 0.6, 0.84]] },
  e: { w: 0.48, p: [[0.04, 0.76, 0.2, 0.76, 0.38, 0.66, 0.36, 0.54, 0.33, 0.42, 0.14, 0.46, 0.06, 0.68, 0.0, 0.9, 0.1, 1.03, 0.24, 1.0, 0.36, 0.98, 0.44, 0.9, 0.5, 0.8]] },
  y: { w: 0.56, p: [[0.0, 0.56, 0.06, 0.44, 0.14, 0.46, 0.12, 0.6, 0.08, 0.86, 0.12, 0.98, 0.24, 0.94, 0.36, 0.88, 0.42, 0.7, 0.48, 0.46], [0.48, 0.46, 0.44, 0.8, 0.4, 1.2, 0.24, 1.32, 0.1, 1.4, 0.0, 1.3, 0.1, 1.2, 0.24, 1.08, 0.44, 1.0, 0.58, 0.86]] },
  a: { w: 0.56, p: [[0.4, 0.5, 0.24, 0.4, 0.04, 0.56, 0.03, 0.8, 0.03, 1.02, 0.2, 1.04, 0.32, 0.84], [0.44, 0.46, 0.4, 0.66, 0.34, 0.86, 0.38, 0.95, 0.42, 1.03, 0.5, 0.96, 0.56, 0.84]] },
  k: { w: 0.58, p: [[0.0, 0.3, 0.1, 0.0, 0.26, -0.06, 0.24, 0.12, 0.2, 0.4, 0.08, 0.7, 0.04, 0.99], [0.1, 0.72, 0.24, 0.48, 0.4, 0.42, 0.42, 0.52, 0.42, 0.66, 0.24, 0.7, 0.16, 0.71], [0.18, 0.71, 0.3, 0.76, 0.34, 1.02, 0.46, 0.98, 0.52, 0.95, 0.56, 0.88, 0.6, 0.8]] },
  r: { w: 0.44, p: [[0.0, 0.56, 0.06, 0.44, 0.14, 0.44, 0.13, 0.56, 0.12, 0.72, 0.08, 0.86, 0.05, 0.99], [0.1, 0.68, 0.18, 0.52, 0.28, 0.42, 0.42, 0.46, 0.44, 0.52, 0.4, 0.56, 0.34, 0.55]] },
  s: { w: 0.42, p: [[0.36, 0.52, 0.3, 0.42, 0.12, 0.44, 0.12, 0.58, 0.12, 0.72, 0.36, 0.76, 0.34, 0.9, 0.3, 1.04, 0.06, 1.02, 0.02, 0.9]] },
  l: { w: 0.34, p: [[0.02, 0.7, 0.2, 0.5, 0.32, 0.1, 0.24, 0.0, 0.14, -0.04, 0.08, 0.3, 0.08, 0.6, 0.08, 0.96, 0.18, 1.04, 0.34, 0.84]] },
  w: { w: 0.7, p: [[0.0, 0.54, 0.06, 0.44, 0.14, 0.46, 0.1, 0.64, 0.05, 0.9, 0.16, 1.04, 0.28, 0.9, 0.34, 0.78, 0.36, 0.62, 0.38, 0.5], [0.38, 0.5, 0.3, 0.88, 0.42, 1.04, 0.54, 0.9, 0.62, 0.78, 0.62, 0.6, 0.56, 0.46]] },
  L: { w: 0.8, p: [[0.6, 0.16, 0.5, -0.04, 0.26, 0.02, 0.26, 0.3, 0.26, 0.6, 0.2, 0.94, 0.06, 0.96, -0.06, 0.96, 0.0, 0.8, 0.16, 0.86, 0.36, 0.94, 0.56, 1.06, 0.8, 0.86]] },
  S: { w: 0.7, p: [[0.62, 0.2, 0.58, 0.0, 0.26, 0.0, 0.2, 0.22, 0.16, 0.44, 0.56, 0.5, 0.52, 0.78, 0.46, 1.04, 0.1, 1.04, 0.0, 0.84]] },
};
export function script(c: C2, text: string, x: number, y: number, h: number, o: { fill: string; nib?: number; angle?: number; skew?: number; gap?: number }) {
  const nib = (o.nib ?? 0.17) * h, a = o.angle ?? 0.62, nx = Math.cos(a) * nib / 2, ny = -Math.sin(a) * nib / 2; let tot = 0; for (const ch of text) tot += (S[ch]?.w ?? 0.4) + (o.gap ?? 0.04); let px = x - (tot * h) / 2; c.save(); c.fillStyle = o.fill; c.strokeStyle = o.fill; c.lineWidth = nib * 0.22; c.lineJoin = 'round'; const sk = o.skew ?? 0.18;
  for (const ch of text) { const g = S[ch]; if (g) for (const s of g.p) { let X = s[0], Y = s[1]; const P = (u: number, v: number): [number, number] => [px + u * h - (v - 1) * h * sk, y + v * h]; let last = P(X, Y); c.beginPath();
      for (let i = 2; i + 5 < s.length + 0; i += 6) { const [a1, b1, a2, b2, a3, b3] = s.slice(i, i + 6); for (let k = 1; k <= 9; k++) { const t = k / 9, m = 1 - t; const q = P(m ** 3 * X + 3 * m * m * t * a1 + 3 * m * t * t * a2 + t ** 3 * a3, m ** 3 * Y + 3 * m * m * t * b1 + 3 * m * t * t * b2 + t ** 3 * b3); const d = (q[0] - last[0]) * ny - (q[1] - last[1]) * nx; const pts: [number, number][] = [[last[0] - nx, last[1] - ny], [last[0] + nx, last[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny]]; if (d < 0) pts.reverse(); pts.forEach((p, n) => (n ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); last = q; } X = a3; Y = b3; }
      c.fill(); c.stroke(); } px += ((g?.w ?? 0.4) + (o.gap ?? 0.04)) * h; } c.restore();
}
export function star(c: C2, x: number, y: number, r: number, fill: string, line?: [number, string], rot = 0, inner = 0.42) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * inner : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); if (line) { c.lineWidth = line[0]; c.strokeStyle = line[1]; c.lineJoin = 'miter'; c.stroke(); } c.fillStyle = fill; c.fill(); }
