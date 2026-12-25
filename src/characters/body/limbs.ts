// Hands, legs, socks and sneakers. Everything is built for the left side and mirrored by the caller.
import { cord, dark, dome, FAB, PLAIN, profile, RECT, TEAM, vd, type Ctx, type EdgeV } from './cloth';
import { Sheet, type VD } from './mesh';
import { BI, xf } from './skeleton';
import { add, clamp, cross, gauss, keyed, lerp, mix, mixc, noise, norm, sstep, sub, TAU, type RGB, type V3 } from './util';

export interface SkinTone { palm: RGB; nail: RGB; knuckle: number }

export function buildHand(c: Ctx, wrist: number[], tone: SkinTone) {
  const { sk: b, ph, q } = c, L = ph.b.handLen * ph.bd.hand, M = c.bind.M.handL, sx = ph.bd.sex, chub = sx === 'b' ? 1.28 : sx === 't' ? 1.2 : sx === 'c' ? 1.02 : sx === 'f' ? 0.96 : 1.08;
  const w3 = (p: V3) => xf(M, p[0] * L, p[1] * L, p[2] * L); const n = wrist.length;
  let fw = 0, tw = 0; b.weigh = (_x, _y, _z, W) => { W[BI.fingersL] = fw; W[BI.thumbL] = tw; W[BI.handL] = 1 - fw - tw; };
  const one: RGB = [1, 1, 1]; const V = (p: number, c: RGB, u = 0.75, v = 0.5): number => b.vt(p, { u, v, s: 0, t: 0, layer: 0, wr: 0, c });
  // palm: x along the hand, half thickness up/down, half width toward thumb / little finger
  const P = keyed([[0, 0.085, 0.085, 0.135, 0.135, 0], [0.12, 0.085 * chub, 0.088 * chub, 0.165, 0.158, 0.004], [0.28, 0.08 * chub, 0.1 * chub, 0.205, 0.195, 0.004], [0.42, 0.074 * chub, 0.088 * chub, 0.208, 0.205, 0], [0.5, 0.062 * chub, 0.066 * chub, 0.2, 0.198, -0.002], [0.555, 0.03, 0.035, 0.165, 0.165, -0.004]]);
  const o: number[] = []; const rings: number[][] = [wrist]; const xs = q > 0.8 ? [0.1, 0.2, 0.32, 0.43, 0.51, 0.55] : [0.14, 0.32, 0.47, 0.55]; const nz = (i: number) => (i / n) * TAU;
  for (const x of xs) { P(x, o); rings.push(Array.from({ length: n }, (_, i) => { const a = nz(i), cs = Math.cos(a), sn = Math.sin(a); const y = (cs > 0 ? o[0] : o[1]) * Math.sign(cs) * Math.pow(Math.abs(cs), 0.8), z = (sn > 0 ? o[2] : o[3]) * Math.sign(sn) * Math.pow(Math.abs(sn), 0.72);
    fw = sstep(0.47, 0.6, x) * 0.6; const kn = x > 0.4 && cs > 0 ? 0.008 * Math.cos((z / 0.2) * Math.PI * 3.6) : 0; return b.pt(w3([x - 0.9 * z * z * sstep(0.3, 0.55, x), y + o[4] + kn - (cs < 0 ? -0.012 * gauss(z, 0.09) * gauss(x - 0.27, 0.14) : 0), z])); })); }
  fw = 0; const colr = (i: number, x: number): RGB => { const cs = Math.cos(nz(i)); return mixc([1, 1, 1], tone.palm, sstep(0.05, -0.55, cs) * sstep(-0.02, 0.1, x)); };
  const rv = rings.map((r, j) => Array.from({ length: n + 1 }, (_, k) => { const i = (n / 2 + k) % n; return V(r[i], colr(i, j ? xs[j - 1] : 0)); }));
  for (let j = 0; j + 1 < rv.length; j++) b.strip(rv[j], rv[j + 1]);
  fw = 0.6; b.fan(rv[rv.length - 1], V(b.pt(w3([0.556, 0, 0])), one)); fw = 0;
  const S = q > 0.55 ? 6 : 4;
  const digit = (pts: V3[], radii: number[], up: V3, wt: (t: number) => void, nailR: boolean) => {
    // rings along a rounded polyline
    const seg: { p: V3; d: V3; r: number; t: number }[] = []; const total = pts.length - 1; const samp = q > 0.8 ? [0, 0.5, 0.94, 1.12, 1.9, 2.1, 2.8] : q > 0.55 ? [0, 1, 2, 2.75] : [0, 1.4, 2.7];
    for (const s of samp) { const t = Math.min(s, total - 0.001), i = Math.floor(t), f = t - i; const p = mix(pts[i], pts[i + 1], f); const d0 = norm(sub(pts[i + 1], pts[i])), dn = i + 2 < pts.length ? norm(sub(pts[i + 2], pts[i + 1])) : d0, dp = i > 0 ? norm(sub(pts[i], pts[i - 1])) : d0;
      const d = norm(f > 0.5 ? mix(d0, dn, (f - 0.5)) : mix(dp, d0, 0.5 + f)); const bul = 1 + 0.05 * (gauss(s - 1, 0.12) + gauss(s - 2, 0.12)); seg.push({ p, d, r: lerp(radii[i], radii[i + 1], f) * bul * (s > 2.7 ? 0.8 : 1), t: s }); }
    const rows = seg.map(sg => { wt(sg.t); const z = norm(cross(sg.d, up)), y = norm(cross(z, sg.d)); return Array.from({ length: S }, (_, k) => { const a = (k / S) * TAU; const cy = Math.cos(a), cz = Math.sin(a); return b.pt(w3(add(add(sg.p, y, cy * sg.r * (cy < 0 ? 1.06 : 0.94)), z, cz * sg.r))); }); });
    const vr = rows.map((r, j) => { const out: number[] = []; for (let k = 0; k <= S; k++) { const a = ((k % S) / S) * TAU, cy = Math.cos(a); let cc = mixc(one, tone.palm, sstep(0.1, -0.6, cy)); const kn = (gauss(seg[j].t - 1, 0.16) + gauss(seg[j].t - 2, 0.12)) * clamp(cy); cc = [cc[0] * (1 - kn * tone.knuckle), cc[1] * (1 - kn * tone.knuckle), cc[2] * (1 - kn * tone.knuckle)];
      if (nailR && cy > 0.65 && seg[j].t >= 2.4) cc = tone.nail; out.push(V(r[k % S], cc)); } return out; });
    for (let j = 0; j + 1 < vr.length; j++) b.strip(vr[j], vr[j + 1]);
    wt(3); const e = seg[seg.length - 1]; b.fan(vr[vr.length - 1], V(b.pt(w3(add(pts[total], e.d, radii[total] * 0.25))), mixc(one, tone.palm, 0.5)));
  };
  const F = sx === 'b' ? 0.88 : sx === 't' ? 0.92 : 1;
  const fing: [number, number, number, number, number, number][] = [[0.5, 0.15, 0.44, 0.053, 0.05, 1], [0.525, 0.05, 0.475, 0.055, 0.015, 0.9], [0.5, -0.05, 0.445, 0.052, -0.02, 1.05], [0.455, -0.146, 0.35, 0.046, -0.07, 1.25]];
  for (const [x0, z0, ln, r0, sp, cu] of fing) { const l = ln * F, a1 = 0.2 * cu, a2 = a1 + 0.42 * cu, a3 = a2 + 0.3 * cu, dir = (a: number): V3 => [Math.cos(a), -Math.sin(a), sp]; const r = r0 * chub; const base: V3 = [x0 - 0.04, 0.002, z0];
    const p1 = add(base, dir(a1), 0.04 + l * 0.43), p2 = add(p1, dir(a2), l * 0.3), p3 = add(p2, dir(a3), l * 0.27); digit([base, p1, p2, p3], [r * 0.98, r * 0.96, r * 0.88, r * 0.66], [0, 1, 0], t => { fw = sstep(-0.1, 0.45, t) * 0.4 + 0.6; tw = 0; }, true); }
  fw = 0; digit([[0.07, -0.028, 0.085], [0.215, -0.045, 0.2], [0.36, -0.075, 0.29], [0.49, -0.095, 0.335]], [0.085 * chub, 0.07 * chub, 0.06 * chub, 0.045 * chub], norm([-0.45, 0.72, 0.52]), t => { fw = 0; tw = sstep(0.35, 1.25, t); }, true);
}

