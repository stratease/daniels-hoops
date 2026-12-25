// The wardrobe: garments assembled from the tailoring primitives. Outfit recipes only talk to this file.
import * as THREE from 'three';
import type { CharId, OutfitId } from '../../data/roster';
import { SKIRT_FEEL, TOP_FEEL, type ClothFeel } from '../springs';
import { bandProf, cord, dark, dome, FAB, patch, PLAIN, profile, RECT, TEAM, vd, type Ctx, type Node, type Prof, type RectId } from './cloth';
import { buildHand, buildShoe, buildSkinLeg, buildSock, type ShoeSpec } from './limbs';
import { buildPants, buildSkirt, type Pants, type PantSpec, type SkirtSpec } from './bottoms';
import type { Sheet, VD } from './mesh';
import { surf } from './physique';
import { SWAP } from './skeleton';
import { armPoint, buildSkinUpper, buildTop, hemBand, hemRim, looseRing, mirrorArm, neckBand, sleeveRim, TANK_HOLE, TEE_HOLE, type Top, type TopSpec } from './torso';
import { add, clamp, cross, gauss, lerp, noise, norm, rgb, sstep, TAU, type RGB, type V3 } from './util';

export type C2 = CanvasRenderingContext2D;
/** Paints one atlas panel in metres. x centred; tops: y 0 = shoulder height, down positive; w,h panel size, y0 top edge. */
export type Paint = (c: C2, p: { w: number; h: number; y0: number; y1: number; H: number }) => void;
export interface Kit extends Ctx { id: CharId; outfit: OutfitId; paints: [RectId, Paint][]; feel: ClothFeel; jiggle: number; tattoo: Paint | null; bust: number; /** Bare leg from, to, shade: made with the shoes, which know where the sock starts. */ legSkin: [number, number, number] | null; /** Trousers reach the shoe, so its tongue stays low. */ longLeg?: boolean; /** Left arm under a compression sleeve, from and to: no skin is made there. */ armCover?: [number, number] }

export function setHem(k: Kit, o: { pivotV: number; hemV?: number; len?: number; ease: number; clear?: number; /** Long enough to cover the thighs, like the robe: behaves like a skirt. */ skirt?: boolean }) {
  const { ph } = k, r = looseRing(k, { ease: o.ease, hemEase: o.ease, hang: 0.99, hemV: o.hemV ?? -0.2 })(o.pivotV, []); const y = ph.hipY + o.pivotV * ph.T; const len = o.len ? o.len * ph.H : y - (ph.hipY + (o.hemV ?? -0.2) * ph.T);
  if (o.hemV !== undefined) k.cover = o.hemV; k.feel = o.len || o.skirt ? SKIRT_FEEL : TOP_FEEL;
  k.hem = { y, rx: r[3], rz: (r[4] + r[5]) / 2, z: r[6] + (r[4] - r[5]) / 2, len, clear: ph.leg(0.2, 0) + (o.clear ?? 0.008) * ph.H };
}

