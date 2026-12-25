// Everything glossy and wet in one draw call: eyeballs, teeth, gums, tongue.
import * as THREE from 'three';
import { Buf, canvas, clamp, gauss, lerp, mixc, norm, rgba, rng, smooth, texture, type RGB, type V3 } from './kit';
import { makeMaterial } from '../materials';
import type { Expr, Head } from './sculpt';

export interface WetSpec { iris: string; sclera: string; teeth: 'adult' | 'gap' | 'milk' | 'none'; toothShade: string; deep: boolean; inset?: number; toothForm?: number; archW?: number }   // inset: teeth sit deeper behind the lips; toothForm: rounds every single tooth; archW: tooth row width in mouth widths
export interface Wet { buf: Buf; eyes: { start: number; count: number; c: V3 }[]; jawFrom: number; material: THREE.MeshStandardMaterial; rest: { yaw: number }; evalJaw(e: Expr): Float32Array }

function paintWet(w: WetSpec, size: number): HTMLCanvasElement {
  const [c, g] = canvas(size * 2, size), S = size, R = rng(77), mid = S / 2;
  // sclera
  const sg = g.createRadialGradient(mid, mid, S * 0.12, mid, mid, S * 0.5); sg.addColorStop(0, w.sclera); sg.addColorStop(0.55, w.sclera); sg.addColorStop(0.8, mixc(w.sclera, '#d9a08c', 0.35)); sg.addColorStop(1, mixc(w.sclera, '#b06a5a', 0.6)); g.fillStyle = sg; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(190,80,70,0.13)'; g.lineWidth = S / 300; for (let i = 0; i < 22; i++) { const a = R() * 6.28; let r = S * 0.5; g.beginPath(); g.moveTo(mid + Math.cos(a) * r, mid + Math.sin(a) * r); let b = a; for (let k = 0; k < 5; k++) { r -= S * 0.035; b += (R() - 0.5) * 0.14; g.lineTo(mid + Math.cos(b) * r, mid + Math.sin(b) * r); } g.stroke(); }
  // iris occupies radius IR of the unit disc (see eyeball uv)
  const ir = S * 0.25, pr = ir * 0.44; const ig = g.createRadialGradient(mid, mid, pr * 0.8, mid, mid, ir); const lite = mixc(w.iris, '#d9b48a', w.deep ? 0.12 : 0.28), dark = mixc(w.iris, '#000000', 0.74);
  ig.addColorStop(0, mixc(w.iris, '#000000', 0.35)); ig.addColorStop(0.3, lite); ig.addColorStop(0.66, w.iris); ig.addColorStop(0.86, dark); ig.addColorStop(1, mixc(dark, '#000000', 0.3));
  g.save(); g.filter = `blur(${(S / 220).toFixed(2)}px)`; g.fillStyle = ig; g.beginPath(); g.arc(mid, mid, ir, 0, 7); g.fill(); g.restore();
  for (let i = 0; i < 130; i++) { const a = R() * 6.28, r0 = pr * 1.05, r1 = lerp(pr * 1.4, ir * 0.9, R()); g.strokeStyle = R() < 0.55 ? rgba(lite, 0.28) : 'rgba(0,0,0,0.2)'; g.lineWidth = S / 260 * (0.6 + R()); g.beginPath(); g.moveTo(mid + Math.cos(a) * r0, mid + Math.sin(a) * r0); g.lineTo(mid + Math.cos(a + 0.05 * (R() - 0.5)) * r1, mid + Math.sin(a + 0.05 * (R() - 0.5)) * r1); g.stroke(); }
  // light pooling at the bottom of the iris, as in a real cornea
  const lg = g.createRadialGradient(mid, mid + ir * 0.55, 0, mid, mid + ir * 0.55, ir * 0.8); lg.addColorStop(0, rgba(mixc(lite, '#ffffff', 0.15), 0.4)); lg.addColorStop(1, rgba(lite, 0)); g.save(); g.beginPath(); g.arc(mid, mid, ir * 0.93, 0, 7); g.clip(); g.fillStyle = lg; g.fillRect(0, 0, S, S); g.restore();
  g.fillStyle = '#060404'; g.beginPath(); g.arc(mid, mid, pr, 0, 7); g.fill();
  // teeth: one smooth arc per jaw, single teeth only hinted by faint lines
  const gum = '#b5616a', milk = w.teeth === 'milk';
  for (const up of [true, false]) { const h = S * 0.25, y0 = up ? 0 : h, x0 = S, edge = up ? y0 + h : y0, base = up ? y0 : y0 + h, dir = up ? 1 : -1, bare = w.teeth === 'none';
    const tg = g.createLinearGradient(0, base, 0, edge); if (bare) { tg.addColorStop(0, mixc(gum, '#5a2024', 0.3)); tg.addColorStop(1, gum); } else { tg.addColorStop(0, mixc(w.toothShade, '#c79a70', 0.5)); tg.addColorStop(0.45, w.toothShade); tg.addColorStop(1, mixc(w.toothShade, '#ffffff', 0.25)); } g.fillStyle = tg; g.fillRect(x0, y0, S, h); if (bare) continue;
    const ws = milk ? [0.1, 0.092, 0.094, 0.1, 0.1] : up ? [0.112, 0.088, 0.09, 0.082, 0.08] : [0.074, 0.078, 0.086, 0.084, 0.084], gh = h * (milk ? 0.36 : 0.2);
    for (const sd of [-1, 1]) { let x = 0; ws.forEach((tw, i) => { const a = x0 + (0.5 + sd * x) * S, b = x0 + (0.5 + sd * (x + tw)) * S, mid = (a + b) / 2, W = tw * S;
      g.fillStyle = gum; g.beginPath(); g.moveTo(a, base); g.lineTo(a, base + dir * gh * 1.25); g.quadraticCurveTo(mid, base + dir * gh * 0.45, b, base + dir * gh * 1.25); g.lineTo(b, base); g.fill();                                              // gum scallop
      const split = i === 0 && w.teeth === 'gap' && up; g.strokeStyle = split ? 'rgba(80,44,38,0.75)' : `rgba(120,82,66,${milk ? 0.6 : 0.42})`; g.lineWidth = split ? S * 0.011 : S * 0.0055; if (i === 0 ? sd > 0 : true) { g.beginPath(); g.moveTo(a, base + dir * gh); g.lineTo(a, edge - dir * h * 0.05); g.stroke(); }
      if (w.toothForm) { const lo = Math.min(a, b), rg = g.createLinearGradient(lo, 0, lo + W, 0); for (const [t, k] of [[0, 0.42], [0.16, 0.12], [0.5, 0], [0.84, 0.12], [1, 0.42]]) rg.addColorStop(t, `rgba(112,74,56,${k * w.toothForm})`); g.fillStyle = rg; g.fillRect(lo, y0, W, h); }
      const nt = w.toothForm ? 0.05 + 0.08 * w.toothForm : milk ? 0.11 : 0.05; g.fillStyle = 'rgba(70,24,24,0.85)'; g.beginPath(); g.moveTo(b - W * 0.12, edge); g.quadraticCurveTo(b, edge - dir * h * nt * 0.4, b, edge - dir * h * nt); g.quadraticCurveTo(b, edge - dir * h * nt * 0.4, b + W * 0.12, edge); g.fill(); x += tw; }); } }
  g.fillStyle = '#b4545c'; g.fillRect(S, S * 0.5, S * 0.5, S * 0.5); g.fillStyle = 'rgba(120,30,40,0.35)'; g.fillRect(S * 1.245, S * 0.5, S * 0.01, S * 0.5); g.fillStyle = '#2c0c0e'; g.fillRect(S * 1.5, S * 0.5, S * 0.5, S * 0.5);
  return c;
}

