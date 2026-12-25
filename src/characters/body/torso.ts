// Tops and the skin under them: one ring grid from hem to neck with an armhole on each side, and arms that grow out of the holes.
import { SWAP, xf } from './skeleton';
import { bandProf, FAB, PLAIN, profile, RECT, rimProf, vd, type Ctx, type EdgeV, type Prof, type RectId } from './cloth';
import { Builder, Sheet, type VD, type Weigh } from './mesh';
import { neckRadius } from '../materials';
import { applyBumps, surf, type Ring, type RingFn } from './physique';
import { clamp, gauss, hermite, keyed, len, lerp, mix, noise, norm, rgb, smax, sstep, sub, TAU, type RGB, type V3 } from './util';

export interface Hole { V0: number; V1: number; hw: number; taper: number; hc: number; nh: number }
export interface GridSpec { nu: number; low: number; top: number; hemV: (th: number) => number; topV: (th: number) => number; hole?: Hole; pos: (th: number, V: number) => V3 }
export interface Grid { pid: Int32Array; nu: number; nr: number; at(i: number, j: number): number; th: Float32Array; V: Float32Array; holeL: number[]; holeR: number[]; iL: number; hc: number; j0: number; j1: number; sheet: Sheet }

export function buildGrid(b: Builder, g: GridSpec): Grid {
  const { nu } = g, hc = g.hole?.hc ?? 0, nh = g.hole?.nh ?? 0, nr = g.low + nh + g.top + 1, iL = nu / 4, j0 = g.low, j1 = g.low + nh, W = nr * nu;
  const th = new Float32Array(W), V = new Float32Array(W), kind = new Uint8Array(W); // 1 fixed, 2 removed
  for (let j = 0; j < nr; j++) for (let i = 0; i < nu; i++) { const k = j * nu + i, t = (i / nu) * TAU; th[k] = t;
    const a = g.hemV(t), z = g.topV(t), h = g.hole;
    if (!h) V[k] = lerp(a, z, j / (nr - 1)); else V[k] = j <= j0 ? lerp(a, h.V0, j / j0) : j <= j1 ? lerp(h.V0, h.V1, (j - j0) / nh) : lerp(Math.min(h.V1, z - 0.02), z, (j - j1) / g.top);
    if (j === 0 || j === nr - 1) kind[k] = 1; }
  if (g.hole) { const h = g.hole, jm = (j0 + j1) / 2, vm = (h.V0 + h.V1) / 2, vr = (h.V1 - h.V0) / 2;
    for (let j = j0; j <= j1; j++) for (let di = -hc; di <= hc; di++) { const edge = j === j0 || j === j1 || Math.abs(di) === hc;
      const kL = j * nu + iL + di, kR = j * nu + ((nu - iL - di) % nu); if (!edge) { kind[kL] = kind[kR] = 2; continue; }
      const psi = Math.atan2(-di / hc, (j - jm) / (nh / 2)), c = Math.cos(psi); kind[kL] = kind[kR] = 1;
      V[kL] = V[kR] = vm + vr * c; const t = Math.PI / 2 - h.hw * Math.sin(psi) * (1 - h.taper * c); th[kL] = t; th[kR] = TAU - t; } }
  const w = (d: number) => (d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d);
  // deep necklines: rows may never climb past the edge they end on
  const TN = 128, tz = new Float32Array(TN + 1), ta = new Float32Array(TN + 1); for (let i = 0; i <= TN; i++) { tz[i] = g.topV((i / TN) * TAU); ta[i] = g.hemV((i / TN) * TAU); }
  const topAt = (k: number, j: number) => { const x = clamp(th[k] / TAU) * TN, i = Math.min(TN - 1, Math.floor(x)), f = x - i, z = tz[i] + (tz[i + 1] - tz[i]) * f, a = ta[i] + (ta[i + 1] - ta[i]) * f; const free = g.hole ? sstep(g.hole.V1 - 0.14, g.hole.V1 - 0.03, z) : 0; return z - ((nr - 1 - j) / (nr - 1)) * (z - a) * 0.62 + free; };
  const botAt = (i: number, j: number) => { if (!g.hole || j <= j1) return -9; const d = Math.min(Math.abs(i - iL), Math.abs(i - (nu - iL))); if (d > hc) return -9; const e = V[j1 * nu + i], z = g.topV(th[j * nu + i]); return e + (z - e) * ((j - j1) / g.top) * 0.8; };
  for (let it = 0; it < 46; it++) for (let j = 1; j < nr - 1; j++) for (let i = 0; i < nu; i++) { const k = j * nu + i; if (kind[k]) continue;
    let st = 0, sv = 0, n = 0; for (let m = 0; m < 4; m++) { const q = m === 0 ? j * nu + ((i + nu - 1) % nu) : m === 1 ? j * nu + ((i + 1) % nu) : m === 2 ? k - nu : k + nu; if (kind[q] === 2) continue; st += w(th[q] - th[k]); sv += V[q]; n++; }
    if (i !== 0 && i !== nu / 2) th[k] += (st / n) * 0.8; V[k] = Math.max(botAt(i, j), Math.min(lerp(V[k], sv / n, 0.8), topAt(k, j))); }
  const pid = new Int32Array(W).fill(-1);
  for (let k = 0; k < W; k++) if (kind[k] !== 2) pid[k] = b.pt(g.pos(th[k], V[k]));
  const at = (i: number, j: number) => pid[j * nu + ((i % nu) + nu) % nu]; const holeL: number[] = [], holeR: number[] = [];
  if (g.hole) { const add = (di: number, j: number) => { holeL.push(at(iL + di, j)); holeR.push(at(nu - iL - di, j)); };
    for (let d = 0; d > -hc; d--) add(d, j1); for (let j = j1; j > j0; j--) add(-hc, j); for (let d = -hc; d < hc; d++) add(d, j0); for (let j = j0; j < j1; j++) add(hc, j); for (let d = hc; d > 0; d--) add(d, j1); }
  const rows: number[][] = []; for (let j = 0; j < nr; j++) { const r: number[] = []; for (let i = 0; i < nu; i++) { let p = at(i, j); if (p < 0) p = at(i, j0); r.push(p); } rows.push(r); }
  return { pid, nu, nr, at, th, V, holeL, holeR, iL, hc, j0, j1, sheet: new Sheet(b, rows, true) };
}

