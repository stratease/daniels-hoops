// Each person's hair, per outfit.
import * as THREE from 'three';
import type { CharId, OutfitId } from '../../data/roster';
import { add, clamp, gauss, lerp, lin, mixc, noise3, norm, rgba, smooth, type RGB, type V3 } from './kit';
import { CELLS, DENSE, HairKit, lineAt, mixRGB, scaleRGB, type Cell, type HairTex, type Line } from './hair';
import type { Painter } from './paint';
import type { Head } from './sculpt';

export interface Swing { name: string; at: V3; tip: V3; parent: number | 'head'; stiffness: number; damping: number; gravity: number; limit: number }
export interface Style { tex: HairTex; paint?: (p: Painter) => void; build?: (k: HairKit) => void; swings?: Swing[]; roughness?: number; cover?: Line }
const DEG = Math.PI / 180;

/** Scalp tint above a hairline, fading in over `fade` head units, broken up with little strokes. */
function paintScalp(P: Painter, H: Head, L: Line, col: string, o: { fade: number | ((phi: number) => number); a: number; dots: number; len?: number; lean?: number; edge?: number; top?: Line; w?: number }) {
  const g = P.g, S = new HairKit(H, 1, 1).S, C = 60, layers = 7; const fd = typeof o.fade === 'number' ? () => o.fade as number : o.fade, row = (LL: Line, off: (phi: number) => number) => Array.from({ length: C + 1 }, (_, i) => { const phi = -Math.PI + (i / C) * Math.PI * 2; return P.q(phi, S.vAt(phi, Math.min(0.998, lineAt(LL, phi) + off(phi)))); });
  const upper = o.top ? row(o.top, () => 0).reverse() : [[P.W, 0], [0, 0]] as [number, number][];
  g.save(); g.filter = `blur(${P.px((o.edge ?? 1) * 5).toFixed(2)}px)`; for (let k = 0; k < layers; k++) { const low = row(L, phi => 0.004 + (k / layers) * fd(phi)); const a = 1 - Math.pow(1 - o.a, 1 / layers); g.fillStyle = rgba(col, a); P.path([...low, ...upper] as [number, number][], true); g.fill(); } g.restore();
  // strokes are batched into a few tones, one path each: thousands of single strokes would dominate the build time
  g.lineCap = 'round'; const R = P.R, tones = [0, 0.14, 0.28, 0.4].map(k => mixc(col, '#000000', k)), bins = Array.from({ length: 16 }, () => new Path2D()), wd = P.px(o.w ?? 1.1);
  for (let i = 0; i < o.dots; i++) { const phi = (R() * 2 - 1) * Math.PI, y0 = lineAt(L, phi), y1 = o.top ? lineAt(o.top, phi) : 1, y = y0 - 0.008 + Math.pow(R(), 1.7) * (y1 - y0), t = clamp((y - y0 + 0.012) / Math.max(0.01, fd(phi))), q = P.q(phi, S.vAt(phi, y)), an = (o.lean ?? 0) + (R() - 0.5) * 1.3 - Math.PI / 2, l = P.px((o.len ?? 5) * (0.5 + R())), al = (0.12 + 0.55 * t) * (0.4 + 0.6 * R()); const B = bins[(i & 3) * 4 + Math.min(3, Math.floor(al * 6))]; B.moveTo(q[0], q[1]); B.lineTo(q[0] + Math.cos(an) * l, q[1] + Math.sin(an) * l); }
  bins.forEach((B, i) => { g.strokeStyle = rgba(tones[i >> 2], ((i & 3) + 0.5) / 6); g.lineWidth = wd * [0.75, 1, 1.15, 0.9][i >> 2]; g.stroke(B); });
}
const L = (...a: number[]): Line => { const r: Line = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; };
const MEN = L(0, 0.835, 26, 0.832, 43, 0.8, 52, 0.725, 60, 0.645, 71, 0.59, 79, 0.47, 86, 0.43, 93, 0.49, 102, 0.585, 118, 0.52, 136, 0.35, 180, 0.2);
const BLACK = '#120d0b';

