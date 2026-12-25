// Shared tailoring: context, atlas layout, and trims (rims, bands, patches, cords, buttons) that ride on a garment's surface.
import type { Quality } from '../../core/api';
import { Builder, type Sheet, type VD, type Weigh } from './mesh';
import type { Phys } from './physique';
import { NB, type Bind, type HemRing, weights } from './skeleton';
import { add, cross, norm, sub, TAU, type RGB, type V3 } from './util';

/** Fabric layers of the shared normal array, see fabric.ts. */
export const FAB = { jersey: 0, mesh: 1, twill: 2, terry: 3, rib: 4, leather: 5, satin: 6, metal: 7, rubber: 8 } as const;
/** Atlas rectangles (x, y, w, h), y down. Every outfit uses the same layout. */
export const RECT = { front: [0, 0, 0.5, 0.54], back: [0.5, 0, 0.5, 0.54], leg: [0, 0.54, 0.5, 0.46], sleeve: [0.5, 0.54, 0.28, 0.4], shoe: [0.78, 0.54, 0.22, 0.24], extra: [0.78, 0.78, 0.22, 0.16] } as const;
export type RectId = keyof typeof RECT;
/** Two flat texels at the bottom of the atlas: plain white, and white tinted by the team colour. */
export const PLAIN: [number, number] = [0.6, 0.97], TEAM: [number, number] = [0.9, 0.97];
/** Real size of what was mapped to a rectangle, so painters can work in metres. x is centred, y runs down from `top`. */
export interface Region { w: number; h: number; top: number; info: Record<string, number> }

export interface Ctx {
  b: Builder; sk: Builder; ph: Phys; bind: Bind; w: ReturnType<typeof weights>; q: number; quality: Quality;
  regions: Partial<Record<RectId, Region>>; hem: HemRing; seed: number; /** V of the shirt hem: bottoms stay tight above it. */ cover: number; /** Leg position where the lining of the shorts ends on the skin. */ shut?: number;
}
export const newBuilder = () => new Builder(NB);
export const vd = (c: RGB, layer: number, wr = 0, at: [number, number] = PLAIN, s = 0, t = 0): VD => ({ u: at[0], v: at[1], s, t, layer, wr, c });
export const dark = (d: VD, k: number, keepUv = true): VD => ({ ...d, c: [d.c[0] * k, d.c[1] * k, d.c[2] * k] });

export interface EdgeV { p: number; q: number; d: VD }
export type Prof = [along: number, out: number, shade: number];
/** Extrudes a cross-section from an open edge. `along` runs past the edge, `out` along the surface normal.
 *  `up` tells whether the edge is the upper end of the grid (neck) or the lower one (hem, cuff). */
export function profile(b: Builder, segs: EdgeV[][], prof: Prof[], o: { up: boolean; stick?: boolean; start?: boolean; d?: (d: VD, k: number, i: number) => VD; close?: (i: number, p: V3, e: V3, n: V3) => V3; closeShade?: number; /** Weights of the closing ring, when it rests on something else than the cloth. */ closeOn?: Weigh }): number[][][] {
  if (b.lod && prof.length > 5) { const cut = prof.length > 6 ? 5 : prof[4][0] > 0 ? 2 : 4; prof = prof.filter((_, i) => i !== 1 && i !== cut); } // the outer lip keeps its thickness
  const made = new Map<number, { e: V3; n: V3; pts: number[] }>(); const nSeg = segs.length, flat = segs.flat(); const ring = [...new Set(flat.map(x => x.p))];
  const closed = nSeg > 1 || segs[0][0].p === segs[0][segs[0].length - 1].p; const qOf = new Map(flat.map(x => [x.p, x.q]));
  ring.forEach((p, i) => {
    const m = ring.length, a = b.P(ring[closed ? (i + m - 1) % m : Math.max(0, i - 1)]), c = b.P(ring[closed ? (i + 1) % m : Math.min(m - 1, i + 1)]), P = b.P(p);
    const dir = sub(c, a); let e = norm(sub(P, b.P(qOf.get(p)!))); const n = norm(o.up ? cross(dir, e) : cross(e, dir)); e = norm(o.up ? cross(n, dir) : cross(dir, n));
    const pts = prof.map(([al, ou]) => { const w: V3 = [P[0] + e[0] * al + n[0] * ou, P[1] + e[1] * al + n[1] * ou, P[2] + e[2] * al + n[2] * ou]; return o.stick ? b.ptOn(w, [p], [1]) : b.pt(w); });
    if (o.close) { const w = o.close(i, P, e, n), was = b.weigh; b.weigh = o.closeOn ?? was; pts.push(b.pt(w)); b.weigh = was; }
    made.set(p, { e, n, pts });
  });
  const levels = prof.length + (o.close ? 1 : 0); const out: number[][][] = [];
  segs.forEach(seg => {
    const rows: number[][] = []; if (!o.start) rows.push(seg.map(x => b.vt(x.p, x.d)));
    for (let k = 0; k < levels; k++) rows.push(seg.map((x, i) => { const sh = k < prof.length ? prof[k][2] : (o.closeShade ?? 0.12); let d = o.d ? o.d(x.d, k, i) : x.d;
      const al = k < prof.length ? prof[k][0] : prof[prof.length - 1][0] * 2; d = { ...d, t: d.t + (o.up ? al : -al), c: [d.c[0] * sh, d.c[1] * sh, d.c[2] * sh] }; return b.vt(made.get(x.p)!.pts[k], d); }));
    for (let k = 0; k + 1 < rows.length; k++) o.up ? b.strip(rows[k], rows[k + 1]) : b.strip(rows[k + 1], rows[k]);
    out.push(rows);
  });
  return out;
}
/** Hem with real thickness: rolled lip, dark lining going back up inside. */
export const rimProf = (th: number, depth: number): Prof[] => [[th * 0.55, -th * 0.35, 0.92], [th * 0.25, -th * 1.1, 0.5], [-depth * 0.45, -th * 1.25, 0.26]];
/** Ribbed band sewn onto an edge. */
export const bandProf = (inn: number, out: number, th: number): Prof[] => [[-inn, -0.001, 0.6], [-inn, th, 0.95], [(out - inn) * 0.5, th * 1.25, 1], [out - th * 0.2, th * 0.7, 0.95], [out - th * 0.3, -th * 0.7, 0.5], [-inn * 0.6, -th * 0.9, 0.2]];