export function buildWet(H: Head, w: WetSpec, low: boolean, texSize: number): Wet {
  const F = H.f, b = new Buf(), eyes: Wet['eyes'] = [], R = F.eyeR, ia = Math.asin(F.iris / R), lat = low ? 5 : 7, lon = low ? 12 : 18;
  for (const side of [1, -1]) {
    const c: V3 = [side * H.eyeC[0], H.eyeC[1], H.eyeC[2]], start = b.count;
    b.grid(lat, lon, (i, j) => { const t = i / lat, a = t < 0.4 ? (t / 0.4) * ia : lerp(ia, 1.4, (t - 0.4) / 0.6), th = (j / lon) * Math.PI * 2, d: V3 = [Math.sin(a) * Math.cos(th), Math.sin(a) * Math.sin(th), Math.cos(a)], k = R * (1 + 0.035 * Math.pow(Math.max(0, 1 - a / (ia * 1.15)), 0.6));
      const r = a < ia ? 0.25 * (a / ia) : 0.25 + 0.25 * Math.min(1, (a - ia) / 0.95); const p: V3 = [c[0] + d[0] * k, c[1] + d[1] * k, c[2] + d[2] * k];
      // lid shadow and corner darkening, fixed to the socket
      const s = clamp(((p[0] * side) - F.eyeX) / F.eyeW, -1, 1), up = F.eyeY + H.lidEdge(s, true, F.rest) - p[1], lo = p[1] - F.eyeY - H.lidEdge(s, false, F.rest), sh = 0.96 - 0.56 * gauss(Math.max(0, up), 0.015) - 0.16 * gauss(Math.max(0, lo), 0.008) - 0.3 * smooth(0.6, 1.02, Math.abs(s));
      return { p, u: 0.25 + r * Math.cos(th) * 0.5, v: 0.5 + r * Math.sin(th), c: [sh, sh * 0.985, sh * 0.97] as RGB }; }, { wrap: true, flip: true });
    eyes.push({ start, count: b.count - start, c });
  }
  // mouth interior, hung behind the lips
  const mz = H.skinZ(0, F.mouthY), tw = F.mouthW * (w.archW ?? 1.3), zT = mz - 0.013 - (w.inset ?? 0), depth = 0.1, jawFrom0 = b.count, NX = low ? 10 : 16, baby = w.teeth === 'milk' || w.teeth === 'none', th = baby ? 0.044 : 0.058;
  const arch = (s: number, back: number): [number, number] => [tw * s * (1 - back * 0.6), zT - back - depth * Math.pow(Math.abs(s), 2.1)];
  const shade = (s: number): RGB => { const k = 1 - 0.93 * smooth(0.42, 0.9, Math.abs(s)); return [k, k, k]; };
  b.grid(2, NX, (i, j) => { const s = (j / NX) * 2 - 1, q = arch(s, 0), t = i / 2, y = F.mouthY - 0.012 + (baby ? 0.003 : 0) + t * th + 0.012 * s * s; return { p: [q[0], y, q[1] - 0.004 * t], u: 0.5 + (0.5 + s * 0.5) * 0.5, v: 0.757 + 0.24 * t, c: shade(s) }; });
  const scaleShade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k], jawFrom = b.count;
  b.grid(2, NX, (i, j) => { const s = (j / NX) * 2 - 1, q = arch(s * 0.92, baby ? 0.03 : 0.018), t = i / 2, y = F.mouthY - 0.016 - th * (baby ? 0.5 : 0.75) * (1 - t) + 0.012 * s * s; return { p: [q[0], y, q[1]], u: 0.5 + (0.5 + s * 0.5) * 0.5, v: 0.503 + 0.24 * t, c: scaleShade(shade(s), 0.8) }; });
  b.blob([0, F.mouthY - (baby ? 0.033 : 0.034), zT - 0.105], [F.mouthW * 0.52, baby ? 0.02 : 0.026, 0.085], low ? 4 : 5, low ? 7 : 10, { uv: d => [0.5 + 0.125 + d[0] * 0.12, 0.25 + d[2] * 0.2], d: d => -0.12 * gauss(d[0], 0.2) * smooth(0, 1, d[1]), c: d => { const k = lerp(0.45, 1, smooth(-0.6, 0.8, d[2])); return [k, k, k]; } });
  const jawTo = b.count;
  const P0 = b.p.slice();
  const material = makeMaterial('eye', { map: texture(paintWet(w, texSize)), vertexColors: true });
  // a small camera-space catch light keeps the eyes alive under any court lighting
  const prev = material.onBeforeCompile; material.onBeforeCompile = (s, r) => { prev.call(material, s, r); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 nn = normalize( normal ); float eyeMask = step( vMapUv.x, 0.5 );
  float cl = smoothstep( 0.9935, 0.9975, dot( nn, normalize( vec3( -0.17, 0.2, 0.96 ) ) ) );
  outgoingLight += vec3( 0.85, 0.88, 0.95 ) * cl * eyeMask * 0.8 * vColor.r;
  if ( vMapUv.x > 0.5 ) outgoingLight *= smoothstep( 0.0, 0.55, vColor.r ); }\n#include <opaque_fragment>`); };
  material.customProgramCacheKey = () => 'family-eye-wet';
  // A plain skull just under the skin throws the head's shadow, so nose, lips and lids never print ragged little shadows on the face.
  const clipZ = zT - 0.24;
  b.grid(low ? 7 : 9, low ? 12 : 16, (i, j) => { const phi = (j / (low ? 12 : 16)) * Math.PI * 2, v = lerp(0.25, 0.997, i / (low ? 7 : 9)), q = H.base(phi, v), front = 1 - smooth(0.42, 0.56, q[1]); const z = lerp(q[2] * 0.93, Math.min(q[2] * 0.93, clipZ), front); return { p: [q[0] * 0.93, q[1] - 0.012, z], u: 0.85, v: 0.2, c: [0.1, 0.05, 0.05] }; }, { wrap: true });
  const evalJaw = (e: Expr) => { const out = new Float32Array(P0); for (let i = jawFrom0 * 3; i < P0.length; i += 3) { const v = i / 3; let p: V3 = [P0[i], P0[i + 1], P0[i + 2]]; const g = Math.max(0, e.smile); if (v < jawTo) p[1] += g * 0.022 * (p[0] / tw) ** 2; const wj = v >= jawFrom && v < jawTo ? 1 : 0; p = H.jawMove(p, wj, e); if (v < jawFrom) p[1] += g * 0.003; out[i] = p[0]; out[i + 1] = p[1]; out[i + 2] = p[2]; } return out; };
  void norm; return { buf: b, eyes, jawFrom, material, rest: { yaw: 0.035 }, evalJaw };
}
