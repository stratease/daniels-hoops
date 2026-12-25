// Turns a Head sculpt into one mesh: graded fill points + structured loops around eyes and mouth, Delaunay in the unwrapped
// (phi, v) domain, plus lid margins, lip walls, lashes and ears. The same topology is evaluated for every expression.
import { clamp, cross, gauss, gauss2, lerp, norm, smooth, sub, type V3 } from './kit';
import { delaunay } from './delaunay';
import { Head, REST, type Expr } from './sculpt';

export const EAR_STRIP = 0.14;                                    // bottom share of the texture reserved for ears and swatches
const PHI_C = 0.33;
export const texU = (phi: number) => { const t = phi / Math.PI; return 0.5 + 0.5 * ((1 + PHI_C) * t - PHI_C * t * t * t); };
export const texV = (v: number) => EAR_STRIP + (1 - EAR_STRIP) * v;
export const SWATCH = { lash: [0.97, 0.03] as [number, number], lipWall: [0.9, 0.03] as [number, number], lidWall: [0.83, 0.03] as [number, number] };
export const EAR_UV = { x0: 0.01, y0: 0.008, w: 0.3, h: EAR_STRIP - 0.016 };

export interface HeadMesh {
  count: number; idx: number[]; uv: number[]; ao: Float32Array; weld: Int32Array;
  positions(e: Expr): Float32Array; normals(p: Float32Array): Float32Array;
  neckV: Float32Array;            // row v per vertex, for skin weights (ears = 1)
}
export interface MeshOpts { spacing: number; scalp: number; lash: number; hidden?: (phi: number, v: number) => boolean }   // hidden: scalp under opaque hair or hats, dropped from the index

