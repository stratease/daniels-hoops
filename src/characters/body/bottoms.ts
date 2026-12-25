// Shorts, joggers, leggings and skirts. Pants: hip rings split into two leg tubes through a shared crotch strip.
import { bandProf, dark, FAB, patch, PLAIN, profile, RECT, type Ctx, type EdgeV } from './cloth';
import { Sheet, type VD } from './mesh';
import { legPoint } from './limbs';
import { applyBumps, surf } from './physique';
import { hemPivot, SWAP } from './skeleton';
import { looseRing } from './torso';
import { clamp, gauss, hermite, len, lerp, noise, norm, smax, sstep, sub, TAU, type RGB, type V3 } from './util';

export interface PantSpec {
  waistV: number; crotchV: number; end: number; ease: number; legEase: number; endEase: number; fold: number; layer: number; wr: number; col?: RGB; rect?: boolean; plain?: [number, number];
  cuff?: 'hem' | 'elastic' | 'rib'; hemTh?: number; seed?: number; stack?: number; skinTight?: boolean; from?: number; /** Ankle width of loose legs relative to the thigh. */ taper?: number; /** Share of the leg ease that loose shorts already have at the hip. */ slim?: number; cover?: number; cuffD?: (d: VD) => VD;
}
export interface Pants { hip: Sheet; leg: Sheet; ss: number[]; nLeg: number; rad: (s: number, phi: number) => number; phiAt: (i: number) => number; sTop: number }