// ------------------------------------------------------------------------------------------------ legs
/** Point on the leg at s (0..1 thigh, 1..2 shin). phi 0 front, PI/2 outer side. */
export function legPoint(c: Ctx, s: number, phi: number, r: number): V3 {
  const x = Math.sin(phi) * r, z = Math.cos(phi) * r, { ph, bind } = c;
  return mix(xf(bind.M.thighL, x, -s * ph.thLen, z), xf(bind.M.shinL, x, -(s - 1) * ph.shLen, z), sstep(0.92, 1.08, s));
}
export function buildSkinLeg(c: Ctx, from: number, to: number, shadeAt: number) {
  const { sk: b, ph, q } = c; b.weigh = c.w.lower; c.w.oneLeg(9); const n = q > 0.8 ? 16 : q > 0.55 ? 14 : 10; const all = q > 0.8 ? [0.4, 0.65, 0.85, 0.94, 1.04, 1.14, 1.28, 1.46, 1.68, 1.9, 2] : [0.4, 0.7, 0.88, 1, 1.12, 1.28, 1.5, 1.75, 2]; const ss = [from, ...all.filter(s => s > from + 0.03 && s < to - 0.03), to];
  const rows = ss.map(s => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; const cap = gauss(s - 0.97, 0.07) * clamp(Math.cos(a)) * 0.05 * ph.leg(1, 0); return b.pt(legPoint(c, s, a, ph.leg(s, a) + cap)); }));
  const v = rows.map((r, j) => Array.from({ length: n + 1 }, (_, k) => { const i = (n / 2 + k) % n, s = ss[j], cs = Math.cos((i / n) * TAU); const ao = clamp(0.45 + (s - shadeAt) * 2.4, 0.4, 1) * (1 - 0.1 * gauss(s - 1, 0.08) * (cs > 0 ? 1 : -0.3)); return b.vt(r[i], { u: 0.75, v: 0.5, s: 0, t: 0, layer: 0, wr: 0, c: [ao, ao, ao] }); }));
  for (let j = 0; j + 1 < v.length; j++) b.strip(v[j + 1], v[j]); c.w.oneLeg(-1e9);
}
export function buildSock(c: Ctx, top: number, col: RGB, o: { slouch?: number; stripe?: RGB } = {}) {
  const { b, ph, q } = c; b.weigh = c.w.lower; c.w.oneLeg(9); const n = q > 0.8 ? 16 : 10; const ss: number[] = []; const N = q > 0.8 ? 5 : 3; for (let i = 0; i <= N; i++) ss.push(lerp(2, top, i / N)); const th = 0.0028 * ph.H + 0.001;
  const rows = ss.map((s, j) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; const sl = (o.slouch ?? 0.4) * 0.0035 * ph.H * noise(Math.cos(a) * 1.5 + s * 9, Math.sin(a) * 1.5, 3) * (j < N - 1 ? 1 : 0); return b.pt(legPoint(c, s, a, ph.leg(s, a) + th + Math.max(-th * 0.5, sl))); }));
  const d = (i: number, j: number): VD => { const s = ss[j]; const st = o.stripe && j >= N - 1 ? o.stripe : col; const k = 0.8 + 0.2 * clamp((2 - s) * 4); return vd([st[0] * k, st[1] * k, st[2] * k], FAB.rib, 0.2, PLAIN, (i / n) * TAU * ph.leg(s, 0), -s * ph.shLen); };
  const v = rows.map((r, j) => Array.from({ length: n + 1 }, (_, i) => b.vt(r[i % n], d(i, j)))); for (let j = 0; j + 1 < v.length; j++) b.strip(v[j], v[j + 1]);
  const seg: EdgeV[] = Array.from({ length: n + 1 }, (_, i) => ({ p: rows[N][i % n], q: rows[N - 1][i % n], d: d(i, N) }));
  profile(b, [seg], [[-0.012 * ph.H, 0.0005, 0.8], [-0.012 * ph.H, th * 0.7, 0.95], [0, th * 0.7, 1], [th * 0.4, -th * 0.4, 0.8], [-0.004, -th * 1.4, 0.4]], { up: true, start: true, stick: true }); c.w.oneLeg(-1e9);
}