export function buildHeadMesh(H: Head, o: MeshOpts): HeadMesh {
  const F = H.f, S = o.spacing; H.invFast(0, 0.5);   // builds the lookup table that warm-starts every inversion below
  const edgeIds: number[] = [], wallIds: number[] = [], dim = new Map<number, number>(), gen: ((e: Expr) => V3)[] = [], uv: number[] = [], neckV: number[] = [], idx: number[] = [], weldPairs: [number, number][] = [];
  const add = (fn: (e: Expr) => V3, u: number, w: number, nv: number) => { gen.push(fn); uv.push(u, w); neckV.push(nv); return gen.length - 1; };
  // Delaunay input: vertex id, domain position
  const dv: number[] = [], dx: number[] = [], dy: number[] = [];
  const dom = (phi: number, v: number): [number, number] => [phi * 0.4, v * 1.38];
  const pushD = (id: number, phi: number, v: number) => { const q = dom(phi, v); dv.push(id); dx.push(q[0]); dy.push(q[1]); };

  /** skinZ with the last two answers remembered: most expressions leave a lid vertex where it was. */
  const memoZ = () => { let y0 = NaN, z0 = 0, y1 = NaN, z1 = 0; return (x: number, y: number) => { if (y === y0) return z0; if (y === y1) return z1; y1 = y0; z1 = z0; y0 = y; return (z0 = H.skinZ(x, y)); }; };
  // ---- eye loops ----
  const JE = Math.max(14, Math.round(24 / Math.sqrt(S))), eyeD = [0, 0.0055, 0.0135, 0.026, 0.041], holes: { x: number; y: number }[][] = [];
  const eyeXY = (th: number, d: number, e: Expr): [number, number, number, boolean] => {
    const s = Math.cos(th), up = Math.sin(th) >= -1e-9, y = H.lidEdge(s, up, e), nx = Math.cos(th) * 0.62, ny = Math.sin(th), l = Math.hypot(nx, ny);
    return [F.eyeX + F.eyeW * s + (nx / l) * d, F.eyeY + y + (ny / l) * d, s, up];
  };
  const maxD = eyeD[eyeD.length - 1];
  for (const side of [1, -1]) {
    const ring: number[][] = [];
    for (let k = -2; k < eyeD.length; k++) { const row: number[] = [];
      for (let j = 0; j < JE; j++) { const th = (j / JE) * Math.PI * 2;
        const xyN = eyeXY(th, Math.max(0, eyeD[Math.max(0, k)]), REST), [ph, vv] = H.inv(xyN[0], xyN[1]);
        const zOf = memoZ();
        const fn = (e: Expr): V3 => {
          if (k <= 0) { const q = eyeXY(th, k === -2 ? 0.008 : 0, e), R = F.eyeR + (k === 0 ? H.lidT * 0.82 : k === -1 ? 0.0006 : -0.006), ex = q[0] - H.eyeC[0], ey = q[1] - H.eyeC[1]; const r2 = R * R - ex * ex - ey * ey; return [side * q[0], q[1], H.eyeC[2] + (r2 > (R * 0.28) ** 2 ? Math.sqrt(r2) : R * 0.28)]; }
          const a = eyeXY(th, eyeD[k], REST); let x = a[0], y = a[1]; const b = eyeXY(th, 0, REST), c = eyeXY(th, 0, e), dy = c[1] - b[1]; if (dy !== 0) y += dy * Math.pow(1 - eyeD[k] / maxD, 1.25);
          let q: V3 = [x, y, zOf(x, y)]; if (e.brow !== 0 || e.smile !== 0 || e.open !== 0) q = H.express(q, e); return [side * q[0], q[1], q[2]];
        };
        const isWall = k < 0; const id = isWall ? add(fn, SWATCH.lidWall[0], SWATCH.lidWall[1], 1) : add(fn, texU(side * ph), texV(vv), 1); row.push(id); if (k <= 0) { dim.set(id, k === 0 ? 0.72 : 0.4); (k === 0 ? edgeIds : wallIds).push(id); }
        if (k === eyeD.length - 1) pushD(id, side * ph, vv);
      } ring.push(row); }
    for (let k = 0; k < ring.length - 1; k++) for (let j = 0; j < JE; j++) { const a = ring[k][j], b = ring[k][(j + 1) % JE], c = ring[k + 1][(j + 1) % JE], d = ring[k + 1][j]; side > 0 ? idx.push(a, d, c, a, c, b) : idx.push(a, c, d, a, b, c); }
    const poly: { x: number; y: number }[] = []; for (let j = 0; j < JE; j++) { const id = ring[ring.length - 1][j], i = dv.lastIndexOf(id); poly.push({ x: dx[i], y: dy[i] }); } holes.push(poly);
    // lashes: a fan of thin spikes that rides the upper lid edge
    if (o.lash > 0) { const n = S > 1.2 ? 9 : 22;
      for (let i = 0; i < n; i++) { const s0 = lerp(-0.7, 0.98, i / n), s1 = lerp(-0.7, 0.98, (i + 0.55) / n), L = o.lash * (0.65 + 0.5 * smooth(-0.6, 0.7, s0)) * (0.85 + 0.3 * ((i * 7) % 3) / 2);
        const pt = (s: number, tip: boolean) => (e: Expr): V3 => { const y = F.eyeY + H.lidEdge(s, true, e) + 0.001, x = F.eyeX + F.eyeW * s, ex = x - H.eyeC[0], ey = y - H.eyeC[1], R = F.eyeR + H.lidT, z = H.eyeC[2] + Math.sqrt(Math.max(1e-4, R * R - ex * ex - ey * ey));
          if (!tip) return [side * x, y, z]; const n0 = norm([ex, ey, z - H.eyeC[2]]), c = clamp(e.blink), up = lerp(0.75, -0.35, c); return [side * (x + (n0[0] * 0.5 + 0.35 * s) * L), y + (n0[1] * 0.3 + up) * L, z + n0[2] * L * lerp(0.6, 0.9, c)]; };
        const a = add(pt(s0, false), ...SWATCH.lash, 1), b = add(pt(s1, false), ...SWATCH.lash, 1), c = add(pt((s0 + s1) / 2, true), ...SWATCH.lash, 1); idx.push(a, b, c, a, c, b); } }
  }

  // ---- mouth loops ----
  const JM = 2 * Math.round(18 / Math.sqrt(S)), lipT = S > 1.2 ? [0, 0.3, 0.65, 1] : [0, 0.16, 0.42, 0.7, 1], outD = [0.0095, 0.024], K0 = -3;
  const jawW = (s: number, up: boolean) => up ? 0.36 * Math.pow(Math.abs(s), 10) : lerp(1, 0.36, Math.pow(Math.abs(s), 6));
  const mouthRaw = (s: number, up: boolean, k: number, e: Expr): { x: number; y: number; bulge: number } => {
    const m = H.mouth(e), a = Math.abs(s), sg = up ? 1 : -1, taper = Math.pow(Math.max(0, 1 - Math.pow(a, 3.4)), 0.6), full = m.full * (up ? 0.92 : 1.1) * taper;
    if (k < 0) { const q = H.lip(s, up, 0, 0, e); return { x: q[0] * (1 + k * 0.02), y: q[1] + sg * (-k * 0.0045 - 0.0012) * (1 - Math.pow(a, 2.4)), bulge: full * 0.42 + 0.004 * taper + k * 0.0125 - (k === K0 ? 0.012 : 0) }; }
    if (k < lipT.length) { const t = lipT[k], t0 = 0.46, b = t < t0 ? 1 - 0.55 * ((t0 - t) / t0) ** 2 : 1 - ((t - t0) / (1 - t0)) ** 2, q = H.lip(s, up, t, 0, e); const lap = k === 0 && up ? F.lipSeal * taper : 0; return { x: q[0], y: q[1] - lap, bulge: full * b + (t === 1 ? 0.0016 * taper : 0) + lap }; }
    const q = H.lip(s, up, 1, outD[k - lipT.length], e); return { x: q[0], y: q[1], bulge: 0 };
  };
  const mr: number[][] = [], rows = lipT.length + outD.length;
  for (let k = K0; k < rows; k++) { const row: number[] = [];
    for (let j = 0; j < JM; j++) { const tt = j / JM * 2, up = tt <= 1, w = up ? tt : 2 - tt, s = lerp(Math.cos(w * Math.PI), 1 - 2 * w, 0.42), corner = j === 0 || j === JM / 2;
      const N = mouthRaw(s, up, k, REST), Nk = k < 0 ? mouthRaw(s, up, 0, REST) : N, [ph, vv] = H.inv(Nk.x, Nk.y), zp = H.skinZ(Nk.x, Nk.y), wj = corner ? 0.36 : jawW(s, up);
      const last = k === rows - 1, fn = (e: Expr): V3 => { const q = mouthRaw(s, up, k, e), m = H.mouth(e), a = Math.abs(s); let p: V3 = [q.x, q.y, zp + q.bulge + m.back * a * a];
        if (k >= lipT.length) { const f = H.express([N.x, N.y, zp], e, corner ? 0 : up ? 1 : -1); if (last) return f; p = H.jawMove(p, wj, e); return [lerp(p[0], f[0], 0.4), lerp(p[1], f[1], 0.4), lerp(p[2], f[2], 0.4)]; }
        return H.jawMove(p, wj, e); };
      const id = k < -1 ? add(fn, SWATCH.lipWall[0], SWATCH.lipWall[1], 1) : add(fn, texU(ph), texV(vv), 1); row.push(id); if (k <= 1) dim.set(id, k === 1 ? 0.88 : k === 0 ? 0.34 : 0.22); if (k <= 0) (k === 0 ? edgeIds : wallIds).push(id); if (last) pushD(id, ph, vv); }
    mr.push(row); }
  for (let k = 0; k < mr.length - 1; k++) for (let j = 0; j < JM; j++) { const a = mr[k][j], b = mr[k][(j + 1) % JM], c = mr[k + 1][(j + 1) % JM], d = mr[k + 1][j]; idx.push(a, d, c, a, c, b); }
  // mouth bag: the inner lip ring carried back into a closed dark pocket, so an open mouth never shows a gap
  { const zC = H.skinZ(0, F.mouthY) - 0.2, base = mr[0], up = Math.round(JM / 4), lo = Math.round(JM * 0.75), mid = (e: Expr): V3 => { const a = gen[base[up]](e), b = gen[base[lo]](e); return [0, (a[1] + b[1]) / 2, zC - 0.02]; };
    const back = base.map(id => { const q = add(e => { const p = gen[id](e), m = mid(e); return [p[0] * 0.9, lerp(m[1], p[1], 0.85), zC]; }, SWATCH.lipWall[0], SWATCH.lipWall[1], 1); dim.set(q, 0.02); wallIds.push(q); return q; }), tip = add(mid, SWATCH.lipWall[0], SWATCH.lipWall[1], 1); dim.set(tip, 0.02); wallIds.push(tip);
    for (let j = 0; j < JM; j++) { const j1 = (j + 1) % JM; idx.push(back[j], base[j], base[j1], back[j], base[j1], back[j1], tip, back[j], back[j1]); } for (const id of base) dim.set(id, 0.1); }
  { const poly: { x: number; y: number }[] = []; for (const id of mr[mr.length - 1]) { const i = dv.lastIndexOf(id); poly.push({ x: dx[i], y: dy[i] }); } holes.push(poly); }

  // ---- graded fill ----
  const inside = (P: { x: number; y: number }[], x: number, y: number) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i].y > y !== P[j].y > y && x < ((P[j].x - P[i].x) * (y - P[i].y)) / (P[j].y - P[i].y) + P[i].x) c = !c; return c; };
  const near = (P: { x: number; y: number }[], x: number, y: number, r: number) => { for (const q of P) if ((q.x - x) ** 2 + (q.y - y) ** 2 < r * r) return true; return false; };
  const encroach = (P: { x: number; y: number }[], x: number, y: number) => { for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const mx = (P[i].x + P[j].x) / 2, my = (P[i].y + P[j].y) / 2, r = ((P[i].x - P[j].x) ** 2 + (P[i].y - P[j].y) ** 2) * 0.3; if ((mx - x) ** 2 + (my - y) ** 2 < r) return true; } return false; };
  const boxes = holes.map(P => ({ P, x0: Math.min(...P.map(p => p.x)) - 0.03, x1: Math.max(...P.map(p => p.x)) + 0.03, y0: Math.min(...P.map(p => p.y)) - 0.03, y1: Math.max(...P.map(p => p.y)) + 0.03 }));
  const size = (p: V3): number => { const ax = Math.abs(p[0]), y = p[1]; if (p[2] < -0.02) return lerp(0.052, o.scalp, smooth(0, -0.1, p[2])) * S;
    const dn = Math.hypot(Math.max(0, ax - F.alarW) * 1, Math.max(0, y - F.nasionY, F.noseY - 0.012 - y)), dm = Math.hypot(Math.max(0, ax - F.mouthW), Math.max(0, Math.abs(y - F.mouthY) - 0.05)), de = Math.hypot(Math.max(0, Math.abs(ax - F.eyeX) - F.eyeW), Math.max(0, Math.abs(y - F.eyeY) - 0.05));
    let h = Math.min(0.0128 + dn * 0.17, 0.018 + dm * 0.17, 0.0175 + de * 0.18, 0.052); if (y > F.browY + 0.05) h = Math.max(h, lerp(0.026, Math.min(o.scalp, 0.055), smooth(F.browY + 0.05, F.browY + 0.22, y))); return h * S; };
  const vs: number[] = []; for (let v = 0; v < 1 - 1e-6;) { vs.push(v); let h = 0.06; for (const ph of [0, 0.16, 0.3, 0.45, 0.75]) h = Math.min(h, size(H.base(ph, v)) * 0.86); const a = H.base(0, v), b = H.base(0, Math.min(1, v + 0.01)), g = Math.hypot(b[1] - a[1], b[2] - a[2]) / 0.01; v += clamp(h / Math.max(g, 0.6), 0.004, 0.05); }
  { const k = 1 / (vs[vs.length - 1] + (vs[vs.length - 1] - vs[vs.length - 2])); for (let i = 0; i < vs.length; i++) vs[i] *= k; }
  const skinV = (phi: number, v: number, z: number) => { const id = add(e => H.express(memo(phi, v), e), texU(phi), texV(v), v); if (Math.abs(phi) < Math.PI - 1e-6) pushD(id, phi, v); else pushD(id, phi, v); return id; };
  const cache = new Map<number, V3>(); const memo = (phi: number, v: number): V3 => { const k = Math.round((phi + 4) * 1e5) * 1e6 + Math.round(v * 1e5); let q = cache.get(k); if (!q) { q = H.surf(phi, v); cache.set(k, q); } return q; };
  vs.forEach((v, r) => {
    const ps: number[] = []; let phi = r % 2 ? -1 : 0; const rowGap = r + 1 < vs.length ? (vs[r + 1] - v) * 1.3 : 0.05;
    if (phi === 0) ps.push(0); else { const p = H.base(0, v), rad = Math.hypot(p[0], p[2]); phi = size(p) / Math.max(rad, 0.02) / 2; ps.push(phi); }
    while (phi < Math.PI) { const p = H.base(phi, v), rad = Math.max(0.015, Math.hypot(p[0], p[2] + 0.02)), sp = size(p); phi += Math.min(sp / rad, 0.7); ps.push(phi); }
    const k = Math.PI / ps[ps.length - 1], warp = (q: number) => q * lerp(1, k, smooth(0.8, Math.PI, q));
    for (let i = 0; i < ps.length; i++) { const q = i === ps.length - 1 ? Math.PI : warp(ps[i]), p = H.base(q, v), sp = size(p), ratio = sp * 0.86 / Math.max(rowGap, 1e-4), m = ratio > 3.6 ? 4 : ratio > 1.9 ? 2 : 1;
      if (m > 1 && r % m !== 0 && r > 1 && r < vs.length - 3 && !(q === Math.PI && r % 2 === 0)) continue;
      for (const sg of q === 0 ? [1] : [1, -1]) { const d = dom(sg * q, v); let bad = false; for (const b of boxes) if (d[0] > b.x0 && d[0] < b.x1 && d[1] > b.y0 && d[1] < b.y1 && (inside(b.P, d[0], d[1]) || near(b.P, d[0], d[1], sp * 0.62) || encroach(b.P, d[0], d[1]))) { bad = true; break; }
        if (!bad) { const id = skinV(sg * q, v, p[2]); if (q === Math.PI) { if (sg < 0) weldPairs.push([id, id - 1]); } } } }
  });
  const pole0 = gen.length; for (let i = 0; i <= 10; i++) { const phi = lerp(-Math.PI, Math.PI, i / 10); add(() => [0, 1, -0.035], texU(phi), texV(1), 1); pushD(pole0 + i, phi, 1); if (i) weldPairs.push([pole0 + i, pole0]); }
  // coherent insertion order + tiny jitter against cocircular ties
  const order = dv.map((_, i) => i).sort((a, b) => { const ra = Math.floor(dy[a] * 24), rb = Math.floor(dy[b] * 24); return ra - rb || (ra % 2 ? dx[b] - dx[a] : dx[a] - dx[b]); });
  const X = order.map((i, k) => dx[i] + ((k * 7919) % 101) * 1e-8), Y = order.map((i, k) => dy[i] + ((k * 104729) % 103) * 1e-8), T = delaunay(X, Y), gone = new Int8Array(dv.length).fill(-1), off = (i: number) => { if (gone[i] < 0) gone[i] = o.hidden!(dx[i] / 0.4, dy[i] / 1.38) ? 1 : 0; return gone[i] === 1; };
  for (let i = 0; i < T.length; i += 3) { const a = order[T[i]], b = order[T[i + 1]], c = order[T[i + 2]], cx = (dx[a] + dx[b] + dx[c]) / 3, cy = (dy[a] + dy[b] + dy[c]) / 3; if (holes.some(P => inside(P, cx, cy))) continue;
    const top = (q: number) => (dv[q] >= pole0 ? 1 : 0); if (top(a) + top(b) + top(c) > 1) continue; if (o.hidden && off(a) && off(b) && off(c)) continue; idx.push(dv[a], dv[b], dv[c]); }

  // ---- ears ----
  const earFrom = gen.length;
  const OUT: [number, number][] = [[-0.34, 0.02], [-0.33, 0.45], [-0.14, 0.84], [0.2, 1.0], [0.54, 0.84], [0.68, 0.44], [0.6, -0.02], [0.42, -0.42], [0.27, -0.8], [0.02, -1.0], [-0.24, -0.84], [-0.33, -0.4]];
  const outline = (t: number): [number, number] => { const n = OUT.length, f = t * n, i = Math.floor(f), u = f - i, P = (k: number) => OUT[((i + k) % n + n) % n], q = (c: 0 | 1) => { const a = P(-1)[c], b = P(0)[c], d = P(1)[c], e = P(2)[c]; return 0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u * u * u); }; const r: [number, number] = [q(0), q(1)]; if (r[1] < -0.4) r[1] = lerp(-0.4, r[1], F.earLobe); return r; };
  const JA = S > 1.2 ? 13 : 21, RHO = S > 1.2 ? [0, 0.4, 0.62, 0.84, 1] : [0, 0.24, 0.42, 0.56, 0.67, 0.78, 0.9, 1];
  const relief = (a: number, b: number, rho: number, t: number) => { // t: 0 front, .25 up, .5 back, .75 down (outline index / 12)
    const lobe = smooth(-0.5, -0.8, b), rim = smooth(0.02, 0.12, t) * (1 - smooth(0.6, 0.72, t));
    return 0.13 * gauss(rho - 0.92, 0.1) * rim - 0.05 * gauss(rho - 0.75, 0.09) * rim + 0.085 * gauss(rho - 0.56, 0.12) * smooth(0.14, 0.3, t) * (1 - smooth(0.62, 0.74, t)) - 0.17 * gauss2(a - 0.06, b + 0.12, 0.24, 0.33) * (1 - lobe) + 0.16 * gauss2(a + 0.25, b + 0.08, 0.1, 0.16) + 0.08 * gauss2(a - 0.14, b + 0.5, 0.12, 0.09) + 0.07 * gauss2(a + 0.16, b - 0.2, 0.16, 0.07) + 0.05 * lobe * gauss2(a - 0.02, b + 0.8, 0.3, 0.25);
  };
  for (const side of [1, -1]) {
    const place = (a: number, b: number, h: number) => H.earPoint(side, a, b, h);
    const start = gen.length, ringIds: number[][] = [];
    const ringPts = [...RHO.map(r => ({ r, back: 0 })), { r: 0.95, back: 0.13 }, { r: 0.55, back: 0.5 }];
    for (const { r, back } of ringPts) { const row: number[] = []; for (let j = 0; j < JA; j++) { const t = j / JA, O = outline(t), a = lerp(0.03, O[0], r), b = lerp(-0.12, O[1], r); let h = relief(a, b, r, t); if (back) h = relief(O[0], O[1], 1, t) - back * (1 - 0.3 * smooth(-0.6, -0.9, b)); const p = place(a, b, h); { const w = smooth(0.62, 0.9, r) * smooth(-0.12, -0.3, a) * (1 - smooth(0.6, 0.95, b)); if (w > 0) p[0] = lerp(p[0], side * (H.sideX(p[1], p[2]) - 0.02), w); }
      row.push(add(() => p, EAR_UV.x0 + EAR_UV.w * clamp((a + 0.4) / 1.15), EAR_UV.y0 + EAR_UV.h * clamp((b + 1.02) / 2.04), 1)); } ringIds.push(row); }
    for (let k = 0; k < ringIds.length - 1; k++) for (let j = 0; j < JA; j++) { const a = ringIds[k][j], b = ringIds[k][(j + 1) % JA], c = ringIds[k + 1][(j + 1) % JA], d = ringIds[k + 1][j]; side > 0 ? idx.push(a, c, d, a, b, c) : idx.push(a, d, c, a, c, b); }
    for (let j = 1; j < JA; j++) weldPairs.push([ringIds[0][j], ringIds[0][0]]); void start;
  }

  const count = gen.length, weld = new Int32Array(count).map((_, i) => i); for (const [a, b] of weldPairs) weld[a] = weld[b];
  const tris = new Uint32Array(idx), kind = new Uint8Array(count); for (const i of edgeIds) kind[i] = 1; for (const i of wallIds) kind[i] = 2;
  const normals = (p: Float32Array): Float32Array => {
    const n = new Float32Array(count * 3);
    for (let i = 0; i < tris.length; i += 3) { const a = tris[i] * 3, b = tris[i + 1] * 3, c = tris[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-12) continue; const w = 1 / Math.sqrt(l);
      const wall = kind[tris[i]] === 2 || kind[tris[i + 1]] === 2 || kind[tris[i + 2]] === 2;
      for (const q of [tris[i], tris[i + 1], tris[i + 2]]) { if (wall && kind[q] === 1) continue; const k = weld[q] * 3; n[k] += nx * w; n[k + 1] += ny * w; n[k + 2] += nz * w; } }
    for (let i = 0; i < count; i++) { const k = weld[i] * 3, l = Math.sqrt(n[k] * n[k] + n[k + 1] * n[k + 1] + n[k + 2] * n[k + 2]) || 1; if (weld[i] === i) { n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; } }
    for (let i = 0; i < count; i++) if (weld[i] !== i) for (let j = 0; j < 3; j++) n[i * 3 + j] = n[weld[i] * 3 + j];
    for (const i of wallIds) { n[i * 3] = n[i * 3 + 1] = 0; n[i * 3 + 2] = 1; }                       // facing front: no rim light inside the lips and lids
    // the neck base leans its normals up like the chest it sinks into, so the join shades as one surface
    for (let i = 0; i < count; i++) if (neckV[i] < 0.2) { const k = 0.7 * (1 - smooth(0.03, 0.18, neckV[i])), j = i * 3, y = n[j + 1] + k, l = Math.sqrt(n[j] * n[j] + y * y + n[j + 2] * n[j + 2]) || 1; n[j] /= l; n[j + 1] = y / l; n[j + 2] /= l; }
    return n;
  };
  const positions = (e: Expr) => { const p = new Float32Array(count * 3); for (let i = 0; i < count; i++) { const q = gen[i](e); p[i * 3] = q[0]; p[i * 3 + 1] = q[1]; p[i * 3 + 2] = q[2]; } return p; };
  // cavity: umbrella Laplacian against the normal, smoothed once
  const P0 = positions(REST), N0 = normals(P0), acc = new Float32Array(count * 4);
  for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k++) { const a = tris[i + k], b = tris[i + ((k + 1) % 3)]; for (const [s, t] of [[a, b], [b, a]]) { acc[s * 4] += P0[t * 3] - P0[s * 3]; acc[s * 4 + 1] += P0[t * 3 + 1] - P0[s * 3 + 1]; acc[s * 4 + 2] += P0[t * 3 + 2] - P0[s * 3 + 2]; acc[s * 4 + 3]++; } }
  let cav = new Float32Array(count); for (let i = 0; i < count; i++) { const w = acc[i * 4 + 3] || 1; cav[i] = (acc[i * 4] * N0[i * 3] + acc[i * 4 + 1] * N0[i * 3 + 1] + acc[i * 4 + 2] * N0[i * 3 + 2]) / w; }
  for (let it = 0; it < 2; it++) { const s = new Float32Array(count), w = new Float32Array(count); for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k++) { const a = tris[i + k], b = tris[i + ((k + 1) % 3)]; s[a] += cav[b]; s[b] += cav[a]; w[a]++; w[b]++; } const nx = new Float32Array(count); for (let i = 0; i < count; i++) nx[i] = lerp(cav[i], s[i] / (w[i] || 1), 0.5); cav = nx; }
  const ao = new Float32Array(count); for (let i = 0; i < count; i++) ao[i] = dim.has(i) ? dim.get(i)! : i >= earFrom ? 1.04 - clamp(cav[i] * 40 / S, -0.06, 0.2) : 1 - clamp(cav[i] * 95 / S, -0.12, 0.42) * smooth(0.1, 0.2, neckV[i]);
  return { count, idx, uv, ao, weld, positions, normals, neckV: new Float32Array(neckV) };
}