/** Emits a grid as two panels (front, back) with metric texture coordinates. Returns the vertex tables for sewing on trims. */
export interface Panels { tex(i: number, j: number): { u: number; v: number; s: number; t: number }; edge(j: 'hem' | 'top'): EdgeV[][]; hole(right: boolean): EdgeV[][]; sheet: Sheet; grid: Grid; nu4: number; yv: (th: number, V: number) => number }
export function emitPanels(b: Builder, g: Grid, ring: RingFn, o: { rects: [RectId, RectId] | null; layer: number; wr: number; col: RGB; ctx: Ctx; ao: (th: number, V: number, back: boolean) => number; skip?: (i: number, j: number) => boolean; plain?: [number, number]; mask?: (th: number, V: number) => boolean }): Panels {
  const { nu, nr } = g, n4 = nu / 4, tu = new Float32Array(nu * nr), tvv = new Float32Array(nu * nr);
  const yv = (th: number, V: number) => { const V0 = 0.86; if (V <= V0) return surf(ring, V, th).p[1]; let p = surf(ring, V0, th).p, s = p[1]; const N = 5; for (let k = 1; k <= N; k++) { const q = surf(ring, lerp(V0, V, k / N), th).p; s += Math.hypot(q[1] - p[1], q[2] - p[2]); p = q; } return s; };
  let mu = 0, y0 = 1e9, y1 = -1e9;
  for (let j = 0; j < nr; j++) for (let i = 0; i < nu; i++) { const k = j * nu + i; if (g.pid[k] < 0) continue; const back = i > n4 && i < 3 * n4; const c = back ? nu / 2 : 0, dir = back ? (i <= nu / 2 ? -1 : 1) : (i <= n4 ? 1 : -1);
    let s = 0, q = c, P = b.P(g.at(c, j)); const cnt = back ? Math.abs(i - nu / 2) : i <= n4 ? i : nu - i;
    for (let m = 0; m < cnt; m++) { q += dir; const id = g.at(q, j); if (id < 0) break; const Q = b.P(id); s += Math.hypot(Q[0] - P[0], Q[2] - P[2], (Q[1] - P[1]) * 0.3); P = Q; }
    tu[k] = s * dir; tvv[k] = yv(g.th[k], g.V[k]); mu = Math.max(mu, s); y0 = Math.min(y0, tvv[k]); y1 = Math.max(y1, tvv[k]); }
  mu *= 1.04; y1 += 0.004; y0 -= 0.004;
  if (o.rects) for (const r of o.rects) o.ctx.regions[r] = { w: mu * 2, h: y1 - y0, top: y1, info: {} };
  // side seams are needed by both panels: the back measures them from the back centre
  const seamBack = (i: number, j: number) => { let s = 0, q = nu / 2; const dir = i <= nu / 2 ? -1 : 1; let P = b.P(g.at(q, j)); while (q !== i) { q += dir; const id = g.at(q, j); if (id < 0) break; const Q = b.P(id); s += Math.hypot(Q[0] - P[0], Q[2] - P[2], (Q[1] - P[1]) * 0.3); P = Q; } return s * dir; };
  const vf = new Int32Array(nu * nr).fill(-1), vb = new Int32Array(nu * nr).fill(-1); const data = new Map<number, VD>();
  const vert = (i: number, j: number, back: boolean): number => { i = ((i % nu) + nu) % nu; const k = j * nu + i, tab = back ? vb : vf; if (tab[k] >= 0) return tab[k]; if (g.pid[k] < 0) return -1;
    const seam = i === n4 || i === 3 * n4; const x = back && seam ? seamBack(i, j) : tu[k], y = tvv[k]; const R = o.rects ? RECT[o.rects[back ? 1 : 0]] : null;
    const ao = o.ao(g.th[k], g.V[k], back); const pl = o.plain ?? PLAIN;
    const d: VD = { u: R ? R[0] + R[2] * clamp(x / (2 * mu) + 0.5, 0.004, 0.996) : pl[0], v: R ? R[1] + R[3] * clamp((y1 - y) / (y1 - y0), 0.004, 0.996) : pl[1], s: x, t: y, layer: o.layer, wr: o.wr * creaseTop(g.th[k], g.V[k]), c: [o.col[0] * ao, o.col[1] * ao, o.col[2] * ao] };
    const id = b.vt(g.pid[k], d); tab[k] = id; data.set(id, d); return id; };
  for (let j = 0; j + 1 < nr; j++) for (let i = 0; i < nu; i++) { const back = i >= n4 && i < 3 * n4; if (o.skip?.(i, j)) continue;
    if (o.mask) { let hid = true; for (const k of [j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + i, (j + 1) * nu + (i + 1) % nu]) if (g.pid[k] >= 0 && !o.mask(g.th[k], g.V[k])) hid = false; if (hid) continue; }
    if (hasQuad(g, i, j)) b.quad(vert(i, j, back), vert(i + 1, j, back), vert(i + 1, j + 1, back), vert(i, j + 1, back)); }
  const E = (i: number, j: number, qi: number, qj: number, back: boolean): EdgeV => { const v = vert(i, j, back); return { p: g.at(i, j), q: g.at(qi, qj), d: data.get(v)! }; };
  const R0 = o.rects ? RECT[o.rects[0]] : null;
  return { grid: g, sheet: g.sheet, nu4: n4, yv,
    tex(i, j) { const j0 = Math.min(nr - 2, Math.max(0, Math.floor(j))), i0 = Math.floor(i), f = i - i0, h = j - j0; let x = 0, y = 0; for (const [a, b2, w] of [[0, 0, (1 - f) * (1 - h)], [1, 0, f * (1 - h)], [0, 1, (1 - f) * h], [1, 1, f * h]]) { const k = (j0 + b2) * nu + (((i0 + a) % nu) + nu) % nu; x += tu[k] * w; y += tvv[k] * w; } return R0 ? { u: R0[0] + R0[2] * (x / (2 * mu) + 0.5), v: R0[1] + R0[3] * ((y1 - y) / (y1 - y0)), s: x, t: y } : { u: PLAIN[0], v: PLAIN[1], s: x, t: y }; },
    edge(w) { const j = w === 'hem' ? 0 : nr - 1, q = w === 'hem' ? 1 : nr - 2; const f: EdgeV[] = [], r: EdgeV[] = []; for (let i = -n4; i <= n4; i++) f.push(E(i, j, i, q, false)); for (let i = n4; i <= 3 * n4; i++) r.push(E(i, j, i, q, true)); return [f, r]; },
    hole(right) { const seq: [number, number][] = []; const { iL, hc, j0, j1 } = g; for (let d = 0; d > -hc; d--) seq.push([d, j1]); for (let j = j1; j > j0; j--) seq.push([-hc, j]); for (let d = -hc; d < hc; d++) seq.push([d, j0]); for (let j = j0; j < j1; j++) seq.push([hc, j]); for (let d = hc; d > 0; d--) seq.push([d, j1]);
      // edges continue inward across the hole, so the "inside" neighbour is one step away from the hole centre
      const mk = ([d, j]: [number, number], back: boolean): EdgeV => { const i = right ? nu - iL - d : iL + d; const oj = j === j0 ? j0 - 1 : j === j1 ? j1 + 1 : j, od = d === -hc ? d - 1 : d === hc ? d + 1 : d; const qi = right ? nu - iL - od : iL + od; return E(i, j, qi, oj, back); };
      const n = seq.length, half = seq.findIndex(s => s[0] === 0 && s[1] === j0); const f = seq.slice(0, half + 1).map(s => mk(s, false)), r = [...seq.slice(half), seq[0]].map(s => mk(s, true)); void n; return [f, r]; } };
}
/** Where a top bunches: round the waist, in front of the armpit. Multiplies the wrinkle strength of the cloth. */
const creaseTop = (th: number, V: number) => 0.8 + 0.75 * gauss(V - 0.26, 0.16) + 0.6 * gauss(V - 0.8, 0.12) * gauss(Math.abs(Math.sin(th)) - 0.95, 0.25);
function hasQuad(g: Grid, i: number, j: number) { const { iL, hc, j0, j1, nu } = g; if (j < j0 || j >= j1 || !hc) return true; const inL = i >= iL - hc && i < iL + hc, r = nu - iL, inR = i >= r - hc && i < r + hc; return !(inL || inR); }

