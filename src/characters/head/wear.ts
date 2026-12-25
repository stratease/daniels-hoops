// Headwear and jewellery: satin bonnets, soft cap, gele, browline glasses, studs, hoops, chains.
import * as THREE from 'three';
import type { CharId, OutfitId } from '../../data/roster';
import { add, Buf, canvas, clamp, cross, dot, gauss, lerp, lin, len, mixc, noise3, norm, rng, smooth, sub, texture, type RGB, type V3 } from './kit';
import { HairKit, lineAt, scaleRGB, type Line, type Scalp } from './hair';
import type { Swing } from './styles';
import type { Head } from './sculpt';

export interface Wear { cloth?: { buf: Buf; map?: HTMLCanvasElement; roughness: number; repeat?: boolean }; metal?: Buf; cover?: Line; swings?: Swing[] }
/** Accessory palette: one texel column per material, read by map + roughness + metalness. */
export const METAL = { gold: 0, silver: 1, black: 2, stone: 3, yellow: 4, lens: 5 } as const;
export function metalTextures() {
  const px: [string, number, number][] = [['#e8b64a', 0.22, 1], ['#dfe3ea', 0.2, 1], ['#121114', 0.2, 0], ['#f4f8ff', 0.04, 0.35], ['#f0b820', 0.6, 0], ['#eef4fa', 0.05, 0]], [a, g] = canvas(8, 1), [b, h] = canvas(8, 1);
  px.forEach(([c, r, m], i) => { g.fillStyle = c; g.fillRect(i, 0, 1, 1); h.fillStyle = `rgb(0,${Math.round(r * 255)},${Math.round(m * 255)})`; h.fillRect(i, 0, 1, 1); });
  const map = texture(a), orm = texture(b, { srgb: false }); for (const t of [map, orm]) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; } return { map, orm };
}
const paintUV = (b: Buf, from: number, m: number) => { for (let i = from; i < b.count; i++) { b.uv[i * 2] = (m + 0.5) / 8; b.uv[i * 2 + 1] = 0.5; } };