/** Dense core plus cut-out curl clusters seated on it, so the outline breaks into real curls from every side. */
function curlyMass(k: HairKit, line: Line, th: (phi: number, y: number) => number, c0: RGB, c1: RGB, o: { n: number; size: [number, number]; cells: Cell[]; yMin: number; lift: number; up?: number; lumps?: number; core?: number; droop?: number; uv?: number; shell?: Line; aspect?: number; front?: number }) {
  const S = k.S, R = k.R, core = o.core ?? 0.86;
  k.shell(o.shell ?? line.map(([d, y]): [number, number] => [d, y + 0.022 * (1 - smooth(55, 80, d))]), (p, y) => th(p, y) * core, (_p, y, t) => scaleRGB(mixRGB(c0, c1, 0.45 * smooth(0.1, 0.9, t)), 0.7 + 0.35 * smooth(0.6, 1, y)), { cols: 38, rows: 10, uv: [o.uv ?? 3, 1], bump: o.lumps ?? 0.03, freq: 11, edge: 0.09, rise: true });
  const N = k.n(o.n), ga = 2.399963;
  for (let i = 0; i < N; i++) {                                              // even spiral over the scalp, jittered
    const phi = ((i * ga + R() * 0.5) % (Math.PI * 2)) - Math.PI, yy = 1 - (i + R()) / N * (1 - o.yMin), y = Math.min(0.997, yy); if (y < lineAt(line, phi) + 0.02) continue;
    const h = th(phi, y), v = S.vAt(phi, y), n = S.grow(phi, v), root = S.up(phi, v, h * core * 0.55), tz: V3 = norm([R() - 0.5, R() - 0.5 + (o.up ?? 0), R() - 0.5]), dir = norm(add(n, tz, o.lift)), w = lerp(o.size[0], o.size[1], R()) * lerp(0.62, 1, smooth(0.015, 0.09, h)), ht = w * (o.aspect ?? 1);
    k.card(root, dir, norm([root[0], root[1] - 0.56, root[2] + 0.03]), w, ht + h * core * 0.45, o.cells[Math.floor(R() * o.cells.length)], scaleRGB(c0, 0.4), scaleRGB(c1, 0.7 + 0.6 * R()), { bend: [n[0] * 0.05, -(o.droop ?? 0.2), n[2] * 0.05], segs: 2 });
  }
  // the front edge: curls that start on the hairline and stand up, so no cap rim shows
  for (let i = 0; i < k.n(o.front ?? 30); i++) { const phi = (((i + 0.5) / k.n(o.front ?? 30)) * 2 - 1) * 0.8, y = lineAt(line, phi) + 0.006 + 0.03 * R(), v = S.vAt(phi, y), n = S.H.normal(phi, v), g = S.grow(phi, v), w = o.size[0] * (0.8 + 0.35 * R()); k.card(S.at(phi, v, 0.002), norm([g[0] + (R() - 0.5) * 0.5, g[1] + 0.1, g[2] + 0.35 + 0.4 * R()]), norm([Math.sin(phi), 0.5, Math.cos(phi)]), w, w * (o.aspect ?? 1) + 0.02, o.cells[Math.floor(R() * o.cells.length)], scaleRGB(c0, 0.5), scaleRGB(c1, 0.7 + 0.4 * R()), { bend: [0, 0, 0.02], segs: 2, side: [Math.cos(phi), 0, -Math.sin(phi)] }); }
}
export const capPick = (k: HairKit, line: Line, th: (phi: number, y: number) => number, yMin: number) => () => { const phi = (k.R() * 2 - 1) * Math.PI, y = lerp(yMin, 0.999, 1 - (1 - k.R()) ** 1.6); if (y < lineAt(line, phi) + 0.012) return null; const v = k.S.vAt(phi, y); return { p: k.S.at(phi, v, th(phi, y) * 0.93), n: k.H.normal(phi, v) }; };

