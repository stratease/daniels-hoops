// Per-person skin painting in the unwrapped (phi, v) space, so every stroke lands exactly on the sculpted feature.
import { canvas, clamp, gauss, lerp, mixc, rgba, rng, smooth } from './kit';
import { EAR_STRIP, EAR_UV, SWATCH, texU, texV } from './mesh';
import { REST, type Head } from './sculpt';

export interface SkinSpec {
  skin: string; deep: string; warm: string; light: string; lipUp: string; lipLo: string; brow: string; lash: string; dark: boolean;
  warmth: number;                 // strength of blush on cheeks, nose, ears
  gloss: number;                  // painted highlight on the T zone
  liner: number;                  // upper lid line strength
  perioral: number;               // darker tone around the mouth
  under: number;                  // darker under the eyes
  shadowLid?: string;             // make-up on the lids
  moustache?: number; goatee?: number; jawline?: number; stubble?: string;
  wrinkles?: number; crow?: number; freckles?: number; moles?: [number, number, number][];
  star?: [number, number, number]; tattoo?: 'neckRight';
  glam?: Glam;                    // full make-up, off for everyone who does not ask for it
  extra?: (g: Painter) => void;   // hairline etc.
}
export interface Glam {
  lid: string; shimmer: string; lidA: number;             // smoky outer lid, light centre, strength
  wing: [number, number, number];                         // liner flick: length, rise, thickness (head units)
  glow: string; glowA: number; contour: number;           // highlighter on the high points, soft shade under the cheekbone and along the jaw
  blush: string; blushA: number;
  lipLine: string; gloss: number;                         // lip pencil and wet shine
  neck: string;                                           // body skin tone: the neck fades into it, so head and chest join without an edge
}
let grain: HTMLCanvasElement | null = null;
/** Shared soft mottling + fine pores, used as an overlay on every face. */
function grainTile(): HTMLCanvasElement {
  if (grain) return grain; const [c, g] = canvas(256, 256), R = rng(5), im = g.createImageData(256, 256), lay = [8, 24, 64].map(n => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = R() * 2 - 1; return { n, a }; });
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { let v = 0; lay.forEach(({ n, a }, k) => { const fx = x / 256 * n, fy = y / 256 * n, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, w = fy - j, p = (q: number, r: number) => a[(r % n) * n + (q % n)]; v += lerp(lerp(p(i, j), p(i + 1, j), u), lerp(p(i, j + 1), p(i + 1, j + 1), u), w) * [0.5, 0.35, 0.3][k]; }); v += (R() - 0.5) * 0.5;
    const q = 128 + v * 60, k = (y * 256 + x) * 4; im.data[k] = q; im.data[k + 1] = q; im.data[k + 2] = q; im.data[k + 3] = 255; }
  g.putImageData(im, 0, 0); return (grain = c);
}

export class Painter {
  readonly c: HTMLCanvasElement; readonly g: CanvasRenderingContext2D; readonly W: number; readonly Ht: number; readonly R = rng(1234);
  constructor(readonly H: Head, size: number) { [this.c, this.g] = canvas(size, size); this.W = size; this.Ht = size; }
  /** texture pixel of a surface parameter */
  q(phi: number, v: number): [number, number] { return [texU(phi) * this.W, (1 - texV(v)) * this.Ht]; }
  /** texture pixel of a front-plane face position */
  p(x: number, y: number): [number, number] { const [a, b] = this.H.invFast(Math.abs(x), y); return this.q(x < 0 ? -a : a, b); }
  scale(x: number, y: number): [number, number] { const a = this.p(x, y), b = this.p(x + 0.01, y), c = this.p(x, y + 0.01); return [Math.hypot(b[0] - a[0], b[1] - a[1]) * 100, Math.hypot(c[0] - a[0], c[1] - a[1]) * 100]; }
  /** Soft gaussian-like stain at a face position; radii in head units. */
  dab(x: number, y: number, rx: number, ry: number, col: string, a: number, rot = 0, mode: GlobalCompositeOperation = 'source-over') { const [px, py] = this.p(x, y), [sx, sy] = this.scale(x, y); this.dabPx(px, py, rx * sx, ry * sy, col, a, rot, mode); }
  dabPx(px: number, py: number, rx: number, ry: number, col: string, a: number, rot = 0, mode: GlobalCompositeOperation = 'source-over') {
    const g = this.g; g.save(); g.globalCompositeOperation = mode; g.translate(px, py); g.rotate(-rot); g.scale(rx, ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [t, k] of [[0, 1], [0.25, 0.86], [0.5, 0.5], [0.75, 0.16], [1, 0]]) r.addColorStop(t, rgba(col, a * k)); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore();
  }
  both(x: number, y: number, rx: number, ry: number, col: string, a: number, rot = 0, mode?: GlobalCompositeOperation) { this.dab(x, y, rx, ry, col, a, rot, mode); this.dab(-x, y, rx, ry, col, a, -rot, mode); }
  path(pts: [number, number][], close = false) { const g = this.g; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); }
  /** line through face positions */
  line(pts: [number, number][], col: string, a: number, w: number, blur = 0) { const g = this.g; g.save(); if (blur) g.filter = `blur(${(blur * this.W / 1024).toFixed(2)}px)`; g.strokeStyle = rgba(col, a); g.lineWidth = w * this.W / 1024; g.lineCap = g.lineJoin = 'round'; this.path(pts.map(p => this.p(p[0], p[1]))); g.stroke(); g.restore(); }
  px(n: number) { return n * this.W / 1024; }
}