// ------------------------------------------------------------------------------------------------ arms
/** Point on the arm at s (0..1 upper arm, 1..2 forearm) in bind pose, radius rr at angle phi (0 top, PI/2 front). */
export function armPoint(c: Ctx, s: number, phi: number, rr: number): V3 {
  const y = Math.cos(phi) * rr, z = Math.sin(phi) * rr, { ph, bind } = c, U = ph.uaLen, F = ph.faLen;
  const a = xf(bind.M.armL, s * U, y, z), f = xf(bind.M.foreL, (s - 1) * F, y, z); return mix(a, f, sstep(0.93, 1.07, s));
}
export interface SleeveSpec { end: number; ease0: number; ease1: number; droop: number; fold: number; rows: number; join?: number; cuff?: number }

/** Lofts from the armhole to rings along the arm; returns rows of points (row 0 = hole). */
function armRows(c: Ctx, b: Builder, hole: number[], ss: number[], rad: (s: number, phi: number) => number, join: number): number[][] {
  const n = hole.length, first = ss[0], dir = norm(sub(armPoint(c, 0.6, 0, 0), armPoint(c, 0.2, 0, 0))); const rows: number[][] = [hole]; const P0 = hole.map(p => b.P(p));
  const P1 = P0.map((_, i) => armPoint(c, first, (i / n) * TAU, rad(first, (i / n) * TAU)));
  for (let k = 1; k <= join; k++) { const t = k / (join + 1); rows.push(P0.map((p, i) => { const phi = (i / n) * TAU, up = (1 + Math.cos(phi)) / 2, L = len(sub(P1[i], p));
    const t0 = norm(mix(dir, [1, 0.12, 0], up * 0.7)); return b.pt(hermite(p, [t0[0] * L, t0[1] * L, t0[2] * L], P1[i], [dir[0] * L, dir[1] * L, dir[2] * L], t)); })); }
  ss.forEach((s, j) => rows.push(j === 0 ? P1.map(p => b.pt(p)) : P0.map((_, i) => { const phi = (i / n) * TAU; return b.pt(armPoint(c, s, phi, rad(s, phi))); })));
  return rows;
}
/** Texture seam sits under the arm. Rows are point rings in armRows order. */
function emitTube(b: Builder, rows: number[][], d: (j: number, i: number, su: number, sv: number, circ: number) => VD): { v: number[][]; dat: VD[][] } {
  const n = rows[0].length, h = n / 2; let sv = 0; const out: number[][] = [], dat: VD[][] = []; let prev: V3 = [0, 0, 0];
  rows.forEach((r, j) => { let c: V3 = [0, 0, 0]; const P = r.map(p => b.P(p)); P.forEach(p => { c = [c[0] + p[0] / n, c[1] + p[1] / n, c[2] + p[2] / n]; }); if (j) sv += len(sub(c, prev)); prev = c;
    const su: number[] = [0]; for (let k = 1; k <= n; k++) su.push(su[k - 1] + len(sub(P[(h + k) % n], P[(h + k - 1) % n]))); const tot = su[n], v: number[] = [], dd: VD[] = [];
    for (let k = 0; k <= n; k++) { const x = d(j, (h + k) % n, su[k] - tot / 2, sv, tot); dd.push(x); v.push(b.vt(r[(h + k) % n], x)); } out.push(v); dat.push(dd); });
  for (let j = 0; j + 1 < out.length; j++) b.strip(out[j], out[j + 1]);
  return { v: out, dat };
}