export interface TeeOpt extends Partial<Omit<TopSpec, 'hole' | 'sleeve'>> { sleeveEnd?: number | null; sleeveEase?: [number, number]; droop?: number; sleeveFold?: number; band?: RGB | null; bandW?: number; bandTh?: number; bandAt?: [number, number]; tank?: boolean; hole?: Partial<TopSpec['hole']>; rim?: number; cuff?: 'rib' | 'roll' | null; cuffCol?: RGB; cuffAt?: [number, number]; cuffW?: number; ribHem?: RGB; noHemRim?: boolean; armBand?: RGB; armAt?: [number, number] }
export function top(k: Kit, o: TeeOpt): Top {
  const { ph } = k, H = ph.H; const hole = { ...(o.tank ? TANK_HOLE(k.q) : TEE_HOLE(k.q)), ...o.hole }; const end = o.sleeveEnd === undefined ? 0.8 : o.sleeveEnd; const th = (o.rim ?? 0.0034) * H + 0.0006;
  const t = buildTop(k, { ease: 0.0075, hemEase: 0.0065, hang: 0.978, hemV: -0.2, hemDip: 0.02, neck: { side: 1.235, front: 0.13, back: 0.01 }, fold: 1, layer: FAB.jersey, wr: 0.7, ...o, hole,
    sleeve: end === null || o.tank ? undefined : { end, ease0: o.sleeveEase?.[0] ?? 0.006, ease1: o.sleeveEase?.[1] ?? 0.0095, droop: o.droop ?? 0.005, fold: o.sleeveFold ?? 1, rows: Math.max(4, Math.round((end > 1.2 ? 10 : 5) * (k.q > 0.8 ? 1 : k.q > 0.55 ? 0.8 : 0.6))) } });
  if (t.sleeveEdge) { const e = end as number, m = (d: VD): VD => ({ ...d, layer: FAB.rib, u: (o.cuffAt ?? PLAIN)[0], v: (o.cuffAt ?? PLAIN)[1], c: o.cuffCol ?? d.c });
    if (o.cuff === 'rib') { k.b.weigh = k.w.upper; const w = (o.cuffW ?? 0.022) * H; profile(k.b, [t.sleeveEdge], bandProf(0.003 * H, w, th * 1.1), { up: true, start: true, d: m, close: i => { const n = t.sleeveEdge!.length - 1, phi = ((n / 2 + i) / n) * TAU, s = Math.min(1.98, e - 0.02); return armPoint(k, s, phi, ph.arm(s, phi) - 0.002); } }); }
    else if (o.cuff === 'roll') { k.b.weigh = k.w.upper; const w = 0.02 * H; const pr: Prof[] = [[-w, 0.0003, 0.7], [-w * 0.98, th * 1.7, 0.95], [-w * 0.4, th * 2.3, 1], [th * 0.5, th * 1.3, 1], [th * 0.6, -th * 0.4, 0.8], [0, -th * 1.2, 0.45], [-0.03 * H, -th * 1.2, 0.2]]; profile(k.b, [t.sleeveEdge], pr, { up: true, start: true, d: o.cuffCol ? m : undefined, closeShade: 0.12, close: i => { const n = t.sleeveEdge!.length - 1, phi = ((n / 2 + i) / n) * TAU, s = e - 0.3; return armPoint(k, s, phi, ph.arm(s, phi) - 0.002); } }); }
    else sleeveRim(k, t, e, th);
    mirrorArm(k, t); jitterRight(k, t);
  } else { k.b.weigh = t.on; for (const r of [false, true]) { const segs = t.p.hole(r); const c = o.armBand; const f = c ? (d: VD): VD => ({ ...d, c, layer: FAB.rib, u: (o.armAt ?? PLAIN)[0], v: (o.armAt ?? PLAIN)[1] }) : undefined; const w = 0.0085 * H;
      const pr: Prof[] = c ? [[-w, -0.0005, 0.6], [-w, th, 0.95], [th * 0.4, th * 1.05, 1], [th * 0.7, -th * 0.5, 0.75], [-w * 0.8, -th, 0.4], [-0.02 * H, -th * 1.2, 0.25]] : [[th * 0.5, -th * 0.4, 0.92], [th * 0.1, -th * 1.05, 0.55], [-0.013 * H, -th * 1.15, 0.3]];
      // the lining ends on the ribs a little way in, so nobody can look into the top through the armhole
      const g = t.p.grid, h = hole, vm = (h.V0 + h.V1) / 2, at = new Map<number, [number, number]>(); for (let q = 0; q < g.pid.length; q++) if (g.pid[q] >= 0) at.set(g.pid[q], [g.th[q], g.V[q]]); const ring = [...new Set(segs.flat().map(x => x.p))], mid = r ? Math.PI * 1.5 : Math.PI / 2;
      profile(k.b, segs, pr, { up: !r, start: !!c, d: f, closeShade: 0.2, close: i => { const [a, V] = at.get(ring[i])!, s = surf(ph.ring, vm + (V - vm) * 1.14, mid + (a - mid) * 1.14); return add(s.p, s.n, -0.006 * H); } }); } }
  if (o.ribHem) { k.b.weigh = k.w.hang(k.hem, k.w.upper); hemBand(k, t, o.hemV ?? -0.2, bandProf(0.004 * H, 0.03 * H, th * 1.1), { start: true, d: d => ({ ...d, layer: FAB.rib, c: o.ribHem!, u: PLAIN[0], v: PLAIN[1] }) }); }
  else if (!o.noHemRim) hemRim(k, t, o.hemV ?? -0.2, th);
  if (o.band !== null) { const c = o.band; neckBand(k, t, (o.bandW ?? 0.0125) * H, (o.bandTh ?? 0.0036) * H, d => (c ? { ...d, layer: FAB.rib, c, u: (o.bandAt ?? PLAIN)[0], v: (o.bandAt ?? PLAIN)[1] } : { ...d, layer: FAB.rib })); }
  return t;
}
/** Breaks the mirror symmetry of sleeve folds. */
function jitterRight(k: Kit, t: Top) { const { b } = k, m = (t as any).armMark as { p: number }, n = b.np, H = k.ph.H, half = m.p + (n - m.p) / 2, J = k.bind.J.armR, E = k.bind.J.handR; const ax = norm([E[0] - J[0], E[1] - J[1], E[2] - J[2]]);
  for (let i = half; i < n; i++) { const p = b.P(i), r: V3 = [p[0] - J[0], p[1] - J[1], p[2] - J[2]], s = r[0] * ax[0] + r[1] * ax[1] + r[2] * ax[2]; const rr: V3 = [r[0] - ax[0] * s, r[1] - ax[1] * s, r[2] - ax[2] * s], l = Math.hypot(...rr) || 1; const d = Math.max(0, noise(p[0] / H * 24 + 3, p[1] / H * 24, p[2] / H * 24)) * 0.004 * H * sstep(0.05 * H, 0.1 * H, s); b.setP(i, [p[0] + (rr[0] / l) * d, p[1] + (rr[1] / l) * d, p[2] + (rr[2] / l) * d]); } }