interface Bonnet { lo: Line; bandH: (phi: number) => number; band: string; body: string; apex: V3; centre: V3; bulge: (phi: number, t: number) => number; folds: number; foldAmp: number; drop?: (phi: number, t: number) => number; seed: number; gloss: number; patch?: boolean }
/** Satin sheen for a gathered bag: fine pleats fanning from the band, long soft folds, crossed creases. Neutral grey, tinted by vertex colour. */
function satin(o: Bonnet, R: () => number): HTMLCanvasElement {
  const [cv, g] = canvas(512, 512), W = 512, top = 382; g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, W, W); g.lineCap = 'round';
  const fold = (x: number, y0: number, y1: number, w: number, bend: number, lite: boolean, a: number) => { for (const dx of [-W, 0, W]) { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, `rgba(${lite ? '255,255,255' : '70,30,10'},${a})`); gr.addColorStop(1, `rgba(${lite ? '255,255,255' : '70,30,10'},0)`); g.strokeStyle = gr; g.lineWidth = w; g.beginPath(); g.moveTo(x + dx, y0); g.quadraticCurveTo(x + dx + bend * 0.2, (y0 + y1) / 2, x + dx + bend, y1); g.stroke(); } };
  g.save(); g.beginPath(); g.rect(0, 0, W, top); g.clip(); g.filter = 'blur(2.4px)';
  for (let i = 0; i < 18; i++) { const x = R() * W, L = 120 + R() * 220; fold(x, top, top - L, 8 + R() * 12, (R() - 0.5) * 60, true, 0.55); fold(x + 9 + R() * 5, top, top - L * 0.9, 6 + R() * 8, (R() - 0.5) * 60, false, 0.13); }
  for (let i = 0; i < 10; i++) { const x = R() * W, y = 60 + R() * 220; fold(x, y, y - 20 - R() * 60, 7 + R() * 8, (R() - 0.5) * 190, i % 2 > 0, i % 2 ? 0.3 : 0.12); }
  g.filter = 'blur(0.9px)'; for (let i = 0; i < 120; i++) { const x = (i + R() * 0.7) / 120 * W, L = 18 + R() * R() * 95; fold(x, top + 2, top - L, 1.5 + R() * 2.4, (R() - 0.5) * 14, i % 2 > 0, i % 2 ? 0.5 : 0.3); } g.restore();
  // band: smooth with a stitched edge
  g.fillStyle = '#ececec'; g.fillRect(0, 386, W, 64); g.strokeStyle = 'rgba(60,50,45,0.28)'; g.lineWidth = 1.2; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(0, 398); g.lineTo(W, 398); g.stroke(); g.setLineDash([]);
  if (o.patch) { g.save(); g.translate(0, 448); g.scale(0.5, 0.5); g.fillStyle = '#141417'; g.fillRect(0, 0, 140, 128); g.lineJoin = 'miter';
    const P: [number, number][] = [[14, 18], [48, 18], [48, 30], [42, 30], [48, 66], [58, 30], [56, 18], [76, 18], [74, 30], [84, 66], [90, 30], [84, 30], [84, 18], [118, 18], [118, 30], [111, 30], [100, 98], [78, 98], [66, 58], [54, 98], [32, 98], [21, 30], [14, 30]];
    g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.lineWidth = 11; g.strokeStyle = '#f4f4f2'; g.stroke(); g.fillStyle = '#141417'; g.fill(); g.restore(); }
  return cv;
}
function bonnet(S: Scalp, o: Bonnet, q: number): Wear['cloth'] {
  const b = new Buf(), C = Math.round(64 * q), Rb = 4, Rt = Math.round(15 * q), bandC = lin(o.band), bodyC = lin(o.body), R = rng(o.seed);
  const vv = Array.from({ length: C + 1 }, (_, c) => { const phi = -Math.PI + (c / C) * Math.PI * 2, y0 = lineAt(o.lo, phi); return [phi, S.vAt(phi, y0), S.vAt(phi, Math.min(0.985, y0 + o.bandH(phi)))]; });
  const bandAt = (phi: number, v0: number, v1: number, t: number) => S.at(phi, lerp(v0, v1, t), 0.014 + 0.016 * Math.sin(Math.PI * clamp(t * 0.95 + 0.04)));
  const map = satin(o, R), U = (phi: number) => (phi / Math.PI) * 0.5 + 0.5;          // map: top 3/4 the gathered bag, below it the band and the patch
  b.grid(Rb, C, (r, c) => { const [phi, v0, v1] = vv[c]; return { p: r === 0 ? S.at(phi, v0, -0.004) : bandAt(phi, v0, v1, (r - 1) / (Rb - 1)), u: U(phi), v: 0.14 + 0.09 * (r / Rb), c: scaleRGB(bandC, r < 2 ? 0.72 : 1) }; }, { wrap: true });
  const aV = sub(o.apex, o.centre), aL = len(aV), aN = norm(aV);
  b.grid(Rt, C, (r, c) => { const [phi, v0, v1] = vv[c], B = bandAt(phi, v0, v1, 0.97), t = r / Rt, s = sub(B, o.centre), sL = len(s), sN = norm(s), an = Math.acos(clamp(dot(sN, aN), -1, 1)), sn = Math.sin(an) || 1, k = Math.pow(t, 0.92), w0 = Math.sin((1 - k) * an) / sn, w1 = Math.sin(k * an) / sn, d = norm([sN[0] * w0 + aN[0] * w1, sN[1] * w0 + aN[1] * w1, sN[2] * w0 + aN[2] * w1]);
    const cx = Math.sin(phi), cz = Math.cos(phi), n1 = noise3(cx * o.folds * 0.16 + t * cz, cz * o.folds * 0.16 - t * cx, t * 1.3 + o.seed), n2 = noise3(cx * o.folds * 0.34 + 7, cz * o.folds * 0.34, t * 2 + o.seed);
    const pleat = clamp((1 - Math.abs(n1) * 3.4) * 0.65 + (1 - Math.abs(n2) * 3) * 0.45, -1, 1), fall = smooth(0, 0.12, t) * (0.35 + 0.65 * Math.pow(1 - t, 0.7)), broad = noise3(d[0] * 2.6 + o.seed, d[1] * 2.6, d[2] * 2.6) * 0.045 * Math.sin(Math.PI * clamp(t * 1.1));
    const rad = lerp(sL, aL, k) + o.bulge(phi, t) * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t), 0.62)), 0.8) + o.foldAmp * pleat * fall + broad; const p = add(o.centre, d, r === 0 ? sL - 0.012 : rad); p[1] -= o.drop?.(phi, t) ?? 0;
    const ao = 1 - 0.3 * clamp(-pleat) * fall - 0.4 * (1 - smooth(0, 0.1, t)); return { p, u: U(phi), v: 0.255 + 0.74 * t, c: scaleRGB(bodyC, ao * (0.96 + 0.1 * clamp(pleat) * fall)) }; }, { wrap: true });
  if (o.patch) b.grid(5, 8, (r, c) => { const u = c / 8, t = r / 5, phi = lerp(-0.21, 0.21, u), y0 = lineAt(o.lo, phi), y = lerp(y0 + 0.012, y0 + 0.158, t), p = S.at(phi, S.vAt(phi, y), 0.036); return { p, u: lerp(8, 124, u) / 1024, v: lerp(20, 120, t) / 1024, c: [1, 1, 1] }; });
  return { buf: b, map, roughness: o.gloss };
}