export function styleFor(id: CharId, outfit: OutfitId, H: Head): Style {
  const c = (h: string) => lin(h);
  switch (id) {
    case 'frednard': {
      const line = L(0, 0.806, 30, 0.804, 46, 0.785, 53, 0.72, 59, 0.64, 70, 0.58, 79, 0.47, 86, 0.43, 93, 0.49, 102, 0.585, 118, 0.52, 136, 0.35, 180, 0.2), th = (p: number, y: number) => { const r = 0.003 + 0.014 * smooth(0.66, 0.8, y) + 0.056 * smooth(0.76, 0.92, y); return r + 0.022 * gauss(y - 0.89, 0.06) + 0.006 * Math.cos(p); };
      return { tex: 'curl', cover: L(0, 0.83, 44, 0.81, 60, 0.77, 90, 0.76, 118, 0.73, 136, 0.65, 180, 0.55), paint: P => paintScalp(P, H, line, BLACK, { fade: p => lerp(0.035, 0.26, smooth(0.85, 1.25, Math.abs(p))), a: 0.98, dots: 2600, len: 4, edge: 0.5 }),
        build: k => curlyMass(k, line, th, c('#1c1411'), c('#30241e'), { n: 280, size: [0.07, 0.1], aspect: 0.4, cells: CELLS.fuzz, yMin: 0.7, lift: 0.4, lumps: 0.008, core: 0.95, droop: 0, uv: 4, front: 30, shell: L(0, 0.812, 30, 0.81, 45, 0.794, 53, 0.755, 60, 0.74, 71, 0.735, 90, 0.73, 118, 0.7, 136, 0.62, 180, 0.52) }) };
    }
    case 'jeremiah': {
      const line = L(0, 0.775, 24, 0.775, 42, 0.755, 53, 0.69, 62, 0.62, 73, 0.555, 81, 0.46, 87, 0.43, 94, 0.5, 103, 0.59, 118, 0.52, 136, 0.36, 180, 0.22), th = (p: number, y: number) => 0.012 + 0.1 * smooth(0.55, 0.72, y) + 0.045 * smooth(0.8, 1, y) + 0.02 * smooth(0.3, 0.6, y) * smooth(1.7, 2.6, Math.abs(p));
      return { tex: 'curl', cover: line, paint: P => paintScalp(P, H, line, '#0f0a08', { fade: 0.1, a: 0.97, dots: 2600, len: 5 }), build: k => curlyMass(k, line, th, c('#17100d'), c('#5a3626'), { n: 300, size: [0.13, 0.18], front: 34, cells: CELLS.curls, yMin: 0.56, lift: 1.1, up: 0.05, lumps: 0.03, droop: 0.1 }) };
    }
    case 'wealth': {
      if (outfit === 'signature') return { tex: 'curl', paint: P => paintScalp(P, H, MEN, BLACK, { fade: 0.14, a: 0.93, dots: 2200, len: 4 }) };
      const line = L(0, 0.835, 24, 0.83, 40, 0.8, 51, 0.72, 60, 0.64, 71, 0.585, 79, 0.47, 86, 0.43, 93, 0.5, 102, 0.59, 118, 0.52, 136, 0.35, 180, 0.2), th = (p: number, y: number) => 0.01 + 0.066 * smooth(0.52, 0.72, y) + 0.105 * smooth(0.76, 1, y);
      return { tex: 'curl', cover: line, paint: P => paintScalp(P, H, line, BLACK, { fade: 0.12, a: 0.95, dots: 2400, len: 4 }), build: k => curlyMass(k, line, th, c('#17110f'), c('#4a3024'), { n: 300, size: [0.1, 0.145], front: 36, cells: CELLS.curls, yMin: 0.6, lift: 0.9, up: 0.15, lumps: 0.026, droop: 0.03, uv: 3.5 }) };
    }
    case 'nathan': {
      const line = L(0, 0.8, 20, 0.79, 36, 0.745, 47, 0.67, 56, 0.58, 66, 0.5, 80, 0.42, 92, 0.46, 102, 0.52, 118, 0.44, 136, 0.28, 180, 0.12), th = (p: number, y: number) => 0.03 + 0.045 * smooth(0.4, 0.62, y) + 0.115 * smooth(0.7, 0.98, y);
      return { tex: 'curl', cover: line, paint: P => paintScalp(P, H, line, '#3a2519', { fade: 0.08, a: 0.9, dots: 2200, len: 9, w: 1 }), build: k => { const c0 = c('#3a2618'), c1 = c('#8a5e40'), R = k.R, S = k.S; curlyMass(k, line, th, c0, c1, { n: 230, size: [0.15, 0.2], cells: [...CELLS.curls, ...CELLS.ring], yMin: 0.32, lift: 0.9, up: 0.1, lumps: 0.034, droop: 0.05 });
        for (let i = 0; i < k.n(56); i++) { const top = i % 3 !== 0, phi = (R() * 2 - 1) * Math.PI, y = top ? lerp(0.86, 0.995, R()) : lerp(0.5, 0.86, R()); if (y < lineAt(line, phi) + (Math.abs(phi) < 1.3 ? 0.16 : 0.05)) continue; const v = S.vAt(phi, y), n = S.H.normal(phi, v), root = S.at(phi, v, th(phi, y) * 0.6), a = R() * 6.28; k.spring(root, norm(add(n, [Math.cos(a) * 0.9, top ? 0.5 : -0.1, Math.sin(a) * 0.9])), n, lerp(0.13, 0.21, R()), lerp(0.017, 0.024, R()), scaleRGB(c0, 1.6), scaleRGB(c1, 0.9 + 0.5 * R()), [Math.cos(a) * 0.25, -0.35 * R(), Math.sin(a) * 0.25]); } } };
    }
    case 'daddy': {
      const line = L(0, 0.99, 38, 0.985, 47, 0.95, 53, 0.86, 58, 0.75, 63, 0.66, 71, 0.55, 80, 0.455, 92, 0.48, 101, 0.585, 116, 0.5, 136, 0.33, 180, 0.19), brown = '#65564a', grey = '#a3978c';
      return { tex: 'strand', paint: P => {
        // short stubbly sides that hug the skull: soft tone plus thousands of tiny strokes, greying towards the ears
        paintScalp(P, H, line, brown, { fade: 0.13, a: 0.9, dots: 3400, len: 7, w: 1, edge: 4 }); paintScalp(P, H, line, grey, { fade: 0.1, a: 0.05, dots: 3400, len: 7, w: 0.8, edge: 2.4 });
        const g = P.g, S = new HairKit(H, 1, 1).S, R = P.R; for (let i = 0; i < 620; i++) { const u = (R() + R() - 1), w = R(), phi = u * 0.42, y = lerp(0.9 + Math.abs(u) * 0.05, 0.995, w), q = P.q(phi, S.vAt(phi, y)); g.strokeStyle = rgba('#9a7c5e', 0.1 + 0.26 * R() * (1 - Math.abs(u))); g.lineWidth = P.px(1.2); g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + (R() - 0.5) * P.px(9), q[1] - P.px(9 * R())); g.stroke(); } P.dabPx(...P.q(0, S.vAt(0, 0.95)), P.px(70), P.px(42), '#9a7c5e', 0.3);
      }, build: k => { const R = k.R, S = k.S, a0 = c('#8d755a'), a1 = c('#cdb594');
        // the tuft: fine, light, swept up and over to his left
        for (let i = 0; i < k.n(46); i++) { const u = ((i * 0.618034) % 1) * 2 - 1, w = (i + 0.5) / k.n(46), phi = u * lerp(0.3, 0.75, w), y = lerp(0.925 + Math.abs(u) * 0.025, 0.99, w), v = S.vAt(phi, y), root = S.at(phi, v, -0.02), h = (0.075 + 0.085 * R()) * (1 - 0.45 * u * u) * lerp(1, 0.75, w); k.card(root, norm([u * 0.25 + 0.12 + (R() - 0.5) * 0.3, 1, 0.12 - 0.5 * w]), norm([u * 0.5, 0.55, 0.8]), 0.06 * (0.8 + 0.5 * R()), h, CELLS.wisp[i & 1], a0, mixRGB(a0, a1, 0.4 + 0.6 * R()), { bend: [0.3 + 0.2 * R(), -0.12, -0.35], segs: 3, side: norm([1, 0, (R() - 0.5) * 1.6]) }); }
      } };
    }
    case 'robert': {
      // baby-fine dark hair, thin and flat enough to live entirely in the paint
      const line = L(0, 0.8, 24, 0.795, 42, 0.755, 55, 0.7, 65, 0.6, 76, 0.52, 86, 0.43, 95, 0.47, 104, 0.51, 120, 0.42, 138, 0.27, 180, 0.12);
      return { tex: 'strand', paint: P => { paintScalp(P, H, line, '#4a3324', { fade: 0.12, a: 0.93, dots: 2600, len: 16, w: 1.2, edge: 5, lean: 0.4 }); paintScalp(P, H, line, '#33221a', { fade: 0.2, a: 0.3, dots: 3400, len: 22, w: 1.1, edge: 6, lean: 0.4 }); paintScalp(P, H, L(...line.flat()).map(([d, y]) => [d, y + 0.06]), '#8a6446', { fade: 0.2, a: 0.05, dots: 1300, len: 20, w: 1, edge: 6, lean: 0.4 }); } };
    }
    case 'bright': return cornrows(H);
    case 'favour': {
      const line = L(0, 0.8, 24, 0.795, 42, 0.755, 54, 0.67, 63, 0.58, 73, 0.5, 80, 0.4, 86, 0.38, 94, 0.45, 103, 0.53, 118, 0.45, 138, 0.28, 180, 0.13);
      const base = (P: Painter) => paintScalp(P, H, line, '#17100d', { fade: 0.07, a: 0.92, dots: 2600, len: 12, w: 0.9, edge: 1.3 });
      if (outfit === 'signature') return { tex: 'strand', paint: base };
      return { tex: 'curl', paint: base, build: k => { const R = k.R; k.shell(L(0, 0.822, 24, 0.818, 42, 0.78, 54, 0.7, 63, 0.61, 75, 0.53, 86, 0.49, 100, 0.55, 118, 0.48, 138, 0.32, 180, 0.17), () => 0.013, (p, y) => scaleRGB(c('#1b1310'), 0.8 + 0.4 * gauss(((p * 9) % 1 + 1) % 1 - 0.5, 0.3)), { cols: 44, rows: 10, uv: [4, 1], bump: 0.004, freq: 30, edge: 0.05 });
        for (const s of [1, -1]) { const C: V3 = [s * 0.29, 1.0, -0.09], r = 0.175; k.b.blob(C, [r * 0.93, r * 0.88, r * 0.93], k.n(12), k.n(20), { uv: d => [Math.atan2(d[0], d[2]) / 6.283 * 2, DENSE(0.5 + 0.48 * d[1])], d: d => 0.1 * noise3(d[0] * 5 + s * 3, d[1] * 5, d[2] * 5) + 0.05 * noise3(d[0] * 11, d[1] * 11, d[2] * 11 + s), c: d => scaleRGB(c('#2a1c17'), 0.62 + 0.5 * smooth(-0.8, 0.9, d[1])) });
          for (let i = 0; i < k.n(90); i++) { const y = 1 - 2 * (i + 0.5) / k.n(90), a = i * 2.399963, q = Math.sqrt(1 - y * y), d: V3 = [q * Math.cos(a), y, q * Math.sin(a)]; k.card(add(C, d, r * 0.68), norm(add(d, [R() - 0.5, R() - 0.5, R() - 0.5], 0.9)), norm(add(d, [0, 0.3, 0])), 0.12, 0.095, i % 3 ? CELLS.fuzz[i % 2] : CELLS.curls[i % 9 / 3], c('#1a120f'), scaleRGB(c('#3d2a22'), 0.8 + 0.5 * R())); } } } };
    }
    case 'mommy': return outfit === 'special' ? sleekBun(H) : redHair(H);
    case 'grandma': {
      const line = L(0, 0.8, 24, 0.795, 44, 0.75, 56, 0.66, 66, 0.58, 76, 0.48, 86, 0.43, 95, 0.5, 104, 0.57, 118, 0.48, 138, 0.3, 180, 0.15);
      return { tex: 'curl', paint: P => { const edge = L(0, 0.772, 24, 0.765, 44, 0.72, 56, 0.635, 66, 0.55, 76, 0.45, 86, 0.41, 95, 0.48, 104, 0.55, 118, 0.46, 138, 0.28, 180, 0.13); paintScalp(P, H, edge, '#4a403c', { fade: 0.05, a: 0.75, dots: 700, len: 9, w: 0.9, edge: 1.4 }); paintScalp(P, H, edge, '#b9b2ab', { fade: 0.02, a: 0.05, dots: 1500, len: 11, w: 0.9, edge: 2 }); } };
    }
  }
}