export interface SkinTorso { fromV: number; hole: boolean; arm: number; }
/** Neck, shoulders, chest and arms, only as far as the clothes leave them visible. */
export function buildSkinUpper(c: Ctx, o: { bibV: ((th: number) => number) | null; shoulders: boolean; armFrom: number; shadeAt: number; tattoo: boolean; open?: { V0: number; V1: number; hw: number; taper: number } }) {
  const { sk: b, ph, q } = c; const nk = c.bind.J.neck, nr0 = neckRadius(ph.b), contact = (p: V3) => 1 - 0.3 * sstep(2.1, 1.0, Math.hypot(p[0], p[2] - nk[2]) / nr0) * sstep(nk[1] - 0.09 * ph.H, nk[1] - 0.03 * ph.H, p[1]); const nh = 4, hc = 2, n = 2 * (2 * hc + nh) + 0; b.weigh = c.w.upper; const nu = q > 0.8 ? 32 : 24;
  const pos = (th: number, V: number): V3 => { const s = surf(ph.ring, V, th); return applyBumps(ph, s.p, s.n, 1, 1); };
  const hole: Hole = { V0: 0.83, V1: 1.09, hw: 0.4, taper: 0.1, hc, nh };
  let g: Grid | null = null;
  const armRad = (s: number, phi: number) => ph.arm(s, phi);
  const W = 1; const col = (k: number): RGB => [k, k, k];
  if (o.bibV) {
    const bib = o.bibV; if (o.open) b.weigh = c.w.flank; g = buildGrid(b, { nu, low: o.shoulders ? (q > 0.8 ? 5 : 4) : 1, top: q > 0.8 ? 5 : 4, hemV: () => (o.shoulders ? 0.42 : 0.7), topV: () => 1.355, hole: o.shoulders ? hole : { ...hole }, pos });
    const p = emitPanels(b, g, ph.ring, { rects: null, layer: 0, wr: 0, col: col(W), ctx: c, ao: (th, V) => clamp(0.62 + (V - bib(th)) * 3.2, 0.5, 1) * (1 - 0.1 * gauss(V - 1.02, 0.03) * (Math.cos(th) > 0.5 ? 1 : 0)) * contact(pos(th, V)), mask: (th, V) => { if (V >= bib(th) - 0.09) return false; const h = o.open; if (!h) return true; // keep only what the armhole can show; below it one looks down along the ribs
      const t = Math.min(th, TAU - th), c = (V - (h.V0 + h.V1) / 2) / ((h.V1 - h.V0) / 2), s = (t - Math.PI / 2) / (h.hw * (1 - h.taper * clamp(c, -1, 1))); return Math.hypot(c, s) > (c < 0 ? 2.1 : 1.42); } });
    void p; b.weigh = c.w.upper;
  }
  const m = b.mark(); const f = o.armFrom; const base = q > 0.8 ? [0.3, 0.5, 0.7, 0.88, 0.97, 1.05, 1.2, 1.42, 1.66, 1.86, 2] : [0.3, 0.5, 0.7, 0.88, 1, 1.12, 1.3, 1.55, 1.8, 2];
  const holeN = 2 * (2 * hc + nh);
  let rows: number[][];
  if (o.shoulders && g) rows = armRows(c, b, g.holeL, base, armRad, q > 0.8 ? 3 : 2);
  else { const ss = [f, ...base.filter(s => s > f + 0.03)]; rows = ss.map(s => Array.from({ length: holeN }, (_, i) => { const phi = (i / holeN) * TAU; return b.pt(armPoint(c, s, phi, armRad(s, phi))); })); }
  const nS = rows.length, sAt = (j: number) => { const p = b.P(rows[j][0]); void p; return j; }; void sAt; void n;
  const L0 = ph.uaLen, sv0 = o.shoulders ? 0 : f * L0; emitTube(b, rows, (j, i, su, sv) => { const s0 = o.shoulders ? sv / L0 : f + sv / L0; const elbow = gauss(s0 - 1.0, 0.05) * (Math.sin((i / holeN) * TAU) < -0.3 ? 0.12 : 0);
    const ao = o.shoulders ? 1 : clamp(0.5 + (s0 - o.shadeAt) * 2.6, 0.45, 1); const arm = clamp((sv + sv0) / (ph.uaLen + ph.faLen + 0.1));
    const pit = o.shoulders ? 1 - 0.32 * gauss(j, 1.6) * (Math.cos((i / holeN) * TAU) < -0.2 ? 1 : 0) : 1;
    return { u: o.tattoo ? 0.02 + 0.46 * clamp(su / (0.2 * ph.H) + 0.5) : 0.75, v: o.tattoo ? arm * 0.98 : 0.5, s: su, t: sv, layer: 0, wr: 0, c: col(ao * pit * (1 - elbow)) }; });
  void nS; return { g, wrist: rows[rows.length - 1], mark: m };
}