/** Raised patch (pocket, placket, logo) following a sheet. `map` turns patch coords 0..1 into sheet coords. */
export function patch(b: Builder, sh: Sheet, map: (u: number, v: number) => [number, number], nu: number, nv: number, th: number, d: (u: number, v: number, edge: boolean) => VD, puff = 0): number[][] {
  const rows: number[][] = [];
  for (let j = -1; j <= nv + 1; j++) { const r: number[] = [];
    for (let i = -1; i <= nu + 1; i++) { const edge = i < 0 || j < 0 || i > nu || j > nv; const u = Math.min(1, Math.max(0, i / nu)), v = Math.min(1, Math.max(0, j / nv)); const [a, c] = map(u, v); const s = sh.at(a, c);
      const h = edge ? -0.0015 : th + puff * Math.sin(Math.PI * u) * Math.sin(Math.PI * v); r.push(b.vt(b.ptOn(add(s.p, s.n, h), s.src, s.k), d(u, v, edge))); }
    rows.push(r); }
  const flip = (() => { const [a, c] = map(0.4, 0.5), [e, f] = map(0.6, 0.5), [g, h] = map(0.5, 0.6), [m, n] = map(0.5, 0.4); return (e - a) * (h - n) - (f - c) * (g - m) < 0; })();
  for (let j = 0; j + 1 < rows.length; j++) flip ? b.strip(rows[j + 1], rows[j]) : b.strip(rows[j], rows[j + 1]);
  return rows;
}
export interface Node { p: V3; n: V3; src: number[]; k: number[] }
/** Round or flat cord through surface nodes: drawstrings, chains, laces, piping. */
export function cord(b: Builder, nodes: Node[], r: number | ((t: number) => number), sides: number, d: (t: number, a: number) => VD, o: { closed?: boolean; flat?: number; lift?: number } = {}) {
  const m = nodes.length, rings: number[][] = []; const lift = o.lift ?? 0.7;
  for (let i = 0; i < m; i++) { const a = nodes[o.closed ? (i + m - 1) % m : Math.max(0, i - 1)], c = nodes[o.closed ? (i + 1) % m : Math.min(m - 1, i + 1)], N = nodes[i]; const t = norm(sub(c.p, a.p)), sd = norm(cross(t, N.n)), up = norm(cross(sd, t));
    const rr = typeof r === 'number' ? r : r(i / (m - 1)), fl = o.flat ?? 1; const pts: number[] = [];
    for (let k = 0; k < sides; k++) { const an = (k / sides) * TAU + 0.4; const p = add(add(add(N.p, N.n, rr * fl * lift), sd, Math.cos(an) * rr), up, Math.sin(an) * rr * fl); pts.push(b.ptOn(p, N.src, N.k)); }
    const row: number[] = []; for (let k = 0; k <= sides; k++) row.push(b.vt(pts[k % sides], d(i / (m - 1), k / sides))); rings.push(row); }
  const nn = o.closed ? m : m - 1; for (let i = 0; i < nn; i++) b.strip(rings[(i + 1) % m], rings[i]);
  if (!o.closed) for (const e of [0, m - 1]) { const c = b.vt(b.ptOn(nodes[e].p, nodes[e].src, nodes[e].k), d(e ? 1 : 0, 0)); b.fan(rings[e], c, e !== 0); }
}
/** Small dome: buttons, eyelets, studs. */
export function dome(b: Builder, s: Node, r: number, h: number, sides: number, d: VD) {
  const t = norm(cross(Math.abs(s.n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], s.n)), u = cross(s.n, t); const lo: number[] = [], hi: number[] = [];
  for (let k = 0; k < sides; k++) { const a = (k / sides) * TAU, x = Math.cos(a), y = Math.sin(a); const at = (rr: number, hh: number) => b.ptOn([s.p[0] + (t[0] * x + u[0] * y) * rr + s.n[0] * hh, s.p[1] + (t[1] * x + u[1] * y) * rr + s.n[1] * hh, s.p[2] + (t[2] * x + u[2] * y) * rr + s.n[2] * hh], s.src, s.k);
    lo.push(at(r, -0.001)); hi.push(at(r * 0.86, h)); }
  const L = [...lo, lo[0]].map(p => b.vt(p, dark(d, 0.6))), U = [...hi, hi[0]].map(p => b.vt(p, d)); b.strip(L, U); b.fan(U, b.vt(b.ptOn(add(s.p, s.n, h * 1.15), s.src, s.k), d));
}