export function buildPants(c: Ctx, s0: PantSpec): Pants {
  const s = { ...s0, waistV: Math.min(s0.waistV, Math.max((s0.cover ?? c.cover) + 0.28, 0.07)) }; // higher up the shirt and its lining hide it, and a bent hip would only fold it out through them
  const { b, ph, q } = c, H = ph.H, seed = c.seed * 1.7 + (s.seed ?? 0); const st0 = s.skinTight, nu = q > 0.8 ? (st0 ? 28 : 36) : q > 0.55 ? 28 : 20, h = nu / 2, nc = q > 0.8 ? 5 : 4, n = h + nc, A = 0.78;
  const loose = looseRing(c, { ease: s.ease, hemEase: s.ease * 1.3, hang: s.skinTight ? 0.97 : 0.992, hemV: s.crotchV }), tight = looseRing(c, { ease: -0.007, hemEase: -0.007, hang: 0.9, hemV: s.crotchV }); b.weigh = c.w.lower; if (s.end < 1.2 && !s.skinTight) c.w.kneeGrip(0.12, 0.6); const m0 = b.mark();
  // what a shirt covers is drawn in close to the body, so the two layers never fight
  const cov = s.cover ?? c.cover, tmp: number[] = []; const ring = (V: number, out: number[]) => { loose(V, out); const k = sstep(cov - (s.end < 1.3 && !s.skinTight ? 0.26 : 0.12), cov - 0.02, V); if (k > 0) { tight(V, tmp); for (let i = 3; i < 6; i++) out[i] = lerp(out[i], tmp[i], k); } return out; };
  const bot = (th: number, V: number) => { const f = surf(ring, V, th); const p = applyBumps(ph, f.p, f.n, 0.85, 1.15); const d = (1 - sstep(cov - 0.12, cov - 0.02, V)) * s.fold * H * 0.006 * noise(Math.cos(th) * 2.2 + seed, Math.sin(th) * 2.2, V * 5) * sstep(s.waistV, s.waistV - 0.25, V); return [p[0] + f.n[0] * d, p[1], p[2] + f.n[2] * d] as V3; };
  const nh = q > 0.8 && !st0 ? 5 : 4, hipRows: number[][] = [], full: number[][] = []; const Vs: number[] = [];
  // only the left half is made here (front centre .. side .. back centre); the mirror shares the centre lines
  for (let j = 0; j <= nh; j++) { const V = lerp(s.waistV, s.crotchV, j / nh); Vs.push(V); const r: number[] = []; for (let i = 0; i <= h; i++) { const p = bot((i / nu) * TAU, V); if (i === 0 || i === h) p[0] = 0; r.push(b.pt(p)); } hipRows.push(r); }
  const last = hipRows[nh], F = b.P(last[0]), B = b.P(last[h]); const sag = 0.012 * H;
  const strip0: number[] = []; for (let k = 1; k < nc; k++) { const t = k / nc; strip0.push(b.pt([0, lerp(B[1], F[1], t) - sag * Math.sin(Math.PI * t), lerp(B[2], F[2], t)])); }
  const ring0 = [...last, ...strip0]; const phiAt = (i: number) => (i <= h ? -A + (i / h) * (Math.PI + 2 * A) : Math.PI + A + ((i - h) / nc) * (Math.PI - 2 * A));
  const sTop = (ph.hipY - F[1]) / ph.thLen, s1 = Math.min(sTop + 0.2, s.end - 0.05); const amp = s.fold * H * 0.0088; const stk = s.stack ?? 0;
  const rad = (x: number, phi: number) => { const t = clamp((x - sTop) / (s.end - sTop)); const e = lerp(s.legEase, s.endEase, s.cuff === 'elastic' ? sstep(0.55, 1, t) : t) * H * (s.end < 1.3 && !s.skinTight ? lerp(s.slim ?? 0.35, 1, sstep(0, 0.65, t)) : 1) * (s.skinTight ? 1 : 1 - (s.end < 1.3 ? 0.6 : 0.15) * clamp(Math.cos(phi)) + 0.12 * clamp(-Math.cos(phi))); const cs = Math.cos(phi), sn = Math.sin(phi);
    let r = ph.leg(x, phi); if (!s.skinTight) r = smax(r, ph.leg(Math.min(x, 0.5), phi) * lerp(1, s.taper ?? 0.8, clamp((x - 0.5) / 1.4)) * (s.cuff === 'elastic' ? lerp(1, 0.6, sstep(1.4, 2, x)) : 1), 0.02 * H);
    const vert = noise(cs * 2.1 + seed, sn * 2.1, x * 1.6) * (0.4 + 0.8 * t) + (0.45 - Math.abs(noise(cs * 2.9 - seed, sn * 2.9, x * 2.1 + 4))) * (0.4 + 0.7 * t); const horiz = noise(cs * 1.1 + 9, sn * 1.1 + seed, x * 9) * (gauss(x - 1.02, 0.2) * 0.6 + gauss(x - sTop - 0.12, 0.14)) * 0.8;
    const st = stk * (Math.sin(x * 46 + noise(cs * 1.4, sn * 1.4, x * 3) * 3.4) * 0.8 + 0.3) * sstep(s.end - 0.42, s.end - 0.12, x) * sstep(s.end, s.end - 0.05, x);
    return Math.max(ph.leg(x, phi) + 0.0025 * H, r + e + (vert + horiz) * amp + st * H * 0.008) * (s.cuff === 'elastic' ? lerp(1, 0.86, gauss(x - s.end, 0.035)) : 1); };
  const at = (x: number, phi: number): V3 => { const p = legPoint(c, x, phi, rad(x, phi)); const g = 0.004 * H; p[0] = p[0] < g * 4 ? g + (p[0] > 0 ? (p[0] / 4) * 0.75 : 0) + Math.max(0, 0) : p[0]; if (p[0] < g) p[0] = g; return p; };
  const N = q > 0.8 ? (st0 ? (s.end > 1.3 ? 11 : 8) : s.end > 1.3 ? 12 : 7) : q > 0.55 ? (s.end > 1.3 ? 11 : 7) : (s.end > 1.3 ? 8 : 5); const ss: number[] = []; for (let i = 0; i < N; i++) ss.push(lerp(s1, s.end, i / (N - 1)));
  c.w.oneLeg(Math.min(F[1], B[1]) - sag); const legRows: number[][] = [ring0]; const P0 = ring0.map(p => b.P(p)), P1 = P0.map((_, i) => at(s1, phiAt(i))), J = q > 0.8 ? 2 : 1;
  for (let k = 1; k <= J; k++) { const t = k / (J + 1); legRows.push(P0.map((p, i) => { const L = len(sub(P1[i], p)) * 0.9; const w = hermite(p, [0, -L, 0], P1[i], [P1[i][0] > P0[i][0] ? L * 0.1 : 0, -L, 0], t); if (w[0] < 0.004 * H * t) w[0] = 0.004 * H * t; return b.pt(w); })); }
  ss.forEach((x, j) => legRows.push(j === 0 ? P1.map(p => b.pt(p)) : P0.map((_, i) => b.pt(at(x, phiAt(i))))));

  // ---- texture: distance from the outer seam (index h/2), one shared panel for both legs
  const hs = h / 2; const arc = (r: number[], i: number) => { let d = 0; const step = i > hs ? 1 : -1; for (let k = hs; k !== i; k += step) d += len(sub(b.P(r[k]), b.P(r[k + step]))); return d * step; };
  const legArc = (r: number[]): Float32Array => { const o = new Float32Array(n + 1); for (let i = hs + 1; i < hs + n / 2 + 1 && i <= n; i++) o[i] = o[i - 1] + len(sub(b.P(r[i % n]), b.P(r[i - 1]))); for (let i = hs - 1; i >= 0; i--) o[i] = o[i + 1] - len(sub(b.P(r[i]), b.P(r[i + 1]))); return o; };
  const seam = hs + Math.floor(n / 2); // vertices past the inner seam continue from the front side
  const topY = b.P(hipRows[0][hs])[1]; let mu = 0, tot = 0; const col = s.col ?? [1, 1, 1], pl = s.plain ?? PLAIN; const R = s.rect === false ? null : RECT.leg;
  const lens: number[] = [topY - F[1]]; for (let j = 1; j < legRows.length; j++) { const a = b.P(legRows[j - 1][hs]), z = b.P(legRows[j][hs]); lens.push(lens[j - 1] + len(sub(a, z))); } tot = lens[lens.length - 1] + 0.004;
  const order: number[] = []; for (let k = 0; k <= n; k++) order.push((seam + k) % n); // starts at the inner seam, runs through the front
  const legU = legRows.map(r => { const u: number[] = new Array(n + 1); const c0 = order.indexOf(hs); u[c0] = 0; for (let k = c0 + 1; k <= n; k++) u[k] = u[k - 1] + len(sub(b.P(r[order[k]]), b.P(r[order[k - 1]]))); for (let k = c0 - 1; k >= 0; k--) u[k] = u[k + 1] - len(sub(b.P(r[order[k]]), b.P(r[order[k + 1]]))); mu = Math.max(mu, -u[0], u[n]); return u; }); void legArc;
  mu *= 1.01; if (R) c.regions.leg = { w: mu * 2, h: tot, top: topY, info: { hem: tot, crotch: topY - F[1] } };
  /** `cr`: how much the cloth bunches here, times the wrinkle strength. */
  const mk = (x: number, y: number, k: number, cr = 1): VD => ({ u: R ? R[0] + R[2] * clamp(x / (2 * mu) + 0.5, 0.004, 0.996) : pl[0], v: R ? R[1] + R[3] * clamp(y / tot, 0.004, 0.996) : pl[1], s: x, t: -y, layer: s.layer, wr: s.wr * cr, c: [col[0] * k, col[1] * k, col[2] * k] });
  const crease = legRows.map((_, j) => { const x = j > J ? ss[j - J - 1] : sTop; return 0.8 + 0.7 * gauss(x - sTop - 0.08, 0.16) + (s.end > 1.3 ? 0.95 * gauss(x - 1.02, 0.17) + 0.8 * gauss(x - s.end + 0.06, 0.14) : 0); });
  const hv = hipRows.map((r, j) => r.map((p, i) => b.vt(p, mk(arc(r, i), topY - b.P(p)[1] * 1, 0.9 + 0.1 * clamp(j / 2) - 0.2 * gauss(j - nh, 1.2) * gauss(Math.min(i, h - i), 1.6)))));
  const from = s.from ?? -1; if (from < 0) for (let j = 0; j < nh; j++) b.strip(hv[j + 1], hv[j]);
  const dat: VD[][] = []; const lv = legRows.map((r, j) => { const d = order.map((i, k) => { const phi = phiAt(i), inner = clamp(-Math.sin(phi)); return mk(legU[j][k], lens[j], clamp((1 - 0.45 * inner * sstep(6, 0, j)) * (0.95 + 0.1 * noise(Math.cos(phi) * 2.1 + seed, Math.sin(phi) * 2.1, j * 0.5))), crease[j]); }); dat.push(d); return d.map((x, k) => b.vt(r[order[k]], x)); });
  for (let j = 0; j + 1 < lv.length; j++) if (from < 0 || (j > J && ss[j - J] >= from)) b.strip(lv[j + 1], lv[j]);
  const e = legRows.length - 1, seg: EdgeV[] = order.map((i, k) => ({ p: legRows[e][i], q: legRows[e - 1][i], d: dat[e][k] })); const th = (s.hemTh ?? 0.0035) * H; const depth = Math.min(0.07 * H, (s.end - sTop) * ph.thLen * 0.4);
  if (s.cuff === 'elastic' || s.cuff === 'rib') { profile(b, [seg], bandProf(0.002 * H, 0.024 * H, th * 0.8), { up: false, start: true, d: s.cuffD ?? (d => ({ ...d, layer: FAB.rib })) }); }
  else if (s.skinTight) profile(b, [seg], [[0.0008 * H, -th * 0.4, 0.8], [-0.01 * H, -th * 0.9, 0.3]], { up: false });
  else { // the lining is a copy of the shell with the shell's own weights, so it can never come out through it; at the top it shuts onto the bare leg
    const [lip] = profile(b, [seg], [[th * 0.55, -th * 0.35, 0.92], [th * 0.25, -th * 1.1, 0.5]], { up: false, stick: true }), rows = [lip[lip.length - 1]], up = s.end > 1.3 ? 1 : 2; void depth;
    for (let k = 1; k <= up; k++) { const r = legRows[e - k], x = ss[ss.length - 1 - k]; rows.push(order.map((i, m) => { const p = b.P(r[i]), a = legPoint(c, x, 0, 0), dx = p[0] - a[0], dz = p[2] - a[2], l = Math.hypot(dx, dz) || 1, f = Math.max(0.3, 1 - Math.min(th * 1.3, (l - ph.leg(x, phiAt(i))) * 0.6) / l); return b.vt(b.ptOn([a[0] + dx * f, p[1], a[2] + dz * f], [r[i]], [1]), dark(dat[e - k][m], k === up ? 0.16 : 0.24)); })); }
    c.w.kneeGrip(1, 1); const x = ss[ss.length - 1 - up] - 0.03; c.shut = x; rows.push(order.map((i, m) => { const phi = phiAt(i); return b.vt(b.pt(legPoint(c, x, phi, ph.leg(x, phi) - 0.002)), dark(dat[e - up][m], 0.08)); })); for (let k = 0; k + 1 < rows.length; k++) b.strip(rows[k + 1], rows[k]); }
  c.w.kneeGrip(1, 1); c.w.oneLeg(-1e9); if (from < 0) for (const x of [0.15, 0.3, 0.45]) for (const f of [-0.6, 0, 0.6]) c.hem.clear = Math.max(c.hem.clear, rad(x, f) + 0.004 * H); // whatever hangs over these legs has to clear them
  // the middle line belongs to both halves: one set of points there, or rounding of the weights opens a crack
  const dp = b.np - m0.p, v1 = b.nv, mid = new Set([...hipRows.flatMap(r => [r[0], r[h]]), ...strip0]); b.mirror(m0, SWAP); for (let i = v1; i < b.nv; i++) if (mid.has(b.vp[i] - dp)) b.vp[i] -= dp; weldMid(c, m0.p, s.fold > 0 && !s.skinTight ? amp : 0, seed);
  return { hip: new Sheet(b, [...hipRows].reverse(), false), leg: new Sheet(b, [...legRows].reverse().map(r => r), true), ss, nLeg: n, rad, phiAt, sTop };
}
/** After mirroring, folds on the right side get their own character so the pair does not look stamped. */
function weldMid(c: Ctx, from: number, amp: number, seed: number) {
  const { b } = c; const np = b.np, half = from + (np - from) / 2; if (!amp) return; const H = c.ph.H, cx = c.bind.J.shinL[0];
  for (let i = half; i < np; i++) { const p = b.P(i); if (p[0] > -0.02 * H) continue; const dx = p[0] + cx, dz = p[2], l = Math.hypot(dx, dz) || 1; const d = amp * 0.55 * noise(p[0] / H * 26 + seed, p[1] / H * 9, p[2] / H * 26 + 5) * sstep(-0.02 * H, -0.05 * H, p[0]); b.setP(i, [p[0] + (dx / l) * Math.max(0, d), p[1], p[2] + (dz / l) * Math.max(0, d)]); }
}