function cornrows(H: Head): Style {
  const line = L(0, 0.795, 24, 0.79, 42, 0.75, 54, 0.665, 63, 0.575, 73, 0.5, 81, 0.4, 87, 0.37, 95, 0.45, 104, 0.53, 118, 0.45, 138, 0.28, 180, 0.13), c0 = lin('#150f0c'), c1 = lin('#33241c');
  // rows run from the hairline over the crown and gather at the back of the head
  const starts = [-84, -70, -57, -44, -31, -18.5, -6, 6, 18.5, 31, 44, 57, 70, 84], path = (d: number, t: number): [number, number] => { const s = Math.sign(d), a = Math.abs(d), y0 = lineAt(line, d * DEG) + 0.008, ph1 = s * lerp(168, 128, a / 82) * DEG, top = lerp(1.0, 0.76, Math.pow(a / 82, 1.15)), y1 = lerp(0.42, 0.34, a / 82); const x0 = Math.sin(d * DEG), z0 = Math.cos(d * DEG), x1 = Math.sin(ph1), z1 = Math.cos(ph1), e = smooth(0, 1, t); const px = lerp(x0, x1, e), pz = lerp(z0, z1, e) + (a < 30 ? 0 : 0); void px; const yArc = t < 0.5 ? lerp(y0, top, Math.sin(t * Math.PI)) : lerp(y1, top, Math.pow(Math.sin(t * Math.PI), 0.8)); return [Math.atan2(px, pz + 1e-4), Math.min(0.996, yArc)]; };
  return { tex: 'strand', paint: P => { paintScalp(P, H, line, '#1a120e', { fade: 0.045, a: 0.9, dots: 1800, len: 8, w: 0.9, edge: 1.6 });
      // neat partings between the rows
      const g = P.g, S = new HairKit(H, 1, 1).S; g.save(); g.lineCap = g.lineJoin = 'round'; g.filter = `blur(${P.px(1.2).toFixed(2)}px)`; for (let i = 0; i < starts.length - 1; i++) { const d = (starts[i] + starts[i + 1]) / 2 + 0.01, pts: [number, number][] = []; for (let j = 0; j <= 26; j++) { const [ph, y] = path(d, j / 26), q = P.q(ph, S.vAt(ph, y)); if (pts.length && Math.abs(q[0] - pts[pts.length - 1][0]) > P.W * 0.2) break; pts.push(q); } g.strokeStyle = 'rgba(104,68,52,0.8)'; g.lineWidth = P.px(5); P.path(pts); g.stroke(); } g.restore(); },
    build: k => { const S = k.S, R = k.R;
      starts.forEach((d, i) => { const n = Math.round(lerp(18, 13, Math.abs(d) / 82) * (k.q < 0.8 ? 0.55 : 1)), pts: V3[] = []; let last: V3 = [0, 0, 0];
        for (let j = 0; j <= n; j++) { const [ph, y] = path(d, j / n), v = S.vAt(ph, y); last = S.at(ph, v, 0.002 + 0.01 * smooth(0, 0.1, j / n)); pts.push(last); }
        k.braid(pts, 0.0165, 0.0225, c0, c1, k.q < 0.8 ? 3 : 4);
        const tail: V3[] = [last], len = 0.3 + 0.1 * R(), sx = last[0] * 0.25 + (R() - 0.5) * 0.06; k.b.skin = [26 + (d < 0 ? 1 : 0), 1, 0, 0]; for (let j = 1; j <= 8; j++) { const t = j / 8; tail.push([last[0] + sx * t + 0.008 * Math.sin(t * 9 + i), last[1] - len * t, last[2] - 0.075 * Math.sin(t * 2.4) + 0.012 * Math.sin(t * 7 + i * 2)]); } k.braid(tail, 0.02, 0.01, c0, c1, 3); k.b.skin = [5, 1, 0, 0]; });
      // two loose twists by the temples, as in the photos
      for (const s of [1, -1]) { const ph = s * 0.86, v = S.vAt(ph, 0.76), a = S.at(ph, v, 0.02), pts: V3[] = [a]; for (let j = 1; j <= 8; j++) { const t = j / 8; pts.push([a[0] + s * (0.045 * Math.sin(t * 1.7)) , a[1] + 0.03 * Math.sin(t * 3) - 0.2 * t * t - 0.05 * t, a[2] + 0.045 * Math.sin(t * 2) + 0.006 * Math.sin(t * 11)]); } k.braid(pts, 0.012, 0.006, c0, c1, 4); }
      },
    swings: [{ name: 'twistL', at: [0.12, 0.42, -0.46], tip: [0.04, -0.3, -0.05], parent: 'head', stiffness: 90, damping: 9, gravity: 1.5, limit: 0.9 }, { name: 'twistR', at: [-0.12, 0.42, -0.46], tip: [-0.04, -0.3, -0.05], parent: 'head', stiffness: 90, damping: 9, gravity: 1.5, limit: 0.9 }] };
}