export function paintSkin(H: Head, s: SkinSpec, size: number): Painter {
  const P = new Painter(H, size), F = H.f, g = P.g, R = P.R, W = P.W, d = s.dark;
  g.fillStyle = s.skin; g.fillRect(0, 0, W, W);
  // neck and under-jaw are a touch deeper, back to the plain skin tone where the body takes over
  { const a = P.q(0, 0.24)[1], n = P.q(0, 0)[1], gr = g.createLinearGradient(0, a, 0, n); gr.addColorStop(0, rgba(s.deep, 0)); gr.addColorStop(0.25, rgba(s.deep, 0.2)); gr.addColorStop(0.55, rgba(s.deep, 0)); gr.addColorStop(1, rgba(s.deep, 0)); g.fillStyle = gr; g.fillRect(0, a, W, n - a); }
  // broad tone: warm cheeks and nose, light forehead and nose bridge, deeper sides
  for (const sg of [-1, 1]) { const q = P.q(sg * 1.45, 0.55); P.dabPx(q[0], q[1], W * 0.1, W * 0.3, s.deep, 0.3); }
  P.both(F.cheekW * 0.66, F.cheekFatY + 0.1, 0.125, 0.1, s.warm, 0.42 * s.warmth, 0.3); P.dab(0, F.tipY + 0.005, 0.07, 0.05, s.warm, 0.42 * s.warmth); P.both(F.alarW * 0.9, F.alarY, 0.035, 0.035, s.warm, 0.32 * s.warmth); P.dab(0, F.chinY + 0.07, 0.09, 0.05, s.warm, 0.22 * s.warmth);
  P.dab(0, F.browY + 0.15, 0.2, 0.13, s.light, 0.42); P.dab(0, (F.nasionY + F.tipY) / 2, 0.024, 0.1, s.light, 0.38); P.both(F.cheekW * 0.62, F.cheekBoneY + 0.012, 0.08, 0.035, s.light, 0.34, -0.25); P.dab(0, F.chinY + 0.065, 0.045, 0.025, s.light, 0.25);
  // sockets, inner corners, sides of the nose
  P.both(F.eyeX - 0.004, F.eyeY + 0.016, 0.105, 0.062, s.deep, d ? 0.42 : 0.2); P.both(F.eyeX - F.eyeW * 1.05, F.eyeY + 0.008, 0.03, 0.045, s.deep, d ? 0.45 : 0.28); P.both(F.eyeX - 0.012, F.eyeY - F.eyeLo - 0.022, 0.07, 0.02, s.deep, s.under, 0.12);
  P.both(F.tipW + 0.012, F.tipY + 0.02, 0.022, 0.06, s.deep, s.glam ? 0.08 : d ? 0.3 : 0.16); P.both(F.alarW + 0.008, F.alarY + 0.004, 0.012, 0.03, s.deep, s.glam ? 0.22 : 0.42, -0.2);
  if (s.perioral) { P.dab(0, F.mouthY + F.lipUp + 0.012, F.mouthW * 1.05, 0.04, s.deep, s.perioral); P.both(F.mouthW * 0.95, F.mouthY - 0.01, 0.045, 0.045, s.deep, s.perioral * 0.9); P.dab(0, F.mouthY - F.lipLo - 0.02, F.mouthW * 0.8, 0.026, s.deep, s.perioral); }
  // folds
  { const f = (sg: number): [number, number][] => [0, 0.2, 0.4, 0.6, 0.8, 1].map(t => [sg * lerp(F.alarW + 0.012, F.mouthW + 0.038, Math.pow(t, 0.8)), lerp(F.noseY + 0.035, F.mouthY - 0.02, t)]); for (const sg of [-1, 1]) P.line(f(sg), s.deep, clamp(F.fold * 26, 0, 0.42), 9, 5); }
  // mottling
  g.save(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = s.glam ? 0.07 : d ? 0.24 : 0.3; const tile = grainTile(); for (let y = 0; y < W; y += W / 2) for (let x = 0; x < W; x += W / 2) g.drawImage(tile, x, y, W / 2, W / 2); g.restore();
  if (s.glam) complexion(P, s, s.glam);
  s.extra?.(P);
  // wrinkles
  if (s.wrinkles) for (let i = 0; i < 4; i++) { const y = F.browY + 0.07 + i * 0.036, pts: [number, number][] = []; for (let k = 0; k <= 16; k++) { const x = (k / 8 - 1) * (0.17 - i * 0.012); pts.push([x, y + 0.01 * Math.cos(x * 22 + i) * 0.5 + 0.012 * gauss(Math.abs(x) - 0.12, 0.05)]); } P.line(pts, s.deep, s.wrinkles * (0.5 - i * 0.07), 3.2, 1.2); P.line(pts.map(q => [q[0], q[1] - 0.007]), s.light, s.wrinkles * 0.35, 3, 1.6); }
  if (s.crow) for (const sg of [-1, 1]) for (let i = 0; i < 3; i++) { const x0 = F.eyeX + F.eyeW * 1.12, y0 = F.eyeY + 0.008 - i * 0.012; P.line([[sg * x0, y0], [sg * (x0 + 0.022), y0 + 0.004 - i * 0.007], [sg * (x0 + 0.045), y0 + 0.004 - i * 0.014]], s.deep, s.crow, 2.2, 0.8); }
  if (s.freckles) for (let i = 0; i < 90 * s.freckles; i++) { const x = (R() - 0.5) * 0.46, y = F.noseY + 0.04 + R() * 0.12; P.dab(x, y, 0.004 + R() * 0.003, 0.004 + R() * 0.003, s.deep, 0.25 + R() * 0.2); }
  for (const [x, y, r] of s.moles ?? []) { const [px, py] = P.p(x, y), k = P.scale(x, y); g.fillStyle = rgba(mixc(s.deep, '#2a1712', 0.4), 0.8); g.beginPath(); g.ellipse(px, py, r * k[0], r * k[1], 0, 0, 7); g.fill(); }

  // ---- eyes ----
  for (const sg of [-1, 1]) { const N = 28, edge = (up: boolean, off: number): [number, number][] => Array.from({ length: N + 1 }, (_, i) => { const t = -1 + (2 * i) / N; return [sg * (F.eyeX + F.eyeW * t * (1 + off * 0.6)), F.eyeY + H.lidEdge(t, up, REST) + (up ? off : -off)]; });
    if (s.glam) { glamEye(P, s, s.glam, sg); continue; }
    if (s.shadowLid) { P.line(edge(true, 0.012), s.shadowLid, 0.5, 16, 5); }
    P.line(edge(true, F.crease * 1.02), s.deep, d ? 0.6 : 0.42, 4.2, 1.6);                                                             // crease
    P.line(edge(false, 0.005), mixc(s.deep, s.warm, 0.5), 0.38, 5, 2);
    P.line(edge(true, 0.0025), s.lash, s.liner, 5.6, 0.9); P.line(edge(false, 0.0018), s.lash, s.liner * 0.36, 3, 0.8);
    const ic = P.p(sg * (F.eyeX - F.eyeW * 1.0), F.eyeY + H.lidEdge(-1, true, REST)); P.dabPx(ic[0], ic[1], P.px(7), P.px(5), '#9a4a42', 0.6); }

  // ---- brows ----
  if (s.glam) for (const sg of [-1, 1]) groomedBrow(P, s, sg);
  else for (const sg of [-1, 1]) { const n = Math.round(120 * (0.6 + s0(F.browDense) * 0.7)), mid = (t: number) => { const x = lerp(F.browIn, F.browOut, t); return [x, H.browLine(x)] as [number, number]; }, thick = (t: number) => F.browThick * (t < 0.12 ? lerp(0.72, 1, t / 0.12) : 1 - 0.78 * Math.pow((t - 0.12) / 0.88, 1.7));
    const top: [number, number][] = [], bot: [number, number][] = []; for (let i = 0; i <= 14; i++) { const t = i / 14, m = mid(t), h = thick(t); top.push([sg * m[0], m[1] + h * 0.85]); bot.push([sg * m[0], m[1] - h * 0.85]); }
    g.save(); g.filter = `blur(${P.px(3.4).toFixed(2)}px)`; g.fillStyle = rgba(s.brow, 0.5 * F.browDense); P.path([...top, ...bot.reverse()].map(p => P.p(p[0], p[1])), true); g.fill(); g.restore();
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) { const t = Math.pow(R(), 0.92), m = mid(t), h = thick(t), o = (R() * 2 - 1), x = m[0], y = m[1] + o * h, L = lerp(0.019, 0.022, t) * (0.7 + R() * 0.5), dir = lerp(1.05, 0.1, smooth(0, 0.35, t)) - 0.5 * o * smooth(0.1, 0.5, t) - 0.35 * smooth(0.6, 1, t), a = P.p(sg * x, y), b = P.p(sg * (x + Math.cos(dir) * L), y + Math.sin(dir) * L * 0.8), c = P.p(sg * (x + Math.cos(dir * 0.7) * L * 0.5), y + Math.sin(dir) * L * 0.5);
      g.strokeStyle = rgba(mixc(s.brow, s.skin, R() * 0.25), (0.35 + 0.5 * R()) * (0.35 + 0.65 * F.browDense)); g.lineWidth = P.px(1.1 + R() * 1.1); g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(c[0], c[1], b[0], b[1]); g.stroke(); } }

  // ---- facial hair ----
  const hair = (n: number, pick: () => [number, number, number] | null, col: string, L: number, a: number) => { for (let i = 0; i < n; i++) { const q = pick(); if (!q) continue; const p = P.p(q[0], q[1]), an = Math.PI / 2 + (R() - 0.5) * 1.2; g.strokeStyle = rgba(col, a * q[2] * (0.5 + R() * 0.5)); g.lineWidth = P.px(0.9 + R() * 0.6); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + Math.cos(an) * P.px(L), p[1] + Math.sin(an) * P.px(L)); g.stroke(); } };
  const st = s.stubble ?? s.brow, mt = F.mouthY + F.lipUp;
  if (s.moustache) { P.dab(0, mt + 0.022, F.mouthW * 1.0, 0.032, st, 0.42 * s.moustache); P.both(F.mouthW * 0.75, mt + 0.004, 0.045, 0.026, st, 0.34 * s.moustache, -0.5); hair(1300 * s.moustache, () => { const x = (R() * 2 - 1) * F.mouthW * 1.12, a = Math.abs(x) / F.mouthW, y = lerp(mt + 0.05 - a * 0.03, mt + 0.006 - 0.05 * a * a, R()); return [x, y, (0.35 + 0.65 * smooth(0.02, 0.05, Math.abs(x))) * (1 - 0.5 * smooth(0.9, 1.1, a))]; }, st, 3.6, 0.55 * Math.min(1, s.moustache)); }
  if (s.goatee) { P.dab(0, F.chinY + 0.02, 0.12, 0.045, st, 0.4 * s.goatee); P.dab(0, F.mouthY - F.lipLo - 0.022, 0.03, 0.02, st, 0.3 * s.goatee); hair(1500 * s.goatee, () => { const x = (R() + R() - 1) * 0.15, y = F.chinY - 0.035 + R() * 0.085 + 0.1 * Math.abs(x); return [x, y, 1 - smooth(0.03, 0.06, y - F.chinY - 0.1 * Math.abs(x)) * 0.8]; }, st, 4.2, 0.7 * Math.min(1, s.goatee)); }
  if (s.jawline) for (const sg of [-1, 1]) for (let i = 0; i < 1300 * s.jawline; i++) { const ph = 0.3 + R() * 1.15, v = 0.262 + (R() + R() - 1) * 0.034 + 0.05 * smooth(1.0, 1.4, ph) * R(), p = P.q(sg * ph, v); g.strokeStyle = rgba(st, 0.3 * Math.min(1, s.jawline) * (0.4 + R() * 0.6)); g.lineWidth = P.px(1); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + (R() - 0.5) * P.px(4), p[1] + P.px(5)); g.stroke(); }

  // ---- nostrils and lips ----
  { const nx = lerp(F.tipW * 0.5, F.alarW - F.alarR * 0.9, 0.5) + 0.004, ny = F.noseY + 0.0125; P.both(nx, ny, s.glam ? 0.0165 : 0.021, s.glam ? 0.0095 : 0.0125, mixc(s.deep, '#120605', 0.7), s.glam ? 0.78 : 0.95, 0.25); P.dab(0, F.noseY + 0.002, 0.06, 0.012, s.deep, 0.35); }
  const N = 40, curve = (up: boolean, t: number, dd = 0): [number, number][] => Array.from({ length: N + 1 }, (_, i) => { const q = -1 + (2 * i) / N; return P.p(...H.lip(q, up, t, dd, REST)); });
  const lineC = curve(true, 0);
  for (const up of [true, false]) { const out = curve(up, 1), col = up ? s.lipUp : s.lipLo; g.save(); g.filter = `blur(${P.px(1.5).toFixed(2)}px)`; g.fillStyle = col; P.path([...lineC, ...out.slice().reverse()], true); g.fill(); g.restore();
    g.save(); P.path([...lineC, ...out.slice().reverse()], true); g.clip();
    const mid = P.p(0, F.mouthY + (up ? F.lipUp * 0.45 : -F.lipLo * 0.5)), sc = P.scale(0, F.mouthY); P.dabPx(mid[0], mid[1], sc[0] * F.mouthW * 0.75, sc[1] * (up ? F.lipUp : F.lipLo) * 0.7, mixc(col, '#ffffff', 0.22), up ? 0.1 : 0.32);
    for (let i = 0; i < 46; i++) { const q = -0.95 + 1.9 * (i + R() * 0.6) / 46, a = P.p(...H.lip(q, up, 0.05, 0, REST)), b = P.p(...H.lip(q * 1.03, up, 0.55 + R() * 0.4, 0, REST)); g.strokeStyle = rgba(mixc(col, '#1a0508', 0.55), 0.05 + R() * 0.09); g.lineWidth = P.px(1.6); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    for (const e of [0, N]) P.dabPx(lineC[e][0], lineC[e][1], sc[0] * 0.03, sc[1] * 0.03, mixc(col, '#1a0508', 0.5), 0.55); g.restore(); }
  g.save(); g.filter = `blur(${P.px(1.1).toFixed(2)}px)`; g.strokeStyle = rgba(mixc(s.lipUp, '#120304', 0.78), 0.9); g.lineWidth = P.px(3.4); g.lineCap = 'round'; P.path(lineC); g.stroke(); g.restore();
  if (s.glam) lipShine(P, s, s.glam);

  if (s.star) { const [x, y, r] = s.star, [px, py] = P.p(x, y), k = P.scale(x, y); g.fillStyle = 'rgba(16,12,14,0.94)'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + 0.22 + (i * Math.PI) / 5, q = i % 2 ? r * 0.42 : r; g.lineTo(px + Math.cos(a) * q * k[0], py + Math.sin(a) * q * k[1]); } g.closePath(); g.fill(); }
  if (s.tattoo) neckTattoo(P);

  // ---- ear strip and swatches (flat colours sampled by lashes and the inside of lips and lids) ----
  { const y0 = (1 - EAR_STRIP) * W, h = EAR_STRIP * W; g.fillStyle = mixc(s.skin, s.deep, 0.15); g.fillRect(0, y0, W, h); const ex = EAR_UV.x0 * W, ew = EAR_UV.w * W, ey = (1 - EAR_UV.y0 - EAR_UV.h) * W, eh = EAR_UV.h * W;
    P.dabPx(ex + ew * 0.55, ey + eh * 0.45, ew * 0.5, eh * 0.55, s.warm, 0.4 * s.warmth); P.dabPx(ex + ew * 0.4, ey + eh * 0.55, ew * 0.2, eh * 0.24, s.deep, 0.75); P.dabPx(ex + ew * 0.62, ey + eh * 0.2, ew * 0.3, eh * 0.07, s.deep, 0.4); P.dabPx(ex + ew * 0.82, ey + eh * 0.42, ew * 0.07, eh * 0.25, s.deep, 0.35);
    const sw = (uv: [number, number], col: string) => { g.fillStyle = col; g.fillRect((uv[0] - 0.03) * W, y0 + h * 0.4, W * 0.06, h * 0.6); }; sw(SWATCH.lash, s.lash); sw(SWATCH.lipWall, mixc(s.lipLo, '#4a1216', 0.6)); sw(SWATCH.lidWall, mixc(s.warm, '#c08078', 0.35)); }
  return P;
}
const s0 = (x: number) => clamp(x, 0, 1.4);