export interface SkirtSpec { waistV: number; len: number; ease: number; flare: number; pleats: number; pleatDepth: number; layer: number; wr: number; fold: number; hemWave?: number; overlap?: boolean; thick?: number; col?: RGB }
/** Skirt or wrap hanging from the waist on the hem bones. Double-sided shell, so it is solid seen from below. */
export function buildSkirt(c: Ctx, s: SkirtSpec): Sheet {
  const { b, ph, q } = c, H = ph.H, r = c.hem; const nu = q > 0.8 ? (s.pleats ? 60 : 40) : q > 0.55 ? 34 : 24, nr = q > 0.8 ? 7 : 5; const loose = looseRing(c, { ease: s.ease, hemEase: s.ease, hang: 0.995, hemV: -0.2 }), tight = looseRing(c, { ease: -0.012, hemEase: -0.012, hang: 0.9, hemV: -0.2 }), tmp: number[] = [], cov = c.cover;
  const ring = (V: number, out: number[]) => { loose(V, out); const k = sstep(cov - 0.05, cov + 0.05, V); if (k > 0) { tight(V, tmp); for (let i = 3; i < 6; i++) out[i] = lerp(out[i], tmp[i], k); } return out; };
  const yTop = ph.hipY + s.waistV * ph.T, L = s.len * H, seed = c.seed; const base = c.w.hang(r, c.w.upper); b.weigh = base;
  const pos = (th0: number, t: number): V3 => { const th = th0 + Math.PI; const y = yTop - t * L, V = Math.max(ph.yToV(y), -0.12), f = surf(ring, V, th); let p = applyBumps(ph, f.p, f.n, 0.8, 1.25); const below = clamp((ph.hipY - 0.06 * ph.T - y) / L); const cv = 1 - sstep(cov - 0.05, cov + 0.05, ph.yToV(y)); const fl = 1 + s.flare * (cv * t * 0.35 + below);
    const pl = cv * (s.pleats ? (() => { const u = ((th / TAU) * s.pleats + 100) % 1; return (u < 0.72 ? u / 0.72 : (1 - u) / 0.28) * s.pleatDepth * H * (0.25 + 0.75 * t); })() : 0); const fo = cv * s.fold * H * 0.012 * noise(Math.cos(th) * 2.4 + seed, Math.sin(th) * 2.4, t * 0.8) * (0.2 + t);
    const n = norm([f.n[0], 0, f.n[2]]); p = [p[0] * fl + n[0] * (pl + fo), y - (s.hemWave ?? 0) * H * t * noise(th * 1.7 + seed, 2), (p[2] - r.z) * fl + r.z + n[2] * (pl + fo)]; return p; };
  const rows: number[][] = [], th0 = s.thick ?? 0.0035 * H; for (let j = 0; j < nr; j++) rows.push(Array.from({ length: nu }, (_, i) => b.pt(pos((i / nu) * TAU, Math.pow(j / (nr - 1), 0.9)))));
  const R = RECT.leg, bot = rows[nr - 1]; let circ = 0; for (let i = 0; i < nu; i++) circ += len(sub(b.P(bot[i]), b.P(bot[(i + 1) % nu]))); const halfC = circ / 2 * 1.01; c.regions.leg = { w: halfC * 2, h: L * 1.01, top: yTop, info: { hem: L } }; const col = s.col ?? [1, 1, 1];
  const mk = (i: number, j: number, k: number): VD => { const f = i / nu, x = f * 2 * halfC, t = Math.pow(j / (nr - 1), 0.9); const u = s.pleats ? ((i / nu) * s.pleats) % 1 : 0.5; const ao = (s.pleats ? (u > 0.7 || u < 0.05 ? 0.6 : 1) : 1) * k; return { u: R[0] + R[2] * (0.004 + 0.992 * f), v: R[1] + R[3] * (0.004 + 0.992 * t), s: x, t: -t * L, layer: s.layer, wr: s.wr, c: [col[0] * ao, col[1] * ao, col[2] * ao] }; };
  const v = rows.map((ro, j) => Array.from({ length: nu + 1 }, (_, i) => b.vt(ro[i % nu], mk(i, j, 1)))); for (let j = 0; j + 1 < nr; j++) b.strip(v[j + 1], v[j]);
  const inn = rows.map((ro, j) => Array.from({ length: nu }, (_, i) => { const p = b.P(ro[i]), n = norm([p[0], 0, p[2] - r.z]); return b.ptOn([p[0] - n[0] * th0, p[1] + (j === nr - 1 ? 0.0005 : 0), p[2] - n[2] * th0], [ro[i]], [1]); }));
  const iv = inn.map((ro, j) => Array.from({ length: nu + 1 }, (_, i) => b.vt(ro[i % nu], mk(i, j, lerp(0.22, 0.6, j / (nr - 1)))))); for (let j = 0; j + 1 < nr; j++) b.strip(iv[j], iv[j + 1]); b.strip(iv[nr - 1], v[nr - 1]);
  const sh = new Sheet(b, [...rows].reverse(), true); void hemPivot;
  const wT = 1 - Math.pow(clamp((yTop - (ph.hipY + (cov - 0.05) * ph.T)) / L), 1 / 0.9); // the flap ends where the blouse covers it
  if (s.overlap) patch(b, sh, (u, w) => [nu * (0.555 + 0.012 * Math.sin(w * 5) + u * 0.075 - 0.02 * w), (nr - 1) * (0.02 + w * (wT - 0.02))], 3, nr - 1, 0.004 * H, (u, w, e) => { const x = mk(nu * (0.555 + u * 0.075), (nr - 1) * (1 - w * wT), e ? 0.45 : 1); return x; }, 0.004 * H);
  return sh;
}