function sleekBun(H: Head): Style {
  const line = L(0, 0.8, 22, 0.795, 42, 0.75, 54, 0.665, 63, 0.585, 73, 0.5, 80, 0.4, 86, 0.38, 94, 0.45, 103, 0.565, 116, 0.46, 138, 0.27, 180, 0.13), a = lin('#120d0c'), b = lin('#2c211e');
  return { tex: 'strand', roughness: 0.4, cover: line, paint: P => paintScalp(P, H, line, '#120d0c', { fade: 0.035, a: 0.95, dots: 3000, len: 15, w: 0.8, edge: 1.1 }), build: k => { const S = k.S, R = k.R;
    k.shell(L(0, 0.812, 22, 0.808, 42, 0.765, 54, 0.685, 63, 0.61, 75, 0.53, 86, 0.5, 100, 0.575, 116, 0.48, 138, 0.29, 180, 0.15), (_p, y) => 0.012 + 0.012 * smooth(0.7, 1, y), (p, y) => mixRGB(a, b, 0.35 + 0.35 * noise3(p * 9, y * 2, 1)), { cols: 50, rows: 14, uv: [3, 1], edge: 0.06, bump: 0.004, freq: 9 });
    const C: V3 = [0, 0.33, -0.5]; k.b.blob(C, [0.15, 0.13, 0.115], k.n(12), k.n(20), { uv: d => [Math.atan2(d[1], d[0]) / 6.283 * 2 + d[2] * 0.6, DENSE(0.5 + 0.48 * d[2])], d: d => { const an = Math.atan2(d[1], d[0]), r = Math.hypot(d[0], d[1]); return 0.06 * Math.sin(an * 1 + r * 9) + 0.02 * noise3(d[0] * 7, d[1] * 7, d[2] * 7); }, c: d => mixRGB(a, b, 0.4 + 0.4 * Math.sin(Math.atan2(d[1], d[0]) + Math.hypot(d[0], d[1]) * 9)) });
    k.b.tube(Array.from({ length: 19 }, (_, i): V3 => { const t = (i / 18) * Math.PI * 2; return [C[0] + Math.cos(t) * 0.085, C[1] + 0.02 + Math.sin(t) * 0.08, C[2] + 0.07]; }), () => 0.018, 5, { c: () => lin('#1d1a1c') });
    for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const ph = s * (0.95 + i * 0.07), y = lineAt(line, ph) + 0.005, v = S.vAt(ph, y), q = S.at(ph, v, 0.004), pts: V3[] = []; for (let j = 0; j <= 4; j++) { const t = j / 4; pts.push([q[0] + s * 0.001, q[1] - 0.05 * t * (0.6 + R() * 0.2), q[2] + 0.01 * t * t]); } k.strand(pts, 0.005, 0.001, () => [s * 0.8, 0, 0.6], a, a); } } };
}