function softCap(H: Head, S: Scalp, q: number): Wear['cloth'] {
  const k = new HairKit(H, 9, q), lo: Line = [[0, 0.79], [22, 0.782], [42, 0.735], [56, 0.655], [70, 0.565], [84, 0.5], [98, 0.45], [116, 0.38], [138, 0.29], [180, 0.23]], c = lin('#7f7b95'), dark = lin('#4b485c');
  const fold = (phi: number, y: number) => 0.012 * noise3(phi * 2.2, y * 7, 2) + 0.01 * Math.sin(y * 26 + phi * 2) * smooth(0.55, 0.7, y) * smooth(0.6, 2.2, Math.abs(phi));
  k.shell(lo, (p, y) => 0.03 + 0.034 * smooth(0.72, 0.97, y) + 0.022 * gauss(Math.abs(p) - 1.5, 0.7) * smooth(0.7, 0.95, y) + fold(p, y), (_p, _y, t) => scaleRGB(c, 0.9 + 0.1 * smooth(0, 0.3, t)), { cols: 46, rows: 13, uv: [18, 9], edge: 0.02, tile: true });
  // rolled dark edge
  const n = Math.round(56 * q); k.b.tube(Array.from({ length: n + 1 }, (_, i): V3 => { const phi = -Math.PI + (i / n) * Math.PI * 2; return S.at(phi, S.vAt(phi, lineAt(lo, phi)), 0.02); }), () => 0.0155, 6, { c: () => dark, vScale: 30 });
  const [cv, g] = canvas(64, 64); g.fillStyle = '#e4e4e8'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { g.fillStyle = `rgba(${(i + j) % 2 ? '255,255,255' : '90,90,110'},0.28)`; g.fillRect(i * 4, j * 4, 4, 2); g.fillStyle = 'rgba(60,60,80,0.18)'; g.fillRect(i * 4 + (j % 2) * 2, j * 4, 1, 4); }
  return { buf: k.b, map: cv, roughness: 0.9, repeat: true };
}