// ------------------------------------------------------------------------------------------------ garments
export interface TopSpec {
  /** Ease at chest and hem as fractions of height; hang 1 = falls straight from the widest point above. */
  ease: number; hemEase: number; hang: number; hemV: number; hemDip?: number;
  neck: { side: number; front: number; back?: number; shape?: 'round' | 'v' | 'square'; w?: number };
  hole: Hole; sleeve?: SleeveSpec; fold: number; layer: number; wr: number; col?: RGB; rects?: boolean; sleeveRect?: boolean; blouse?: number; plain?: [number, number]; yoke?: number;
  seed?: number; under?: boolean; cinch?: { V: number; k: number };
}
export interface Top { hole: Hole; p: Panels; ring: RingFn; sleeveRows?: number[][]; sleeveEdge?: EdgeV[]; sleeveSheet?: Sheet; neckV: (th: number) => number; mark: ReturnType<Builder['mark']>; /** Weights of the body of the garment. */ on: Weigh; rad?: (s: number, phi: number) => number }

/** Ring stack of a loose garment: body plus ease, then it hangs from whatever is widest above. */
export function looseRing(c: Ctx, o: { ease: number; hemEase: number; hang: number; hemV: number; yoke?: number; blouse?: number; cinch?: { V: number; k: number } }): RingFn {
  const { ph } = c, H = ph.H; const keys = ph.keys.map(k => [...k]); const n = keys.length;
  for (const k of keys) { const V = k[0], e = (V >= 1 ? lerp(o.yoke ?? 0.006, o.ease, 0.25 * clamp((1.2 - V) / 0.2)) : lerp(o.hemEase, o.ease, clamp((V - o.hemV) / Math.max(0.1, 0.92 - o.hemV)))) * H;
    k[4] += e; k[5] += e; k[6] += e; if (V >= 1) { const u = (o.yoke ?? 0.006) * H; k[1] += u; k[2] += u * 0.6; k[3] += u; } k[8] = lerp(k[8], 2.3, 0.5); }
  for (let i = n - 1; i--;) { const k = keys[i], a = keys[i + 1]; if (k[0] > 0.8) continue; const h = Math.pow(o.hang, (a[0] - k[0]) / 0.2);
    for (const m of [4, 5, 6]) k[m] = smax(k[m], a[m] * h, 0.012 * H); }
  if (o.blouse) for (const k of keys) { const d = k[0] - (o.hemV + 0.16); const f = 1 + o.blouse * gauss(d, 0.12); k[4] *= f; k[5] *= f; k[6] *= f; }
  const f = keyed(keys), ci = o.cinch; if (!ci) return f;
  return (V, out) => { f(V, out); const g = 1 - (1 - ci.k) * gauss(V - ci.V, 0.075); out[3] *= g; out[4] *= g; out[5] *= g; return out; };
}
export function neckCurve(n: TopSpec['neck']): (th: number) => number {
  const w = n.w ?? 0.62; return th => { const a = Math.min(th, TAU - th); const s = Math.sin(a);
    if (a > Math.PI / 2) return n.side - (n.back ?? 0) * Math.cos(a) ** 2;
    if (n.shape === 'v') return n.side - n.front * Math.pow(clamp(1 - a / (Math.PI / 2 * w)), 0.92);
    if (n.shape === 'square') return n.side - n.front * sstep(Math.PI / 2 * w, Math.PI / 2 * w * 0.55, a);
    return n.side - n.front * Math.pow(Math.max(0, 1 - Math.pow(s, 2)), 0.8); };
}
export const TEE_HOLE = (q: number): Hole => ({ V0: 0.745, V1: 1.1, hw: 0.5, taper: 0.16, hc: q > 0.8 ? 3 : 2, nh: q > 0.8 ? 6 : 4 });
export const TANK_HOLE = (q: number): Hole => ({ V0: 0.7, V1: 1.135, hw: 0.6, taper: 0.3, hc: q > 0.8 ? 3 : 2, nh: q > 0.8 ? 6 : 4 });