/** Long vivid red hair with a full fringe. Lengths swing on two bone chains in front and one behind. */
function redHair(H: Head): Style {
  const dark = lin('#7d0c16'), mid = lin('#d81f2d'), hi = lin('#ff5a4a'), line = L(0, 0.86, 30, 0.85, 50, 0.76, 62, 0.62, 75, 0.45, 95, 0.4, 120, 0.3, 180, 0.16);
  const B = { front: (s: number, k: number) => 26 + (s > 0 ? 0 : 2) + k, back: (k: number) => 30 + k };
  // hang curve of a lock that leaves the scalp at angle phi: x, z targets by height
  const body = (phi: number, y: number, off: number): V3 => {                          // outer envelope of the hair mass below the crown
    const s = Math.sign(phi) || 1, a = Math.abs(phi), t = clamp((0.62 - y) / 1.55), fr = 1 - smooth(1.25, 1.95, a);    // fr: belongs to the front curtain
    const rx = 0.382 + 0.038 * t, x = lerp(Math.sin(a) * rx, lerp(0.376, 0.27, smooth(0, 1, t)) + (a - 1.0) * 0.2 - 0.034 * (1 - smooth(1.0, 1.4, a)) * gauss(y - 0.4, 0.34), fr), z = lerp(Math.cos(a) * 0.5 - 0.04 - 0.02 * t, lerp(0.105, 0.4, smooth(0.3, 0.8, t)) - (a - 0.95) * 0.38, fr);   // the front edge hugs the cheek just before the ear, so the face stays open from the side
    const l = Math.hypot(x, z) || 1; return [s * (x + (x / l) * off), y, z + (z / l) * off];
  };
  const setSkin = (k: HairKit, phi: number, y: number) => { const a = Math.abs(phi), s = phi >= 0 ? 1 : -1; const f = a < 1.62; const b0 = f ? B.front(s, 0) : B.back(0), b1 = f ? B.front(s, 1) : B.back(1); if (y > 0.22) k.b.skin = [5, 1, 0, 0]; else if (y > -0.02) { const w = smooth(0.22, -0.02, y); k.b.skin = [b0, w, 5, 1 - w]; } else if (y > -0.32) k.b.skin = [b0, 1, b0, 0]; else { const w = smooth(-0.32, -0.55, y); k.b.skin = [b1, w, b0, 1 - w]; } };
  return { tex: 'strand', roughness: 0.42, cover: L(0, 0.93, 30, 0.92, 50, 0.85, 60, 0.7, 75, 0.6, 95, 0.6, 180, 0.6),
    paint: P => paintScalp(P, H, L(0, 0.8, 40, 0.76, 55, 0.66, 75, 0.45, 95, 0.45, 120, 0.4, 180, 0.15), '#4a0c10', { fade: 0.05, a: 0.9, dots: 300 }),
    build: k => { const S = k.S, R = k.R, cap = (_phi: number, y: number) => 0.026 + 0.018 * smooth(0.55, 0.85, y) + 0.02 * smooth(0.86, 1, y) + 0.034 * smooth(0.96, 1, y);
      const tone = (r: number, t: number): RGB => mixRGB(mixRGB(dark, mid, 0.45 + 0.55 * smooth(0, 0.25, t)), hi, clamp(r * r * 0.55 + 0.1 * t));
      // crown shell from the parting down to ear level, then a skirt down the back and sides
      const C = k.n(40), rows = k.n(16), start = 0.98, bottom = (phi: number) => { const a = Math.abs(phi); return lerp(-0.86, -0.62, smooth(1.3, 3.1, a)) + 0.05 * Math.sin(phi * 13) + 0.035 * Math.sin(phi * 29 + 1); };
      const P = (phi: number, t: number): V3 => { const yb = bottom(phi), y = t < 0.46 ? 0.58 + 0.42 * Math.cos(t / 0.92 * Math.PI) : lerp(0.58, yb, (t - 0.46) / 0.54), v = S.vAt(phi, Math.max(y, 0.3)), q = S.at(phi, t === 0 ? 0.9995 : v, cap(phi, y)); const e = body(phi, y, 0), w = smooth(0.86, 0.34, y); if (w <= 0) return q; return [lerp(q[0], e[0], w), y, lerp(q[2], e[2], w)]; };
      { const s0 = k.b.count, i0 = k.b.idx.length; for (let r = 0; r <= rows; r++) for (let j = 0; j <= C; j++) { const phi = lerp(start, Math.PI * 2 - start, j / C), ph = phi > Math.PI ? phi - Math.PI * 2 : phi, t = r / rows, q = P(ph, t), n = noise3(ph * 7, q[1] * 0.8, 3); setSkin(k, ph, q[1]); const rad = Math.hypot(q[0], q[2]) || 1, d = 0.006 * n * smooth(0.02, 0.2, t); k.b.v([q[0] + q[0] / rad * d, q[1], q[2] + q[2] / rad * d], [0, 0, 0], (j / C) * 3, DENSE(1 - t), scaleRGB(tone(0.3 + 0.35 * n, t), 0.8)); }
        for (let r = 0; r < rows; r++) for (let j = 0; j < C; j++) { const a = s0 + r * (C + 1) + j; k.b.quad(a, a + C + 1, a + C + 2, a + 1); } k.b.normals(s0, i0); k.b.skin = [5, 1, 0, 0]; }
      // top of the head in front of the skirt
      k.shell(L(0, 0.93, 30, 0.915, 50, 0.84, 60, 0.7, 75, 0.62, 95, 0.62, 120, 0.62, 180, 0.62), cap, (p, y, t) => scaleRGB(tone(0.35 + 0.3 * noise3(p * 6, y * 2, 5), 0.2 + 0.4 * (1 - t)), 0.95), { cols: 36, rows: 8, uv: [3, 0.5], edge: 0.02, bump: 0.006, freq: 8 });
      // long layered locks over the skirt, with soft cut-out edges and tips
      const N = k.n(34); for (let i = 0; i < N; i++) { const sg = i % 2 ? 1 : -1, u = (Math.floor(i / 2) + R() * 0.8) / (N / 2), a = lerp(0.94, Math.PI, Math.pow(u, 1.25)), phi = sg * a, n = k.q < 0.8 ? 8 : 15, yb = bottom(phi) - 0.03 - R() * 0.1, off = 0.016 + 0.022 * ((i * 0.618) % 1), wob = R() * 6, tr = 0.35 + 0.6 * R(), pts: V3[] = [];
        for (let j = 0; j <= n; j++) { const t = j / n, y = t < 0.5 ? 0.58 + 0.405 * Math.cos(t * Math.PI) : lerp(0.58, yb, (t - 0.5) / 0.5), v = S.vAt(phi, Math.max(0.3, y)), q = S.at(phi, v, cap(phi, y) + off), e = body(phi, y, off + 0.008), k2 = smooth(0.86, 0.34, y), wx = 0.006 * Math.sin(y * 4 + wob) * smooth(0.4, -0.4, y); pts.push([lerp(q[0], e[0], k2) + wx, y, lerp(q[2], e[2], k2) + wx * 0.5]); }
        k.lock(pts, 0.17 + 0.05 * R(), j => norm([pts[j][0], pts[j][1] > 0.62 ? (pts[j][1] - 0.5) * 1.2 : 0.05, pts[j][2] + 0.03]), t => tone(tr, t), { skin: p => setSkin(k, phi, p[1]) }); k.b.skin = [5, 1, 0, 0]; }
      // face-framing layers: from the crown past the temple and cheekbone, over the ears, into the front lengths
      const FL = k.n(5); for (const sg of [1, -1]) for (let i = 0; i < FL; i++) { const u = (i + 0.5) / FL, a = lerp(0.74, 0.97, u), phi = sg * a, n = k.q < 0.8 ? 8 : 14, yb = lerp(-0.38, -0.8, u) - 0.06 * R(), off = 0.03 - 0.014 * u, tr = 0.4 + 0.55 * R(), pts: V3[] = [];
        for (let j = 0; j <= n; j++) { const t = j / n, y = t < 0.5 ? 0.6 + 0.385 * Math.cos(t * Math.PI) : lerp(0.6, yb, (t - 0.5) / 0.5), v = S.vAt(phi, Math.max(0.3, y)), q = S.at(phi, v, cap(phi, y) + off), e = body(sg * lerp(0.94, 1.12, u), y, off), k2 = smooth(0.84, 0.5, y); pts.push([lerp(q[0], e[0], k2), y, lerp(q[2], e[2], k2)]); }
        k.lock(pts, 0.125 + 0.03 * R(), j => norm([pts[j][0], pts[j][1] > 0.62 ? (pts[j][1] - 0.5) * 1.2 : 0.05, pts[j][2] + 0.1]), t => tone(tr, t), { skin: p => setSkin(k, phi, p[1]) }); k.b.skin = [5, 1, 0, 0]; }
      // soft full fringe: highest in the middle, longer towards the temples so it melts into the layers
      const FR = k.n(30); for (let i = 0; i < FR; i++) { const u = ((i * 7) % FR + 0.5) / FR * 2 - 1, au = Math.abs(u), phi0 = u * 0.5, phi1 = u * 0.98 + (R() - 0.5) * 0.06, y1 = k.H.f.browY + 0.03 + 0.022 * R() - 0.035 * au * au - 0.12 * smooth(0.66, 0.9, au) - 0.2 * smooth(0.84, 1, au), pts: V3[] = [], tr = 0.3 + 0.65 * R(), lift = 0.004 + 0.018 * (i / FR); for (let j = 0; j <= 7; j++) { const t = j / 7, ph = lerp(phi0, phi1, Math.pow(t, 0.8)), y = lerp(0.992, y1, Math.pow(t, 1.25)), v = S.vAt(ph, y); pts.push(S.at(ph, v, lerp(cap(ph, 0.95), 0.012, smooth(0.35, 1, t)) + 0.026 * Math.sin(t * 3) + lift * smooth(0, 0.3, t))); }
        k.lock(pts, i % 3 === 2 ? 0.1 : 0.14, j => norm([pts[j][0] * 1.1, Math.max(0.05, (pts[j][1] - 0.62)) * 1.4, pts[j][2]]), t => tone(tr, 0.15 + 0.7 * t), { cell: i % 3 === 2 ? CELLS.wisp[i & 1] : undefined }); }
    },
    swings: [
      ...[1, -1].flatMap((s): Swing[] => [{ name: 'hairF' + (s > 0 ? 'L' : 'R') + '0', at: [s * 0.35, 0.14, 0.02], tip: [s * -0.05, -0.46, 0.16], parent: 'head', stiffness: 75, damping: 8, gravity: 1.2, limit: 0.7 }, { name: 'hairF' + (s > 0 ? 'L' : 'R') + '1', at: [s * 0.3, -0.32, 0.18], tip: [s * -0.03, -0.45, 0.12], parent: s > 0 ? 0 : 2, stiffness: 55, damping: 6.5, gravity: 1.2, limit: 0.8 }]),
      { name: 'hairB0', at: [0, 0.14, -0.46], tip: [0, -0.46, -0.03], parent: 'head', stiffness: 75, damping: 8, gravity: 1.2, limit: 0.7 }, { name: 'hairB1', at: [0, -0.32, -0.49], tip: [0, -0.4, 0], parent: 4, stiffness: 55, damping: 6.5, gravity: 1.2, limit: 0.8 }] };
}
void THREE;