/** Tall pleated gold-and-navy headwrap: overlapping fanned folds around a crossed base. */
function gele(H: Head, S: Scalp, q: number): Wear['cloth'] {
  const b = new Buf(), C = Math.round(60 * q), lo: Line = [[0, 0.785], [25, 0.775], [48, 0.71], [62, 0.63], [76, 0.555], [92, 0.52], [115, 0.44], [140, 0.33], [180, 0.27]], w: RGB = [1, 1, 1];
  const layer = (y0: number, rise: (phi: number) => number, flare: number, tilt: number, pleats: number, amp: number, u0: number, thick: number, close: boolean) => { const Rr = Math.round(6 * q) + 1;
    b.grid(Rr, C, (r, c) => { const phi = -Math.PI + (c / C) * Math.PI * 2, t = r / Rr, yb = lineAt(lo, phi) + y0 * (0.55 + 0.45 * Math.cos(phi)), P = S.at(phi, S.vAt(phi, Math.min(0.9, yb)), thick), hgt = rise(phi) * t, out = flare * Math.pow(t, 1.5), pl = Math.sin(phi * pleats + t * 3.2 + tilt * 5), fr = Math.pow(t, 0.8) * amp * pl, l = Math.hypot(P[0], P[2] + 0.04) || 1, nx = P[0] / l, nz = (P[2] + 0.04) / l;
      const curl = close && t > 0.82 ? (t - 0.82) / 0.18 : 0, rr = l + out + fr - curl * 0.05; const p: V3 = [nx * rr + tilt * hgt, P[1] + hgt - curl * 0.03, nz * rr * 0.96 - 0.04 - 0.1 * hgt]; const ao = 0.72 + 0.28 * smooth(0, 0.25, t) - 0.22 * clamp(-pl) * smooth(0.1, 0.5, t);
      return { p: r === 0 ? S.at(phi, S.vAt(phi, yb), thick - 0.02) : p, u: u0 + (c / C) * 5, v: t * 1.2 + u0, c: scaleRGB(w, ao) }; }, { wrap: true }); };
  layer(0, p => 0.24 + 0.05 * Math.cos(p - 0.5), 0.03, 0.06, 5, 0.006, 0, 0.03, false);
  layer(0.05, p => 0.62 + 0.16 * Math.cos(p - 0.9), 0.2, 0.16, 11, 0.03, 0.4, 0.05, true);
  layer(0.03, p => 0.44 + 0.2 * Math.cos(p + 0.7), 0.17, -0.1, 9, 0.03, 0.7, 0.065, true);
  layer(0.01, p => 0.27 + 0.16 * Math.cos(p - 0.3), 0.12, 0.08, 8, 0.02, 0.2, 0.078, true);
  // closing crown inside the fan
  b.grid(4, Math.round(24 * q), (r, c) => { const a = (c / Math.round(24 * q)) * Math.PI * 2, t = r / 4, rr = (1 - t) * 0.42; return { p: [Math.sin(a) * rr + 0.09, 1.16 + 0.1 * t, Math.cos(a) * rr - 0.1], u: Math.sin(a) * (1 - t), v: Math.cos(a) * (1 - t), c: scaleRGB(w, 0.5 + 0.35 * t) }; }, { wrap: true });
  const [cv, g] = canvas(256, 256), navy = '#16224f', gold = '#e0a52c'; g.fillStyle = navy; g.fillRect(0, 0, 256, 256);
  for (const [x, y] of [[64, 64], [192, 192]]) for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { g.save(); g.translate(x + dx, y + dy); g.fillStyle = gold; g.beginPath(); g.arc(0, 0, 46, 0, 7); g.fill(); g.fillStyle = navy; g.beginPath(); g.arc(0, 0, 37, 0, 7); g.fill(); g.fillStyle = '#f4d27a'; for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.beginPath(); g.ellipse(0, -20, 6, 14, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#b2521f'; g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); g.restore(); }
  for (const [x, y] of [[192, 64], [64, 192]]) { g.save(); g.translate(x, y); g.strokeStyle = gold; g.lineWidth = 6; for (const r of [12, 26, 40]) { g.beginPath(); g.moveTo(0, -r); g.lineTo(r, 0); g.lineTo(0, r); g.lineTo(-r, 0); g.closePath(); g.stroke(); } g.restore(); }
  return { buf: b, map: cv, roughness: 0.55, repeat: true };
}

function glasses(H: Head, m: Buf, q: number) {
  const F = H.f, ex = F.eyeX + 0.004, cy = F.eyeY - 0.016, hw = 0.113, hh = 0.094, zF = Math.max(H.skinZ(ex, F.browY) + 0.012, H.eyeC[2] + F.eyeR + 0.03) + 0.014, n = Math.round(22 * q) & ~1;
  // rounded-square lens, slightly narrower at the bottom
  const rim = (t: number): [number, number] => { const c = Math.cos(t), s = Math.sin(t), e = s < 0 ? 0.78 : 0.5, x = Math.sign(c) * Math.pow(Math.abs(c), e), y = Math.sign(s) * Math.pow(Math.abs(s), e); return [x * hw * (1 - 0.1 * smooth(0.2, -1, y)), y * hh * (y > 0 ? 0.94 : 1.02)]; };
  const zAt = (x: number, y: number) => zF - 0.42 * Math.max(0, x - 0.05) ** 2 * 2.2 - 0.05 * (y - cy);
  const lens: (() => void)[] = [];
  for (const s of [1, -1]) {
    const pt = (t: number, k = 1, dz = 0): V3 => { const r = rim(t), x = ex + r[0] * k; return [s * x, cy + r[1] * k, zAt(x, cy + r[1] * k) + dz]; };
    let f = m.count; m.tube(Array.from({ length: n + 1 }, (_, i) => pt((i / n) * Math.PI * 2)), () => 0.0055, 4); paintUV(m, f, METAL.silver);                              // full metal ring
    f = m.count; m.tube(Array.from({ length: n + 1 }, (_, i) => { const t = lerp(0.12, Math.PI - 0.1, i / n), p = pt(t, 1.03); p[1] += 0.006 * Math.sin(clamp(t, 0, Math.PI)); return p; }), t => 0.011 + 0.009 * smooth(0.6, 0.05, t) - 0.003 * smooth(0.85, 1, t), q < 0.8 ? 5 : 7, { cap: true }); paintUV(m, f, METAL.black);        // heavy brow bar
    const corner = pt(0.5, 1.05), ear = H.earPoint(s, -0.25, 0.72, 0.1); f = m.count;
    const hinge: V3 = [corner[0] + s * 0.018, corner[1] + 0.004, corner[2] - 0.012]; m.tube([corner, hinge, [lerp(hinge[0], ear[0] + s * 0.012, 0.35), lerp(hinge[1], ear[1], 0.3), lerp(hinge[2], ear[2], 0.35)], [ear[0] + s * 0.014, lerp(hinge[1], ear[1], 0.8), lerp(hinge[2], ear[2], 0.8)], [ear[0] + s * 0.008, ear[1], ear[2] - 0.02]], t => lerp(0.0145, 0.009, t), q < 0.8 ? 4 : 6, { cap: true }); paintUV(m, f, METAL.black);
    f = m.count; m.blob([hinge[0] + s * 0.004, hinge[1], hinge[2] + 0.012], [0.008, 0.004, 0.004], 4, 6); paintUV(m, f, METAL.silver);
    lens.push(() => { const gl = m, c0 = gl.count; gl.alpha = 0.14; gl.v([s * ex, cy, zAt(ex, cy) + 0.006], [0, 0, 1], 0.5, 0.5); for (let i = 0; i <= n; i++) { const p = pt((i / n) * Math.PI * 2, 0.97); gl.v(p, norm([(p[0] - s * ex) * 2.4, (p[1] - cy) * 2.4, 1]), 0.5 + 0.5 * Math.cos((i / n) * 6.283), 0.5 + 0.5 * Math.sin((i / n) * 6.283)); if (i) s > 0 ? gl.tri(c0, c0 + i, c0 + i + 1) : gl.tri(c0, c0 + i + 1, c0 + i); } gl.alpha = 1; paintUV(gl, c0, METAL.lens); });
  }
  const f = m.count, bx = ex - hw * 0.93, by = cy + hh * 0.62; m.tube(Array.from({ length: 7 }, (_, i): V3 => { const t = i / 6 * 2 - 1; return [t * bx, by + 0.012 * (1 - t * t), zAt(bx, by) + 0.012 * (1 - t * t)]; }), () => 0.0098, 6); paintUV(m, f, METAL.silver); lens.forEach(l => l());   // drawn last: blended over everything behind
}
const lobe = (H: Head, s: number): V3 => H.earPoint(s, 0.0, -0.8 * lerp(1, 1, H.f.earLobe), 0.12);
function stud(H: Head, m: Buf, s: number, r: number, kind: number, q: number) { const p = lobe(H, s), f = m.count; m.blob([p[0] + s * r * 0.4, p[1], p[2] + 0.004], [r, r, r], q < 0.8 ? 4 : 6, q < 0.8 ? 6 : 9); paintUV(m, f, kind); }
function hoop(H: Head, m: Buf, s: number, r: number, w: number, slot: number, q: number): Swing { const p = lobe(H, s), f = m.count, n = Math.round((r > 0.08 ? 30 : 18) * q); m.skin = [slot, 1, 0, 0]; m.tube(Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / n) * Math.PI * 2; return [p[0] + s * (0.012 + 0.03 * (1 - Math.cos(a)) * 0.5), p[1] - r + Math.cos(a) * r, p[2] + Math.sin(a) * r * 0.96]; }), () => w, 6); paintUV(m, f, METAL.gold); m.skin = [5, 1, 0, 0]; return { name: 'hoop' + (s > 0 ? 'L' : 'R'), at: p, tip: [0, -r * 2, 0], parent: 'head', stiffness: 130, damping: 5, gravity: 3, limit: 0.7 }; }
/** Chain lying around the base of the neck; links are little rolled segments. */
function chain(H: Head, m: Buf, drop: number, w: number, kind: number, links: number, rope: boolean, q: number) {
  const N = H.neck, n = Math.round(links * (q < 0.8 ? 0.33 : 1)), f = m.count; m.skin = [4, 0.4, 3, 0.6];
  const at = (i: number): V3 => { const a = (i / n) * Math.PI * 2, fr = Math.max(0, Math.cos(a)), r = N.r * 1.13 + 0.006 + drop * 0.32 * fr; return [Math.sin(a) * r * 1.02, N.y + 0.075 - drop * Math.pow(fr, 1.4) + 0.05 * Math.max(0, -Math.cos(a)), N.z + Math.cos(a) * r]; };
  const c0: RGB = [1, 1, 1], c1: RGB = [0.45, 0.45, 0.5]; m.tube(Array.from({ length: n * 2 + 1 }, (_, i) => at(i / 2)), t => w * (rope ? 0.8 + 0.35 * Math.abs(Math.sin(t * n * Math.PI)) : 1), rope ? 5 : 4, { c: (t, a) => (rope && Math.sin(t * n * 6.283 + a * 6.283) < -0.2 ? c1 : c0) }); paintUV(m, f, kind); m.skin = [5, 1, 0, 0]; return at(0);
}