/** Fitted layer worn under a jersey. */
export function undershirt(k: Kit, col: RGB, sleeveEnd: number | null, hole?: Partial<TopSpec['hole']>) {
  const q = k.q; k.q = Math.min(q, 0.7); const t = top(k, { under: true, ease: 0.0035, hemEase: 0.003, yoke: 0.0028, hang: 0.9, hemV: 0.5, hemDip: 0, fold: 0.12, wr: 0.15, col, rects: false, neck: { side: 1.27, front: 0.1 }, band: col, bandW: 0.008, bandTh: 0.0022, sleeveEnd, sleeveEase: [0.0035, 0.0035], droop: 0, sleeveFold: 0.15, noHemRim: true, rim: 0.0016, tank: sleeveEnd === null, hole: { hc: 2, nh: 4, ...hole } }); k.q = q; return t;
}

export function skinTone(id: CharId) { const dk = !['daddy', 'nathan', 'robert'].includes(id), mid = id === 'nathan'; return { palm: (dk ? [1.95, 1.75, 1.7] : mid ? [1.22, 1.06, 1.02] : [1.04, 0.93, 0.9]) as RGB, nail: (dk ? [1.75, 1.5, 1.5] : mid ? [1.3, 1.15, 1.15] : [1.08, 0.96, 0.95]) as RGB, knuckle: dk ? 0.3 : 0.12 }; }
/** Visible skin. `neck` is the neckline curve of the lowest garment, `arm` where the sleeve ends (null = bare shoulders). */
export function skin(k: Kit, o: { neck: ((th: number) => number) | null; arm: number | null; leg?: [number, number] | null; tightLeg?: boolean; hole?: { V0: number; V1: number; hw: number; taper: number } }) {
  const { sk } = k; const r = buildSkinUpper(k, { bibV: o.neck, shoulders: o.arm === null, armFrom: o.arm === null ? 0 : Math.max(0.05, Math.min(0.3, o.arm - 0.06), o.arm - 0.3), shadeAt: o.arm ?? 0, tattoo: !!k.tattoo, open: o.arm === null ? o.hole : undefined });
  buildHand(k, r.wrist, skinTone(k.id)); const keep = new Map<number, number>(); if (r.g && o.arm === null) r.g.holeL.forEach((p, i) => keep.set(p, r.g!.holeR[i])); const mid = sk.idx.length; mirrorSkinArm(k, r.mark, keep); if (k.armCover) coverArm(k, r.mark.i, mid);
  // skin starts where the lining of the shorts shuts onto the leg: any higher and a bent thigh shows through the cloth
  k.legSkin = o.leg ? [Math.max(0.12, o.leg[0] - (o.tightLeg ? 0.07 : 0.2), o.tightLeg ? 0 : (k.shut ?? 0) - 0.02), o.leg[1], o.leg[0]] : null;
}
/** Drops the left arm's skin where the compression sleeve covers it: the bent elbow used to push through. */
function coverArm(k: Kit, i0: number, i1: number) { const { sk, ph, bind } = k, [a, z] = k.armCover!, A = bind.M.armL.elements, F = bind.M.foreL.elements; const along = (M: number[], p: V3) => (p[0] - M[12]) * M[0] + (p[1] - M[13]) * M[1] + (p[2] - M[14]) * M[2];
  const hid = (v: number) => { const p = sk.P(sk.vp[v]), u = along(A, p) / ph.uaLen, s = u < 0.95 ? u : 1 + along(F, p) / ph.faLen; return s > a && s < z; };
  const keep: number[] = []; for (let i = 0; i < sk.idx.length; i += 3) { const [p, q, r] = [sk.idx[i], sk.idx[i + 1], sk.idx[i + 2]]; if (i < i0 || i >= i1 || !(hid(p) && hid(q) && hid(r))) keep.push(p, q, r); } sk.idx = keep; }