// ---- make-up (only for faces with `glam`) ------------------------------------------------------------------------------
/** Even, lit skin: lifted blush, highlighter on the high points, soft shade below the cheekbones and along the jaw. */
function complexion(P: Painter, s: SkinSpec, m: Glam) {
  const F = P.H.f, cb = F.cheekBoneY, W = F.cheekW;
  { const g = P.g, a = P.q(0, 0.2)[1], n = P.q(0, 0.07)[1], gr = g.createLinearGradient(0, a, 0, n); gr.addColorStop(0, rgba(m.neck, 0)); gr.addColorStop(0.5, rgba(m.neck, 0.55)); gr.addColorStop(1, m.neck); g.fillStyle = gr; g.fillRect(0, a, P.W, P.q(0, 0)[1] - a); }
  P.both(W * 0.8, cb - 0.075, 0.1, 0.034, s.deep, 0.5 * m.contour, 0.5); P.both(W * 0.78, F.chinY + 0.1, 0.05, 0.1, s.deep, 0.42 * m.contour, -0.5); P.both(F.templeW * 0.88, F.browY + 0.05, 0.05, 0.08, s.deep, 0.36 * m.contour);
  P.both(W * 0.72, cb - 0.035, 0.12, 0.075, m.blush, m.blushA, 0.35); P.dab(0, F.tipY + 0.01, 0.045, 0.03, m.blush, m.blushA * 0.35);
  for (const sg of [-1, 1]) P.line([[sg * (F.alarW + 0.019), F.alarY - 0.018], [sg * (F.alarW + 0.012), F.alarY + 0.005], [sg * (F.alarW - 0.004), F.alarY + 0.027], [sg * (F.alarW - 0.03), F.alarY + 0.046], [sg * (F.alarW - 0.042), F.alarY + 0.075]], s.deep, 0.3, 12, 7);   // the flank of the nose turns away softly
  P.both(F.mouthW + 0.017, F.mouthY + 0.008, 0.014, 0.022, s.deep, 0.4, -0.3); P.both(F.mouthW + 0.036, F.mouthY + 0.016, 0.014, 0.024, m.glow, m.glowA * 0.5, -0.3);   // dimple: a soft shade at the corner, light on the cheek beside it
  P.both(F.eyeX - 0.012, F.eyeY - F.eyeLo - 0.036, 0.062, 0.03, s.light, 0.22, -0.12);                                                  // bright, rested under-eye
  P.both(W * 0.68, cb + 0.022, 0.085, 0.036, m.glow, m.glowA, 0.3); P.both(F.browOut * 0.86, F.browPeakY - 0.03, 0.045, 0.011, m.glow, m.glowA * 0.6, -0.12);
  P.dab(0, (F.nasionY + F.tipY) / 2 + 0.015, 0.024, 0.08, m.glow, m.glowA * 0.4); P.dab(0, F.tipY + 0.01, 0.022, 0.018, m.glow, m.glowA * 0.7);
  P.dab(0, F.mouthY + F.lipUp + 0.012, 0.02, 0.008, m.glow, m.glowA * 0.75); P.dab(0, F.chinY + 0.068, 0.034, 0.02, m.glow, m.glowA * 0.45); P.dab(0, F.browY + 0.1, 0.1, 0.05, m.glow, m.glowA * 0.35);
}
/** Lid colour, crease, tapered liner with a flick. Painted on the lid loops of the mesh, so it closes with the eye. */
function glamEye(P: Painter, s: SkinSpec, m: Glam, sg: number) {
  const F = P.H.f, g = P.g, N = 32, at = (t: number, up: boolean, off: number): [number, number] => [sg * (F.eyeX + F.eyeW * t * (1 + Math.max(0, off) * 0.6)), F.eyeY + P.H.lidEdge(t, up, REST) + (up ? off : -off)];
  const row = (up: boolean, off: (t: number) => number, a = -1, b = 1) => Array.from({ length: N + 1 }, (_, i) => { const t = lerp(a, b, i / N); return at(t, up, off(t)); });
  const fill = (pts: [number, number][], col: string, a: number, blur: number) => { g.save(); g.filter = `blur(${P.px(blur).toFixed(2)}px)`; g.fillStyle = rgba(col, a); P.path(pts.map(p => P.p(p[0], p[1])), true); g.fill(); g.restore(); };
  const cr = F.crease, lash = (o: (t: number) => number) => row(true, o);
  fill([...lash(() => -0.002), ...lash(t => cr * (1.05 + 0.75 * smooth(-0.4, 0.8, t))).reverse()], m.lid, 0.62 * m.lidA, 6);              // wash of colour to just above the crease
  P.dab(sg * (F.eyeX + F.eyeW * 0.86), F.eyeY + F.eyeTilt + cr * 1.25, 0.036, 0.02, m.lid, 0.75 * m.lidA, sg * 0.5);                      // deeper outer corner
  P.line(lash(() => cr * 1.08).slice(5), mixc(m.lid, s.deep, 0.5), 0.55 * m.lidA, 4.4, 2.2);                                              // crease
  P.dab(sg * (F.eyeX - F.eyeW * 0.12), F.eyeY + P.H.lidEdge(-0.1, true, REST) + cr * 0.52, 0.042, 0.011, m.shimmer, 0.42 * m.lidA); P.dab(sg * (F.eyeX - F.eyeW * 1.04), F.eyeY + P.H.lidEdge(-1, true, REST) + 0.002, 0.011, 0.009, m.shimmer, 0.45 * m.lidA);
  // lower lash line: smoky only on the outer half
  P.line(row(false, () => 0.004, 0.0, 1), m.lid, 0.6 * m.lidA, 5, 2.4); P.line(row(false, () => 0.0012, -0.2, 1), s.lash, 0.5 * s.liner, 2.4, 0.8);
  // liner: hair thin at the nose, full at the outer third, then the flick
  const [L, rise, w] = m.wing, c = at(1, true, 0), th = (t: number) => lerp(0.0016, w, Math.pow(smooth(-1.05, 0.95, t), 1.25)), top = row(true, th, -0.96, 0.9), tip: [number, number] = [c[0] + sg * L, c[1] + rise];
  fill([...row(true, () => -0.0015, -0.96, 1), [c[0] + sg * L * 0.42, c[1] + rise * 0.24], tip, [c[0] + sg * L * 0.36, c[1] + rise * 0.36 + w * 0.8], ...top.reverse()], s.lash, s.liner, 0.55);
}
/** One clean tapered shape, softer at the nose, with fine hairs that follow the arch. */
function groomedBrow(P: Painter, s: SkinSpec, sg: number) {
  const F = P.H.f, H = P.H, g = P.g, R = P.R, N = 30, X = (t: number) => lerp(F.browIn, F.browOut, t), h = (t: number) => F.browThick * lerp(0.8, 1, smooth(0, 0.3, t)) * (1 - 0.9 * Math.pow(smooth(0.42, 1.02, t), 1.15));
  const up: [number, number][] = [], lo: [number, number][] = []; for (let i = 0; i <= N; i++) { const t = i / N, y = H.browLine(X(t)); up.push([sg * X(t), y + h(t) * (0.8 + 0.12 * t)]); lo.push([sg * X(t), y - h(t) * (0.8 - 0.12 * t)]); }
  const a = P.p(sg * F.browIn, F.browInY), b = P.p(sg * F.browOut, F.browOutY), shape = [...up, ...lo.slice().reverse()].map(p => P.p(p[0], p[1]));
  for (const [blur, k] of [[3, 0.45], [1, 0.6]]) { const gr = g.createLinearGradient(a[0], a[1], b[0], b[1]); gr.addColorStop(0, rgba(s.brow, 0.3 * k)); gr.addColorStop(0.28, rgba(s.brow, k * F.browDense)); gr.addColorStop(1, rgba(s.brow, k * F.browDense)); g.save(); g.filter = `blur(${P.px(blur).toFixed(2)}px)`; g.fillStyle = gr; P.path(shape, true); g.fill(); g.restore(); }
  g.lineCap = 'round'; for (let i = 0; i < 130; i++) { const t = Math.pow(R(), 0.95) * 0.95, o = R() * 1.5 - 0.85, x = X(t), y = H.browLine(x) + o * h(t), slope = (H.browLine(x + 0.01) - H.browLine(x)) / 0.01, an = Math.atan(slope) + lerp(0.7, 0.1, smooth(0, 0.35, t)) - 0.35 * o * smooth(0.15, 0.5, t), len = 0.019 * (0.7 + 0.5 * R()) * lerp(1, 0.8, t), p = P.p(sg * x, y), q = P.p(sg * (x + Math.cos(an) * len), y + Math.sin(an) * len * 0.75);
    g.strokeStyle = rgba(s.brow, 0.3 + 0.45 * R()); g.lineWidth = P.px(0.9 + 0.8 * R()); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
}
/** Pencil line on the border, a lit cupid's bow and a wet shine on both lips. */
function lipShine(P: Painter, s: SkinSpec, m: Glam) {
  const F = P.H.f, N = 40, c = (up: boolean, t: number, a = -1, b = 1): [number, number][] => Array.from({ length: N + 1 }, (_, i) => P.H.lip(lerp(a, b, i / N), up, t, 0, REST));
  P.line(c(true, 0.98), m.lipLine, 0.6, 2.4, 1.3); P.line(c(false, 0.98), m.lipLine, 0.5, 2.6, 1.5);
  for (const [t, a, b, w, k] of [[0.52, -0.5, -0.02, 3.4, 0.42], [0.5, 0.06, 0.46, 3, 0.3], [0.58, -0.14, 0.1, 3, 0.3]] as const) P.line(c(false, t, a, b), '#ffe3dc', k * m.gloss, w, 1.8);
  for (const e of [-1, 1]) P.line(c(true, 0.7, 0.14 * e, 0.42 * e), '#ffd9d2', 0.3 * m.gloss, 2.4, 1.5);
}

/** Abstract flowing script-like ink on the right side of the neck. */
function neckTattoo(P: Painter) {
  const g = P.g, K = '#17161b'; g.save(); g.filter = `blur(${P.px(0.8).toFixed(2)}px)`; const at = (a: number, b: number) => P.q(-(0.62 + a * 0.62), 0.045 + b * 0.165);
  const rib = (pts: [number, number][], w: number, a: number) => { const q = pts.map(p => at(p[0], p[1])); g.strokeStyle = rgba(K, a); g.lineCap = 'round'; for (let i = 0; i < q.length - 1; i++) { const t = i / (q.length - 1); g.lineWidth = P.px(w * (0.35 + Math.sin(t * Math.PI) * 0.9)); g.beginPath(); g.moveTo(q[i][0], q[i][1]); g.lineTo(q[i + 1][0], q[i + 1][1]); g.stroke(); } };
  const sw = (cx: number, cy: number, r: number, a0: number, turn: number, k: number): [number, number][] => Array.from({ length: 26 }, (_, i) => { const t = i / 25, a = a0 + turn * t, q = r * (1 - k * t); return [cx + Math.cos(a) * q, cy + Math.sin(a) * q * 1.1]; });
  P.dabPx(...at(0.5, 0.5), P.px(60), P.px(62), K, 0.22);
  rib(sw(0.55, 0.62, 0.4, 0.3, 5.2, 0.72), 9, 0.68); rib(sw(0.42, 0.34, 0.34, 2.6, -4.6, 0.66), 9, 0.66); rib([[0.02, 0.1], [0.2, 0.3], [0.32, 0.55], [0.5, 0.74], [0.75, 0.9], [0.98, 0.97]], 8, 0.62); rib([[0.1, 0.62], [0.3, 0.52], [0.55, 0.45], [0.8, 0.3], [0.96, 0.1]], 7, 0.6); rib(sw(0.76, 0.24, 0.2, 1.0, 5.4, 0.6), 6, 0.6); rib(sw(0.24, 0.78, 0.18, 4, -5, 0.5), 6, 0.55); g.restore();
}