export function wearFor(id: CharId, outfit: OutfitId, H: Head, q: number): Wear {
  const S = new HairKit(H, 3, q).S, metal = new Buf(), out: Wear = {};
  switch (id) {
    case 'wealth':
      if (outfit === 'signature') out.cloth = bonnet(S, { lo: [[0, 0.72], [24, 0.715], [44, 0.675], [60, 0.6], [74, 0.53], [88, 0.475], [102, 0.42], [120, 0.35], [140, 0.28], [180, 0.23]], bandH: p => 0.1 + 0.085 * gauss(p, 0.75), band: '#ffe6bd', body: '#ffc99c', apex: [0.02, 1.2, -0.12], centre: [0, 0.68, -0.08], bulge: (p, t) => lerp(0.09, 0.12, smooth(0.6, 2.4, Math.abs(p))) + 0.02 * Math.sin(p * 2 + t), folds: 26, foldAmp: 0.03, seed: 12, gloss: 0.3 }, q);
      stud(H, metal, 1, 0.017, METAL.stone, q); chain(H, metal, 0.1, 0.0125, METAL.silver, 44, true, q); glasses(H, metal, q); break;
    case 'favour':
      if (outfit === 'signature') { out.cloth = bonnet(S, { lo: [[0, 0.765], [24, 0.758], [44, 0.71], [58, 0.635], [70, 0.565], [82, 0.525], [98, 0.45], [120, 0.32], [140, 0.22], [180, 0.15]], bandH: p => 0.165 - 0.075 * smooth(0.5, 1.7, Math.abs(p)), band: '#17171a', body: '#26262c', apex: [0, 1.03, -0.3], centre: [0, 0.62, -0.13], bulge: (p, t) => lerp(0.015, 0.15, smooth(0.6, 2.1, Math.abs(p))) + 0.018 * Math.sin(p * 3 + 2), folds: 22, foldAmp: 0.034, drop: (p, t) => 0.1 * smooth(0.9, 2.4, Math.abs(p)) * Math.sin(Math.PI * clamp(t)), seed: 5, gloss: 0.5, patch: true }, q); }
      else for (const s of [1, -1]) { const f = metal.count, C: V3 = [s * 0.225, 0.905, -0.085], ax = norm([s * 0.55, 0.8, 0]), u = norm(cross(ax, [0, 0, 1])), v = cross(ax, u); metal.tube(Array.from({ length: 17 }, (_, i): V3 => { const a = (i / 16) * 6.283; return add(add(C, u, Math.cos(a) * 0.082), v, Math.sin(a) * 0.082); }), () => 0.022, 6); paintUV(metal, f, METAL.yellow); }
      stud(H, metal, 1, 0.012, METAL.silver, q); stud(H, metal, -1, 0.012, METAL.silver, q); break;
    case 'grandma':
      if (outfit === 'special') { out.cloth = gele(H, S, q); out.swings = [1, -1].map((s, i) => { const r = 0.045, w = hoop(H, metal, s, r, 0.009, 26 + i, q), p = lobe(H, s), f = metal.count; metal.skin = [26 + i, 1, 0, 0]; metal.blob([p[0] + s * 0.03, p[1] - r * 2.6, p[2]], [0.026, 0.034, 0.026], q < 0.8 ? 5 : 8, q < 0.8 ? 7 : 10); paintUV(metal, f, METAL.gold); metal.skin = [5, 1, 0, 0]; return w; }); chain(H, metal, 0.12, 0.011, METAL.gold, 30, true, q); }
      else out.cloth = softCap(H, S, q); break;
    case 'mommy': {
      if (outfit === 'special') out.swings = [1, -1].map((s, i) => hoop(H, metal, s, 0.115, 0.0088, 26 + i, q));
      const p = chain(H, metal, 0.13, 0.0052, METAL.gold, 44, false, q), f = metal.count; metal.skin = [3, 0.6, 4, 0.4]; metal.tube(Array.from({ length: 15 }, (_, i): V3 => { const a = (i / 14) * 6.283; return [p[0] + Math.sin(a) * 0.03, p[1] - 0.02 + Math.cos(a) * 0.02, p[2] + 0.004]; }), () => 0.0055, 5); paintUV(metal, f, METAL.gold); metal.skin = [5, 1, 0, 0]; break; }
    case 'jeremiah': chain(H, metal, 0.1, 0.0062, METAL.silver, 48, true, q); break;
    case 'bright': stud(H, metal, 1, 0.01, METAL.gold, q); stud(H, metal, -1, 0.01, METAL.gold, q); break;
  }
  if (out.cloth) out.cover = id === 'wealth' ? [[0, 0.74], [44, 0.7], [74, 0.55], [102, 0.44], [140, 0.3], [180, 0.25]] : id === 'favour' ? [[0, 0.79], [44, 0.74], [70, 0.59], [98, 0.47], [140, 0.25], [180, 0.17]] : [[0, 0.8], [42, 0.75], [62, 0.65], [92, 0.54], [115, 0.46], [140, 0.35], [180, 0.29]];
  if (metal.count) out.metal = metal; void mixc; return out;
}