function mirrorSkinArm(k: Kit, m: { p: number; v: number; i: number }, keep: Map<number, number>) { const { sk } = k, v0 = sk.nv; sk.mirror(m, SWAP, keep); if (k.tattoo) for (let i = v0; i < sk.nv; i++) if (sk.uv[i * 2] < 0.6) sk.uv[i * 2] += 0.5; }

export function shorts(k: Kit, o: Partial<PantSpec> = {}): Pants { return buildPants(k, { waistV: 0.34, crotchV: -0.24, end: 0.95, ease: 0.007, legEase: 0.013, endEase: 0.021, fold: 1, layer: FAB.twill, wr: 0.7, cuff: 'hem', ...o }); }
export function joggers(k: Kit, o: Partial<PantSpec> = {}): Pants { k.longLeg = (o.end ?? 1.84) > 1.75; return buildPants(k, { waistV: 0.34, crotchV: -0.2, end: 1.84, ease: 0.006, legEase: 0.009, endEase: 0.006, fold: 1, layer: FAB.jersey, wr: 0.8, cuff: 'elastic', stack: 0.5, ...o }); }
/** `from`: thigh position above which shorts hide them completely. */
export function leggings(k: Kit, col: RGB, end = 1.9, layer: number = FAB.jersey, from = -1): Pants { return buildPants(k, { from, waistV: 0.32, crotchV: -0.14, end, ease: 0.0035, legEase: 0.003, endEase: 0.0022, fold: 0.12, layer, wr: 0.12, rect: false, col, skinTight: true, seed: 3 }); }
export const skirt = (k: Kit, o: SkirtSpec) => buildSkirt(k, o);

export function shoes(k: Kit, s: ShoeSpec, paint: Paint, sock?: { top: number; col: RGB; stripe?: RGB; slouch?: number }) { const m = k.b.mark(); if (k.legSkin) { const [a, z, sh] = k.legSkin, end = sock ? Math.min(z, sock.top + 0.06) : z; if (end > a + 0.02) { const n = k.sk.mark(); buildSkinLeg(k, a, end, sh); k.sk.mirror(n, SWAP); } } if (sock) buildSock(k, sock.top, sock.col, sock); buildShoe(k, { ...s, tongue: k.longLeg ? 0.3 : 1 }); k.b.mirror(m, SWAP); k.paints.push(['shoe', paint]); }