// ------------------------------------------------------------------------------------------------ sneakers
export interface ShoeSpec { base: RGB; sole: RGB; out: RGB; lace: RGB; lining: RGB; high: number; toe?: RGB; laceTeam?: boolean; tongue?: number }
/** Upper is one sheet from sole edge to collar, painted from the "shoe" atlas panel: u heel to toe (both sides mirrored), v sole to collar. */
export function buildShoe(c: Ctx, s: ShoeSpec) {
  const { b, ph, q } = c, H = ph.H, sx = ph.bd.sex, small = sx === 'b' || sx === 't'; const A = c.bind.J.footL, toeZ = c.bind.J.toeL[2] - A[2];
  const L = H * (small ? 0.172 : 0.176), z0 = A[2] - 0.05 * H, W = L * (sx === 'b' ? 0.225 : sx === 't' ? 0.21 : sx === 'f' ? 0.182 : 0.19), sole = L * (small ? 0.09 : 0.105), n = q > 0.8 ? 22 : q > 0.55 ? 18 : 12;
  const cx = A[0]; const colY = A[1] + H * (0.012 + 0.03 * s.high) + (small ? 0.004 : 0), rAn = ph.leg(1.95, 0);
  b.weigh = (x, y, z, w) => { const t = sstep(toeZ - 0.02 * H, toeZ + 0.022 * H, z - A[2]) * sstep(A[1] * 1.5, A[1] * 0.8, y); const sh = sstep(A[1] + 0.002 * H, A[1] + 0.06 * H, y) * 0.8; w[BI.toeL] = t; w[BI.shinL] = (1 - t) * sh; w[BI.footL] = (1 - t) * (1 - sh); };
  const width = keyed([[0, 0.78], [0.12, 0.8], [0.35, 0.76], [0.55, 0.9], [0.72, 1], [0.88, 0.96], [1, 0.9]]); const o1: number[] = [];
  /** Footprint: u 0 heel, 0.5 toe, outer side first. */
  const foot = (u: number, gr: number): V3 => { const a = u * TAU, out = u <= 0.5; let ze = 0.5 - 0.5 * Math.cos(a); ze = clamp(ze); const w = Math.pow(1 - Math.pow(Math.abs(2 * ze - 1), 2.7), 1 / 2.35) * width(ze, o1)[0] * W * (out ? 1.02 : 0.95 + 0.06 * sstep(0.5, 0.75, ze) - 0.07 * gauss(ze - 0.42, 0.15)); const bend = -0.028 * L * sstep(0.45, 1, ze);
    const nx = out ? 1 : -1; const e = 0.5 - Math.abs(ze - 0.5); return [cx + bend + nx * (w + gr * clamp(w / (0.4 * W))), 0, z0 + ze * L + (ze - 0.5) * 2 * gr * (e < 0.2 ? 1 : 1)]; };
  const spring = (z: number) => 0.05 * L * sstep(0.72, 1.05, (z - z0) / L) ** 1.3 + 0.012 * L * sstep(0.12, 0, (z - z0) / L);
  const D = (cc: RGB, layer: number, k = 1, at = PLAIN): VD => vd([cc[0] * k, cc[1] * k, cc[2] * k], layer, 0, at);
  const ringAt = (f: (u: number) => V3) => Array.from({ length: n }, (_, i) => b.pt(f(i / n))); const vring = (r: number[], d: (i: number) => VD) => Array.from({ length: n + 1 }, (_, i) => b.vt(r[i % n], d(i)));
  // columns run heel -> outer side -> toe: outward faces need rows stacked upward with columns reversed
  const S = (lo: number[], hi: number[]) => b.strip(hi, lo);
  // ---- sole unit: outsole, sculpted midsole with a groove
  const solePt = (gr: number, y: number, squash = 1) => (u: number): V3 => { const p = foot(u, gr); p[1] = y * (1 + 0.28 * sstep(0.35, 0, (p[2] - z0) / L)) * squash + spring(p[2]); return p; };
  const g = L * 0.013; const r0 = ringAt(solePt(-g * 1.2, 0)), r2 = ringAt(solePt(g * 0.9, sole * 0.3)), r3 = ringAt(solePt(g * 0.1, sole * 0.36)), r4 = ringAt(solePt(g * 1.25, sole * 0.44)), r5 = ringAt(solePt(g * 1.3, sole * 0.86)), r7 = ringAt(solePt(-g * 0.9, sole * 1.03));
  const O = (r: number[], k = 1) => vring(r, () => D(s.out, FAB.rubber, k)), Mi = (r: number[], k = 1) => vring(r, () => D(s.sole, FAB.rubber, k));
  const a0 = O(r0, 0.6), a2 = O(r2), a3 = O(r3, 0.55); S(a0, a2); S(a2, a3); const b3 = Mi(r3, 0.6), b4 = Mi(r4, 0.95), b5 = Mi(r5), b7 = Mi(r7, 0.6); S(b3, b4); S(b4, b5); S(b5, b7);
  { const mid: number[] = []; for (let i = 0; i <= n / 2; i++) { const p = mix(b.P(r0[i]), b.P(r0[(n - i) % n]), 0.5); mid.push(b.vt(b.pt([p[0], p[1] + 0.001, p[2]]), D(s.out, FAB.rubber, 0.55))); } for (let i = 0; i < n / 2; i++) { b.quad(a0[i], a0[i + 1], mid[i + 1], mid[i]); const x = n - i, y = n - i - 1; b.quad(a0[y], a0[x], mid[i], mid[i + 1]); } }
  // ---- upper
  const rows = q > 0.8 ? [0, 0.1, 0.23, 0.4, 0.58, 0.78, 1] : q > 0.55 ? [0, 0.14, 0.36, 0.64, 1] : [0, 0.16, 0.42, 0.72, 1]; const ax = cx, az = A[2] + 0.006 * H; const rw = rAn * 1.32 + 0.004 * H, rf = rAn * 1.5 + 0.004 * H, rb = rAn * 1.42 + 0.003 * H;
  const collar = (u: number): V3 => { const a = u * TAU, sn = Math.sin(a), cs = -Math.cos(a); const y = colY + (cs < 0 ? 0.012 * H * cs * cs * (1 + s.high) : 0.02 * H * cs * cs) - 0.012 * H * sn * sn * (1 - s.high * 0.6); return [ax + sn * rw, y, az + cs * (cs > 0 ? rf : rb) - (cs > 0 ? 0 : 0.002 * H)]; };
  const toeBox = L * (small ? 0.2 : 0.165);
  const up = (u: number, r: number): V3 => { const f = foot(u, -g * 0.5), e = collar(u); f[1] = sole * 0.95 * (1 + 0.28 * sstep(0.35, 0, (f[2] - z0) / L)) + spring(f[2]); const ze = (f[2] - z0) / L, toe = sstep(0.45, 0.95, ze), heel = sstep(0.4, 0.05, ze);
    const hz = lerp(lerp(Math.pow(r, 1.45), Math.pow(r, 1.12), toe), Math.pow(r, 1.0), heel); const side = 1 - Math.pow(1 - r, 1.9), box = Math.min(1, 1 - Math.pow(1 - clamp(r / 0.3), 2.4)); const yt = f[1] + toeBox * 0.62 * box * (1 - r) + (e[1] - f[1]) * (r * 0.42 + 0.58 * r ** 2.2);
    let y = lerp(lerp(f[1], e[1], side), yt, toe); y = lerp(y, lerp(f[1], e[1], r), heel); const x = lerp(f[0], e[0], hz), z = lerp(f[2], e[2], hz); const bul = Math.sin(Math.PI * clamp(r * 1.15)) * 0.012 * L * (1 - toe) + heel * 0.01 * L * Math.sin(Math.PI * clamp(r * 1.6)) - heel * 0.012 * L * gauss(r - 0.82, 0.14);
    const dx = f[0] - cx, dz = f[2] - (z0 + L * 0.45), l = Math.hypot(dx, dz) || 1; return [x + (dx / l) * bul, y, z + (dz / l) * bul]; };
  const pr = rows.map(r => ringAt(u => up(u, r))); const R = RECT.shoe; const uvd = (i: number, r: number): VD => { const u = i / n, m = u <= 0.5 ? u * 2 : 2 - u * 2; const k = 0.86 + 0.14 * clamp(r * 6); return { u: R[0] + R[2] * (0.012 + 0.976 * m), v: R[1] + R[3] * (0.985 - 0.97 * r), s: m * L * 1.2, t: r * L * 0.5, layer: FAB.leather, wr: 0.25, c: [k, k, k] }; };
  const vr = pr.map((r, j) => vring(r, i => uvd(i, rows[j]))); for (let j = 0; j + 1 < vr.length; j++) S(vr[j], vr[j + 1]);
  // padded collar rolling inside
  const pad = 0.0068 * H, inn = (k: number, dr: number, dy: number) => ringAt(u => { const p = collar(u), a = u * TAU, sn = Math.sin(a), cs = -Math.cos(a); void k; return [p[0] - sn * dr, p[1] + dy, p[2] - cs * dr]; });
  const c1 = vring(inn(1, pad * 0.35, pad * 0.75), () => D(s.lining, FAB.jersey, 1)), c0 = vring(pr[pr.length - 1], () => D(s.lining, FAB.jersey, 0.95)), c2 = vring(inn(2, pad * 1.3, pad * 0.2), () => D(s.lining, FAB.jersey, 0.6)), c3 = vring(inn(3, rAn * 0.75, -pad * 3), () => D(s.lining, FAB.jersey, 0.15)); S(c0, c1); S(c1, c2); S(c2, c3);
  // ---- tongue and laces
  const sheet = new Sheet(b, pr, true), at = (u: number, r: number) => { const f = r * (rows.length - 1); let j = 0; while (j < rows.length - 2 && rows[j + 1] <= r) j++; void f; const s1 = sheet.at(u * n, j + (r - rows[j]) / (rows[j + 1] - rows[j])); return { ...s1, n: [-s1.n[0], -s1.n[1], -s1.n[2]] as V3 }; };
  { // the tongue starts inside the throat and then lies against the sock, so the ankle never cuts through it
    const shoeW = b.weigh, W2 = new Float32Array(64), base = collar(0.5), yA = legPoint(c, 2, 0, 0)[1], yB = legPoint(c, 1.3, 0, 0)[1], P5 = [-0.72, -0.4, 0, 0.4, 0.72];
    b.weigh = (x, y, z, w) => { const t = sstep(base[1] - 0.004 * H, base[1] + 0.022 * H, y); shoeW(x, y, z, w); if (t <= 0) return; W2.fill(0); c.w.lower(x, y, z, W2); for (let i = 0; i < w.length; i++) w[i] = lerp(w[i], W2[i], t); };
    const tr: number[][] = [], tb: number[][] = []; for (const [h0, f] of [[-0.016, 0], [0.004, 0.35], [0.02, 0.8], [0.032, 1]]) { const h = h0 > 0 ? h0 * (s.tongue ?? 1) : h0; const y = base[1] + h * H, st = 2 - 0.7 * clamp((y - yA) / (yB - yA)); const rowAt = (d: number): number[] => P5.map(p => { const wd = p * (1 + 0.1 * f), e = collar(0.5 - wd / TAU), l = legPoint(c, st, wd, ph.leg(st, wd) + 0.0066 * H + 0.002 + 0.0035 * H * f); const q2 = mix([e[0], e[1] + h * H, e[2] - 0.003 * H], [l[0], y - 0.004 * H * p * p * 2, l[2]], sstep(0, 0.6, f)); return b.pt([q2[0], q2[1], q2[2] - d]); }); tr.push(rowAt(0)); tb.push(rowAt(0.0046 * H)); }
    b.weigh = shoeW; const cc = D(s.base, FAB.leather, 1), li = D(s.lining, FAB.jersey, 0.7); const F = tr.map((r, j) => r.map(p => b.vt(p, dark(cc, 0.75 + 0.25 * j / 3)))), B2 = tb.map(r => r.map(p => b.vt(p, li))); for (let j = 0; j < 3; j++) { b.strip(F[j], F[j + 1]); b.strip(B2[j + 1], B2[j]); for (const e of [0, 4]) { const x = b.vt(tr[j][e], cc), y = b.vt(tr[j + 1][e], cc), z = b.vt(tb[j + 1][e], cc), w = b.vt(tb[j][e], cc); e ? b.quad(x, w, z, y) : b.quad(x, y, z, w); } } b.strip(tr[3].map(p => b.vt(p, cc)), tb[3].map(p => b.vt(p, cc))); }
  const lc = s.lace, laceD = () => vd(lc, FAB.rib, 0, s.laceTeam ? TEAM : PLAIN); const nl = q > 0.8 ? 5 : q > 0.55 ? 4 : 3; const lr = L * 0.0125;
  for (let k = 0; k < nl; k++) { const r = lerp(0.52, 0.94, k / (nl - 1)), hw = lerp(0.052, 0.085, k / (nl - 1)); const m = q > 0.55 ? 5 : 4; const nodes = Array.from({ length: m }, (_, i) => { const x = (i / (m - 1)) * 2 - 1; return at(0.5 + x * hw, r + 0.018 * (k % 2 ? x : -x)); }); cord(b, nodes, lr * 1.25, 4, laceD, { flat: 0.5, lift: 1.1 }); if (q > 0.55) for (const e of [0, m - 1]) dome(b, nodes[e], lr * 1.5, lr * 0.75, 5, vd([0.12, 0.12, 0.13], FAB.metal)); }
  if (q > 0.55) for (const sd of [-1, 1]) { const a = at(0.5 + sd * 0.012, 0.97), nn = a.n, side: V3 = [sd, 0, 0]; const lp = (x: number, y: number, z: number) => ({ p: add(add(add(a.p, side, x * L), [0, -1, 0.55], y * L), nn, z * L), n: nn, src: a.src, k: a.k }); cord(b, [lp(0, 0, 0.012), lp(0.03, -0.005, 0.03), lp(0.062, 0.02, 0.022), lp(0.055, 0.05, 0.012), lp(0.02, 0.03, 0.014), lp(0, 0.005, 0.012)], lr, 4, laceD, { flat: 0.6 }); cord(b, [lp(0, 0, 0.014), lp(0.022, 0.035, 0.016), lp(0.03, 0.075, 0.008)], lr * 0.85, 4, laceD, { flat: 0.6 }); }
  void Math.max;
}
export { TEAM };