export function foldTop(c: Ctx, seed: number, amt: number, hemV: number) {
  const H = c.ph.H; return (th: number, V: number, back: boolean) => {
    const low = sstep(0.85, hemV, V), a = th * 2.4; void back;
    const vert = noise(Math.cos(th) * 2.6 + seed, Math.sin(th) * 2.6 + seed * 1.7, V * 0.9) * (0.35 + 0.65 * low);
    const r = Math.abs(noise(Math.cos(th) * 3.4 - seed, Math.sin(th) * 3.4, V * 1.5 + seed)); const ridge = (0.5 - r) * 0.9 * (0.25 + low * 0.75);
    const bunch = noise(Math.cos(th) * 1.6 + 7 + seed, Math.sin(th) * 1.6, V * 6.5 + Math.sin(a) * 0.8) * gauss(V - (hemV + 0.46), 0.2) * 1.25;
    const pull = noise(th * 2.2 + V * 5 + seed * 3, 3.1, seed) * gauss(V - 0.82, 0.16) * gauss(Math.abs(Math.sin(th)) - 0.95, 0.35) * 0.7;
    return (vert * 0.75 + ridge + bunch + pull) * amt * H * 0.0085; };
}

export function buildTop(c: Ctx, s: TopSpec): Top {
  const { b, ph, q } = c, H = ph.H, ring = looseRing(c, s), seed = (s.seed ?? 0) + c.seed; const nu = q > 0.8 ? 40 : q > 0.55 ? 32 : 24; const nuu = Math.round(nu / 4) * 4;
  const neckV = neckCurve(s.neck), hemV = (th: number) => s.hemV - (s.hemDip ?? 0) * (Math.cos(th) < 0 ? 1 : 0.35) * Math.cos(th) ** 2; const fold = foldTop(c, seed, s.fold, s.hemV);
  const on = s.sleeve ? c.w.upper : c.w.vest; b.weigh = c.w.hang(c.hem, on); const m0 = b.mark(); const disp = new Map<number, number>(); void disp;
  const pos = (th: number, V: number): V3 => { const f = surf(ring, V, th); const p = applyBumps(ph, f.p, f.n, s.ease > 0.012 ? 0.72 : 0.95, s.ease > 0.012 ? 1.25 : 1.05); const d = Math.max(fold(th, V, f.n[2] < 0) * (V > 1 ? 0.35 : 1), -0.45 * Math.min(s.ease, s.hemEase) * H); return [p[0] + f.n[0] * d, p[1] + f.n[1] * d * 0.3, p[2] + f.n[2] * d]; };
  const g = buildGrid(b, { nu: nuu, low: Math.ceil((q > 0.8 ? 11 : q > 0.55 ? 9 : 6) * (s.under ? 0.45 : 1)), top: q > 0.8 ? 5 : q > 0.55 ? 4 : 3, hemV, topV: neckV, hole: s.hole, pos });
  if (!s.sleeve) { // shoulder straps lie on the skin where the armhole crosses the shoulder
    const h = s.hole, vm = (h.V0 + h.V1) / 2, vr = (h.V1 - h.V0) / 2, off = (s.ease < 0.006 ? 0.0024 : 0.0052) * H; for (let k = 0; k < g.pid.length; k++) { if (g.pid[k] < 0) continue; const t = Math.min(g.th[k], TAU - g.th[k]), cv = (g.V[k] - vm) / vr, d = Math.hypot(cv, (t - Math.PI / 2) / (h.hw * (1 - h.taper * clamp(cv, -1, 1)))); const w = sstep(1.75, 1.02, d) * sstep(-0.1, 0.7, cv); if (w <= 0) continue;
      const f = surf(ph.ring, g.V[k], g.th[k]), a = b.P(g.pid[k]); b.setP(g.pid[k], mix(a, [f.p[0] + f.n[0] * off, f.p[1] + f.n[1] * off, f.p[2] + f.n[2] * off], w)); } }
  const amp = Math.max(1e-5, s.fold * H * 0.0085); const ao = (th: number, V: number, back: boolean) => { const d = fold(th, V, back) / amp; const pit = 1 - 0.3 * gauss(V - s.hole.V0 + 0.02, 0.07) * gauss(Math.abs(Math.sin(th)) - 1, 0.08); return clamp(0.93 + d * 0.16, 0.66, 1.06) * pit; };
  const p = emitPanels(b, g, ring, { rects: s.rects === false ? null : ['front', 'back'], layer: s.layer, wr: s.wr, col: s.col ?? [1, 1, 1], ctx: c, ao, plain: s.plain });
  const top: Top = { hole: s.hole, p, ring, neckV, mark: m0, on };
  if (s.sleeve) {
    const sl = s.sleeve, join = sl.join ?? (q > 0.8 ? 3 : 2), s0 = Math.min(0.4, sl.end - 0.14); const ss: number[] = []; for (let i = 0; i < sl.rows; i++) ss.push(lerp(s0, sl.end, i / (sl.rows - 1)));
    const rad = (x: number, phi: number) => { const t = clamp((x - s0) / (sl.end - s0)), e = lerp(sl.ease0, sl.ease1, t) * H, dr = sl.droop * H * (0.5 - 0.5 * Math.cos(phi)) * sstep(-0.35, 0.5, t) * (1 - t * 0.4);
      const f = (noise(Math.cos(phi) * 1.9 + seed, Math.sin(phi) * 1.9, x * 7 + seed) * 0.9 + noise(Math.cos(phi) * 2.4 + 5, Math.sin(phi) * 2.4 + x * 2, seed) * 0.7) * sl.fold * H * 0.0075; return ph.arm(x, phi) + e + dr + Math.max(f * Math.min(1, t * 4 + 0.3), -0.5 * e); };
    const mk = b.mark(); b.weigh = c.w.upper; const rows = armRows(c, b, g.holeL, ss, rad, join); const rectS = s.rects === false || s.sleeveRect === false ? null : RECT.sleeve;
    let circ = 0, tot = 0; { let prev: V3 | null = null; for (const r of rows) { const P = r.map(x => b.P(x)); let l = 0, cc: V3 = [0, 0, 0]; P.forEach((x, i) => { l += len(sub(x, P[(i + 1) % P.length])); cc = [cc[0] + x[0] / P.length, cc[1] + x[1] / P.length, cc[2] + x[2] / P.length]; }); circ = Math.max(circ, l); if (prev) tot += len(sub(cc, prev)); prev = cc; } }
    circ *= 1.02; if (rectS) c.regions.sleeve = { w: circ, h: tot, top: 0, info: {} }; const col = s.col ?? [1, 1, 1], pl = s.plain ?? PLAIN;
    const t = emitTube(b, rows, (j, i, su, sv) => { const phi = (i / rows[0].length) * TAU, pit = 1 - 0.35 * gauss(j, 2) * clamp(-Math.cos(phi)); const k = pit * clamp(0.95 + noise(Math.cos(phi) * 1.9 + seed, Math.sin(phi) * 1.9, j * 0.9) * 0.1);
      return { u: rectS ? rectS[0] + rectS[2] * clamp(su / circ + 0.5, 0.006, 0.994) : pl[0], v: rectS ? rectS[1] + rectS[3] * clamp(sv / tot, 0.004, 0.996) : pl[1], s: su, t: -sv, layer: s.layer, wr: s.wr * (0.8 + 0.9 * gauss(sv / ph.uaLen - 0.95, 0.2) + 0.5 * gauss((sv - tot) / ph.uaLen, 0.16)), c: [col[0] * k, col[1] * k, col[2] * k] }; });
    const last = rows.length - 1, n = rows[0].length, h = n / 2; top.sleeveRows = rows; top.rad = rad; top.sleeveSheet = new Sheet(b, rows, true);
    top.sleeveEdge = t.dat[last].map((d, k) => ({ p: rows[last][(h + k) % n], q: rows[last - 1][(h + k) % n], d })); (top as any).armMark = mk;
  }
  return top;
}
/** Mirrors everything built for the left arm since the sleeve began. */
export function mirrorArm(c: Ctx, top: Top) { const keep = new Map<number, number>(); top.p.grid.holeL.forEach((p, i) => keep.set(p, top.p.grid.holeR[i])); c.b.mirror((top as any).armMark, SWAP, keep); }
/** Rolled sleeve end that closes onto the arm, so nobody can look up it. */
export function sleeveRim(c: Ctx, top: Top, end: number, th: number, inner: RGB | null = null) {
  const e = top.sleeveEdge!, n = e.length - 1, depth = Math.min(0.05 * c.ph.H, (end - 0.26) * c.ph.uaLen * 0.6); c.b.weigh = c.w.upper;
  profile(c.b, [e], rimProf(th, depth), { up: true, closeShade: 0.14, close: i => { const phi = ((n / 2 + i) / n) * TAU; const s = end - depth * 1.5 / c.ph.uaLen; return armPoint(c, s, phi, c.ph.arm(s, phi) - 0.002); }, d: inner ? (d => ({ ...d, c: inner, u: PLAIN[0], v: PLAIN[1] })) : undefined });
}
export function hemRim(c: Ctx, top: Top, V: number, th: number, tuck = 0.004) { hemBand(c, top, V, rimProf(th, 0.05 * c.ph.H), {}, tuck); }
/** Any hem cross-section, shut against the body above it so nobody can look up inside the top. */
export function hemBand(c: Ctx, top: Top, V: number, prof: Prof[], o: { start?: boolean; d?: (d: VD) => VD }, tuck = 0.004) {
  const { ph } = c, e = top.p.edge('hem'); c.b.weigh = c.w.hang(c.hem, c.w.upper); const uniq = [...new Set(e.flat().map(x => x.p))]; const g = top.p.grid; const thOf = new Map<number, number>(); for (let i = 0; i < g.nu; i++) thOf.set(g.at(i, 0), g.th[i]);
  profile(c.b, e, prof, { ...o, up: false, closeShade: 0.12, closeOn: c.w.upper, close: i => { const s = surf(ph.ring, V + 0.2, thOf.get(uniq[i])!); return [s.p[0] + s.n[0] * tuck, s.p[1], s.p[2] + s.n[2] * tuck]; } });
}
export function neckBand(c: Ctx, top: Top, w: number, th: number, d: (d: VD) => VD, extra?: Prof[]) { c.b.weigh = top.on; profile(c.b, top.p.edge('top'), extra ?? bandProf(w * 0.55, w * 0.45, th), { up: true, start: true, d: x => d(x) }); }
export { rgb, FAB, vd };