/** Terry wristband in the team colour, on both wrists by default. */
export function wristbands(k: Kit, o: { at?: number; w?: number; both?: boolean; over?: number } = {}) {
  const { b, ph } = k, at = o.at ?? 1.8, w = o.w ?? 0.03, n = k.q > 0.8 ? 12 : 8, H = ph.H, ds = (w * H) / ph.faLen / 2, th = 0.0052 * H; const m = b.mark(); b.weigh = k.w.upper;
  const prof = ([[-1.02, -0.001, 0.5], [-0.9, th * 0.85, 0.9], [0, th * 1.1, 1], [0.9, th * 0.85, 0.9], [1.02, -0.001, 0.5]] as [number, number, number][]).filter((_, i) => i !== 2 || !b.lod);
  const rows = prof.map(([a, r, sh]) => { const s = at + a * ds; const pts = Array.from({ length: n }, (_, i) => { const phi = (i / n) * TAU; return b.pt(armPoint(k, s, phi, ph.arm(s, phi) + r + (o.over ?? 0) * H)); }); return Array.from({ length: n + 1 }, (_, i) => b.vt(pts[i % n], vd([sh, sh, sh], FAB.terry, 0, TEAM, (i / n) * 0.2, a * w * H * 0.5))); });
  for (let j = 0; j + 1 < rows.length; j++) b.strip(rows[j], rows[j + 1]); if (o.both !== false) b.mirror(m, SWAP);
}
/** Compression sleeve on the left arm. */
export function armSleeve(k: Kit, from: number, to: number, col: RGB, at: [number, number] = PLAIN) {
  k.armCover = [from + 0.05, to - 0.06]; const { b, ph } = k, n = k.q > 0.8 ? 16 : 10, N = k.q > 0.8 ? 12 : 8; b.weigh = k.w.upper; const th = 0.0018 * ph.H; const rows = Array.from({ length: N + 3 }, (_, j) => { const e = j === 0 || j === N + 2, t = clamp((j - 1) / N), s = lerp(from, to, t); const pts = Array.from({ length: n }, (_, i) => { const phi = (i / n) * TAU; return b.pt(armPoint(k, s, phi, ph.arm(s, phi) + (e ? -0.0015 : th))); }); const c = shadeEdge(col, j === 1 || j === N + 1 ? 1.35 : 1); return Array.from({ length: n + 1 }, (_, i) => b.vt(pts[i % n], vd(c, FAB.jersey, 0.15, at, (i / n) * 0.25, s * 0.28))); }); for (let j = 0; j + 1 < rows.length; j++) b.strip(rows[j], rows[j + 1]);
}
const shadeEdge = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** Sheet coordinates of the point nearest to (theta, V) or to a front position given in metres. */
export function gridFind(t: Top, th: number, V: number): [number, number] { const g = t.p.grid; let best = 1e9, bi = 0, bj = 0; for (let j = 0; j < g.nr; j++) for (let i = 0; i < g.nu; i++) { if (g.at(i, j) < 0) continue; const k = j * g.nu + i; let d = Math.abs(g.th[k] - th); if (d > Math.PI) d = TAU - d; const e = d * d + (g.V[k] - V) ** 2 * 1.5; if (e < best) { best = e; bi = i; bj = j; } }
  // refine along the grid with a couple of secant steps
  let u = bi, v = bj; const val = (uu: number, vv: number): [number, number] => { const i0 = Math.floor(uu), j0 = Math.min(g.nr - 2, Math.max(0, Math.floor(vv))), f = uu - i0, h = vv - j0; const at = (i: number, j: number): [number, number] => { const q = j * g.nu + (((i % g.nu) + g.nu) % g.nu); let a = g.th[q] - th; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return [a, g.V[q] - V]; }; const a = at(i0, j0), b2 = at(i0 + 1, j0), c = at(i0, j0 + 1), d = at(i0 + 1, j0 + 1); return [0, 1].map(m => (a[m] * (1 - f) + b2[m] * f) * (1 - h) + (c[m] * (1 - f) + d[m] * f) * h) as [number, number]; };
  for (let it = 0; it < 5; it++) { const a = val(u, v), e = 0.25, x = val(u + e, v), y = val(u, v + e); const A = (x[0] - a[0]) / e, B = (y[0] - a[0]) / e, C = (x[1] - a[1]) / e, D = (y[1] - a[1]) / e, det = A * D - B * C; if (Math.abs(det) < 1e-7) break; u -= clamp((a[0] * D - B * a[1]) / det, -1, 1); v -= clamp((A * a[1] - C * a[0]) / det, -1, 1); v = clamp(v, 0, g.nr - 1); }
  return [u, v]; }
export const onTop = (t: Top, th: number, V: number): Node => { const [i, j] = gridFind(t, th, V); return t.p.sheet.at(i, j); };
/** Rectangle on the garment between corner (theta, V) values. */
/** With `print`, the patch is cut from the same cloth: it picks up the print underneath. */
export function topPatch(k: Kit, t: Top, c: [number, number][], nu: number, nv: number, th: number, d: (u: number, v: number, e: boolean) => VD, puff = 0, print = false) { const g = c.map(([a, V]) => gridFind(t, a, V)); const n = t.p.grid.nu; const un = (x: number) => (x - g[0][0] > n / 2 ? x - n : x - g[0][0] < -n / 2 ? x + n : x); for (const q of g) q[0] = un(q[0]); const map = (u: number, v: number): [number, number] => [lerp(lerp(g[0][0], g[1][0], u), lerp(g[3][0], g[2][0], u), v), lerp(lerp(g[0][1], g[1][1], u), lerp(g[3][1], g[2][1], u), v)]; return patch(k.b, t.p.sheet, map, nu, nv, th, print ? (u, v, e) => ({ ...d(u, v, e), ...t.p.tex(...map(u, v)) }) : d, puff); }

/** Turned-down collar: a stand that folds over and falls, with points at the open front. */
export function foldCollar(k: Kit, t: Top, o: { h: number; fall: number; open: number; point: number; d: (u: number, v: number) => VD; stand?: number }) {
  const { b, ph } = k, H = ph.H, g = t.p.grid, N = k.q > 0.8 ? 28 : 18, j = g.nr - 1; b.weigh = k.w.upper; const rows: number[][] = [[], [], [], [], [], []]; const vs: VD[][] = [[], [], [], [], [], []]; const th = 0.0034 * H;
  for (let i = 0; i <= N; i++) { const u = i / N, a = o.open + u * (TAU - 2 * o.open); const f = (a / TAU) * g.nu; const e = t.p.sheet.at(f, j), q = t.p.sheet.at(f, j - 1); const fr = Math.min(u, 1 - u) * 2, tip = Math.pow(1 - fr, 5); const out: V3 = norm([Math.sin(a), 0, Math.cos(a)]);
    const st = (o.stand ?? 0.6) * o.h * H * (1 - tip * 0.55); const base = add(e.p, e.n, 0.001); const crest: V3 = [base[0] - out[0] * 0.006 * H + out[0] * 0.004 * H, base[1] + st, base[2] - out[2] * 0.004 * H]; const fl = o.fall * H * (1 + tip * o.point); const down = norm(add(add([0, -1, 0], out, 0.62 - 0.12 * tip), [Math.sign(Math.sin(a)) * -1, 0, 0], 0));
    const dn: V3 = norm([down[0], down[1], down[2]]); let edge = add(crest, dn, fl); const s2 = surf(t.ring, clamp(ph.yToV(edge[1]), 0.7, 1.25), a); void s2; const rel: V3 = [edge[0] - q.p[0], edge[1] - q.p[1], edge[2] - q.p[2]]; const h = rel[0] * q.n[0] + rel[1] * q.n[1] + rel[2] * q.n[2]; const mn = 0.0055 * H; if (h < mn) edge = add(edge, q.n, mn - h);
    const mid = add([(crest[0] + edge[0]) / 2, (crest[1] + edge[1]) / 2, (crest[2] + edge[2]) / 2], norm(add(out, [0, 0.6, 0])), 0.004 * H);
    const inn: V3 = [out[0], 0, out[2]]; const P: V3[] = [add(base, inn, -th * 0.8), add(crest, inn, -th * 0.9), add(crest, [0, 1, 0], th * 0.9), mid, edge, add(edge, q.n, -th * 1.2)]; const sh = [0.35, 0.7, 1, 1, 0.95, 0.5];
    P.forEach((p, m) => { rows[m].push(b.ptOn(p, e.src, e.k)); const d = o.d(u, m / 5); vs[m].push({ ...d, c: [d.c[0] * sh[m], d.c[1] * sh[m], d.c[2] * sh[m]] }); }); }
  const V = rows.map((r, m) => r.map((p, i) => b.vt(p, vs[m][i]))); for (let m = 0; m < 5; m++) b.strip(V[m + 1], V[m]); b.strip(V[0], rows[5].map((p, i) => b.vt(p, dark(vs[5][i], 0.6))));
  for (const e of [0, N]) { const c = rows.map((r, m) => b.vt(r[e], vs[m][e])); for (let m = 1; m < 5; m++) { e ? b.tri(c[0], c[m], c[m + 1]) : b.tri(c[0], c[m + 1], c[m]); } }
}
/** Hood lying on the back plus its thick front edge. */
export function hoodDown(k: Kit, t: Top, d: (u: number, v: number) => VD, inner: (u: number) => VD) {
  const { b, ph } = k, H = ph.H, g = t.p.grid, N = k.q > 0.8 ? 32 : 20, M = 7, j = g.nr - 1; b.weigh = k.w.upper; const kids = ph.bd.sex === 'c' ? 1.15 : 1; const V: number[][] = Array.from({ length: M }, () => []);
  for (let i = 0; i < N; i++) { const a = (i / N) * TAU, e = t.p.sheet.at((a / TAU) * g.nu, j); const out: V3 = [Math.sin(a), 0, Math.cos(a)]; const back = sstep(0.35, -0.9, Math.cos(a)), fr = sstep(0.55, 1, Math.cos(a)); const R = H * kids * (0.016 + 0.034 * back - 0.006 * fr), up = H * kids * (0.016 + 0.012 * back - 0.008 * fr), drop = H * kids * (0.012 + 0.075 * back * back);
    const wob = 1 + 0.12 * noise(a * 1.6, 4.2, k.seed); const P: [number, number, number][] = [[-0.004 * H, -0.01 * H, 0], [-0.002 * H, up * 0.7, 0], [R * 0.4, up * 1.15 * wob, 0], [R * 1.05 * wob, up * 0.6, 0], [R * 1.25 * wob, -drop * 0.35, 0], [R * 0.95, -drop * 0.9, 0], [R * 0.25, -drop * 1.02 - 0.004 * H, 0]];
    P.forEach(([r, y], m) => { let p: V3 = [e.p[0] + out[0] * r, e.p[1] + y, e.p[2] + out[2] * r]; if (m > 2) { const s = surf(t.ring, clamp(ph.yToV(p[1]), 0.5, 1.2), a).p, hr = Math.hypot(s[0], s[2]), pr = Math.hypot(p[0], p[2]); if (p[1] < ph.S && pr < hr + 0.004 * H) { const q = (hr + 0.004 * H) / pr; p = [p[0] * q, p[1], p[2] * q]; } } V[m].push(b.ptOn(p, e.src, e.k)); }); }
  const vv = V.map((r, m) => Array.from({ length: N + 1 }, (_, i) => b.vt(r[i % N], m < 2 ? inner(i / N) : d(i / N, m / (M - 1))))); for (let m = 0; m + 1 < M; m++) b.strip(vv[m + 1], vv[m]);
}
/** Gathered frill sewn along nodes; `out` points where it flares. */
export function ruffle(k: Kit, nodes: { p: V3; n: V3; e: V3; src: number[]; k: number[] }[], w: number, waves: number, d: (u: number, v: number) => VD, closed: boolean, amp = 0.35) {
  const { b } = k, n = nodes.length; const rows: number[][] = [[], [], [], []]; nodes.forEach((s, i) => { const u = i / (closed ? n : n - 1), wv = Math.sin(u * waves * TAU), w2 = Math.cos(u * waves * TAU * 1.03 + 1); const t = nodes[(i + 1) % n].p; void t; const P = [add(s.p, s.n, 0.0006), add(add(s.p, s.e, w * 0.5), s.n, w * (0.1 + amp * 0.55 * (1 + wv))), add(add(s.p, s.e, w), s.n, w * (0.12 + amp * 0.85 * (1 + wv)) + w * 0.05 * w2), add(add(s.p, s.e, w * 0.96), s.n, w * (0.12 + amp * 0.85 * (1 + wv)) + w * 0.05 * w2 - w * 0.09)]; P.forEach((p, m) => rows[m].push(b.ptOn(p, s.src, s.k))); });
  const m = closed ? n + 1 : n; const V = rows.map((r, q) => Array.from({ length: m }, (_, i) => { const u = i / (m - 1), x = d(u, q / 2); const sh = q === 0 ? 0.55 : q === 3 ? 0.6 : 0.82 + 0.2 * Math.sin(u * waves * TAU); return b.vt(r[i % n], { ...x, c: [x.c[0] * sh, x.c[1] * sh, x.c[2] * sh] }); })); const bk = rows[0].map(() => 0); void bk;
  // a frill that falls (neckline) and one that points along a sleeve wind the other way round
  let turn = 0; for (let i = 0; i + 1 < n; i++) { const s = nodes[i], q = nodes[i + 1].p, x = cross([q[0] - s.p[0], q[1] - s.p[1], q[2] - s.p[2]], s.e); turn += x[0] * s.n[0] + x[1] * s.n[1] + x[2] * s.n[2]; } const sew = (a: number[], c: number[]) => (turn < 0 ? b.strip(c, a) : b.strip(a, c));
  for (let q = 0; q < 3; q++) sew(V[q], V[q + 1]); const v0 = Array.from({ length: m }, (_, i) => b.vt(rows[0][i % n], dark(d(i / (m - 1), 0), 0.35))), v3 = Array.from({ length: m }, (_, i) => b.vt(rows[3][i % n], dark(d(i / (m - 1), 1), 0.5))); sew(v3, v0);
}
export { FAB, PLAIN, TEAM, RECT, cord, dome, patch, vd, dark, rgb, gauss, cross, profile, THREE };
