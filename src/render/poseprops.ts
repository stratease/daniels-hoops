// The things people hold in their personality poses: phone, coffee, walking stick, bottles... Geometry and materials are built once and shared.
// Frame of every prop: origin = middle of the grip, +Y = its top (thumb side of the hand), +Z = its front (out of the palm: the screen side).
// One merged, vertex coloured geometry per prop and one lit material for all: one draw. Phone and tablet have a second, unlit group for the screen.
import * as THREE from 'three';
import { PROP_SIZE, type PropId, type ScreenId } from '../data/poses';
import { flatMat, litMat } from '../courts/mat';
import { memo } from '../courts/tex';
import { plainDepth } from './prepass';
import { SCREENS, cellUV, poseAtlas } from './posescreen';

export interface HandProp { id: PropId; mesh: THREE.Mesh; /** Shows a screen and plays it; t = seconds it has been on. */ screen(s: ScreenId, t: number): void }

// ---------- building ----------
/** c = colour, c2 = colour at its top (vertical blend), k = brighter than white is allowed: small glints that must read from far away. */
interface Part { g: THREE.BufferGeometry; c: string; c2?: string; k?: number }
const A = (g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
function merge(parts: Part[]): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], C: number[] = [], I: number[] = [], a = new THREE.Color(), b = new THREE.Color(), c = new THREE.Color();
  for (const p of parts) {
    const o = P.length / 3, q = p.g.attributes.position, n = p.g.attributes.normal; p.g.computeBoundingBox(); const lo = p.g.boundingBox!.min.y, hi = p.g.boundingBox!.max.y; a.set(p.c); b.set(p.c2 ?? p.c);
    for (let i = 0; i < q.count; i++) { P.push(q.getX(i), q.getY(i), q.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); c.lerpColors(a, b, hi > lo ? (q.getY(i) - lo) / (hi - lo) : 0).multiplyScalar(p.k ?? 1); C.push(c.r, c.g, c.b); }
    if (p.g.index) for (let i = 0; i < p.g.index.count; i++) I.push(o + p.g.index.getX(i)); else for (let i = 0; i < q.count; i++) I.push(o + i); p.g.dispose();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2).fill(0.5), 2)); g.setIndex(I); return g;
}
/** Turned on a lathe: [radius, height] pairs from the bottom up. A repeated point makes a hard edge. */
const lathe = (p: [number, number][], n = 20) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-5), y)), n);
const ball = (r: number, x: number, y: number, z: number, n = 10) => A(new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)), x, y, z);
const ring = (r: number, t: number, y: number, n = 20) => A(new THREE.TorusGeometry(r, t, 6, n), 0, y, 0, Math.PI / 2);
const outline = (w: number, h: number, r: number) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
/** A slab with soft edges, `d` thick in total, its middle at z = 0. */
const slab = (s: THREE.Shape, d: number, b: number, curve = 5) => { const g = new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: curve }); g.translate(0, 0, b - d / 2); return g; };
const flat = (s: THREE.Shape, z: number, back = false) => { const g = new THREE.ShapeGeometry(s, 8); if (back) g.rotateY(Math.PI); g.translate(0, 0, back ? -z : z); return g; };
/** Lays a flat, forward facing decal around an upright round body. r = body radius at a height, turn = where on it. */
function wrap(g: THREE.BufferGeometry, r: (y: number) => number, turn = 0) {
  const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const y = p.getY(i), R = r(y) + p.getZ(i), a = p.getX(i) / r(y) + turn; p.setXYZ(i, Math.sin(a) * R, y, Math.cos(a) * R); n.setXYZ(i, Math.sin(a), 0, Math.cos(a)); } return g;
}
const crownShape = (k: number) => { const s = new THREE.Shape(); [[-1, -0.6], [-1.12, 0.45], [-0.5, -0.05], [0, 0.8], [0.5, -0.05], [1.12, 0.45], [1, -0.6]].forEach(([x, y], i) => (i ? s.lineTo(x * k, y * k) : s.moveTo(x * k, y * k))); return s; };
const circle = (r: number, x = 0, y = 0, sx = 1) => { const s = new THREE.Shape(); s.absellipse(x, y, r * sx, r, 0, Math.PI * 2, false, 0); return s; };
const starShape = (r: number, k = 0.5) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, q = i & 1 ? r * k : r; if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } return s; };

// ---------- the props ----------
function coffee(): Part[] {
  const H = 0.135 / 2, R = (y: number) => 0.031 + ((y + H) / 0.112) * 0.0115, P: Part[] = [{ g: lathe([[0, -H], [R(-H) - 0.002, -H], [R(-H), -H + 0.002], [R(0.044), 0.044]]), c: '#e9dfcd', c2: '#fffaf0' }, { g: lathe([[R(-0.036), -0.036], [R(-0.036) + 0.0026, -0.035], [R(0.02) + 0.0026, 0.019], [R(0.02), 0.02]]), c: '#8a5528', c2: '#b87a3e' },
    { g: lathe([[0.0425, 0.043], [0.0468, 0.0435], [0.0468, 0.05], [0.0438, 0.0515], [0.0438, 0.0515], [0.0412, H - 0.004], [0.0395, H], [0.034, H], [0.033, H - 0.0045], [0, H - 0.0045]]), c: '#2a1a12', c2: '#4a2f20' }, { g: A(new THREE.BoxGeometry(0.014, 0.002, 0.005), 0, H - 0.003, 0.026), c: '#080504' }];
  for (const t of [0.5, 2.6, 4.7]) P.push({ g: wrap(flat(circle(0.0175, 0, -0.008), 0.0032), R, t), c: '#fff4df' }, { g: wrap(flat(circle(0.0148, 0, -0.008), 0.0036), R, t), c: '#ff6a1f' }, { g: wrap(A(flat(crownShape(0.0085), 0.0041), 0, -0.0085), R, t), c: '#fff4df' });
  return P;
}
function phone(): Part[] {
  const w = 0.09, h = 0.185, d = 0.013, P: Part[] = [{ g: slab(outline(w, h, 0.017), d, 0.0028), c: '#b9c6da', c2: '#e6eefb' }, { g: flat(outline(w - 0.005, h - 0.005, 0.015), d / 2 + 0.0002), c: '#04060a' }, { g: flat(outline(w - 0.007, h - 0.007, 0.014), d / 2 + 0.0002, true), c: '#dfe9f8', c2: '#ffffff' },
    { g: A(slab(outline(0.044, 0.05, 0.013), 0.006, 0.0018), 0.017, h / 2 - 0.033, -d / 2 - 0.0015), c: '#1b2230' }, { g: A(flat(circle(0.013), 0, true), 0, -0.02, -d / 2 - 0.0005), c: '#ff6a1f' }, { g: A(flat(crownShape(0.0078), 0, true), 0, -0.0205, -d / 2 - 0.0009), c: '#fff6e6' }];
  for (const [x, y] of [[0.007, 0.012], [0.027, 0.012], [0.017, -0.009]]) P.push({ g: A(new THREE.CylinderGeometry(0.0072, 0.0078, 0.003, 14), x, h / 2 - 0.034 + y, -d / 2 - 0.0052, -Math.PI / 2), c: '#05070b' }, { g: ball(0.0024, x - 0.002, h / 2 - 0.032 + y, -d / 2 - 0.0062, 6), c: '#8fd0ff', k: 1.6 });
  P.push({ g: A(new THREE.BoxGeometry(0.003, 0.026, 0.004), w / 2, 0.03, 0), c: '#8d9ab0' }); return P;
}
function tablet(): Part[] {
  const w = 0.24, h = 0.165, P: Part[] = [{ g: slab(outline(w, h, 0.028), 0.024, 0.008), c: '#1f8dff', c2: '#4fb4ff' }, { g: A(flat(outline(0.2, 0.134, 0.01), 0), 0, 0, 0.0125), c: '#04060a' }, { g: flat(starShape(0.036), 0.0126, true), c: '#ffd23e', k: 1.3 }];
  for (const x of [-1, 1]) for (const y of [-1, 1]) P.push({ g: A(new THREE.SphereGeometry(0.021, 12, 8), x * (w / 2 - 0.013), y * (h / 2 - 0.013), 0, 0, 0, 0, 1, 1, 0.82), c: '#ff7a1f', c2: '#ff9a3f' });
  P.push({ g: A(new THREE.TorusGeometry(0.036, 0.008, 8, 16, Math.PI), 0, h / 2 - 0.003, 0, 0, 0, 0, 1, 0.75, 1), c: '#ff7a1f', c2: '#ffa04a' }); return P;
}
/** Shaft straight down from the grip, tip exactly h below it. The crook leans forward and a little to the side, so it shows from the front too. */
function cane(): Part[] {
  const L = PROP_SIZE.cane.h, P: Part[] = [], r = (y: number) => 0.0088 + 0.0042 * Math.min(1, (y + L) / L), dark = '#5a2a12', mid = '#a5602c', lite = '#e0a45c';
  P.push({ g: lathe([[r(-L + 0.03), -L + 0.03], [r(-0.6), -0.6], [r(-0.22), -0.22]], 10), c: '#6e3516', c2: mid }, { g: lathe([[0, -L], [0.0125, -L], [0.0138, -L + 0.006], [0.0118, -L + 0.03], [0.0125, -L + 0.034], [0, -L + 0.034]], 12), c: '#17181c' }, { g: lathe([[0.0112, -L + 0.034], [0.012, -L + 0.036], [0.0112, -L + 0.046]], 12), c: '#ffc23a', k: 1.25 });
  for (let i = 0; i < 6; i++) { const y = -0.22 + i * 0.026; P.push({ g: lathe([[0.0112, y], [0.0152, y + 0.007], [0.0152, y + 0.017], [0.0112, y + 0.024], [0.0112, y + 0.026]], 10), c: i & 1 ? lite : dark, c2: i & 1 ? '#c98540' : '#7a3c1a' }); }   // carved bands
  P.push({ g: lathe([[0.0125, -0.066], [0.0125, -0.034]], 10), c: mid }, { g: ring(0.0125, 0.0035, -0.062, 14), c: '#ffc23a', k: 1.25 }, { g: ring(0.0125, 0.0035, -0.038, 14), c: '#ffc23a', k: 1.25 });
  const c = new THREE.CatmullRomCurve3([[0, -0.036, 0], [0, -0.014, 0.001], [0, 0.0045, 0.012], [0, 0.0085, 0.034], [0, 0.002, 0.056], [0, -0.016, 0.07], [0, -0.034, 0.071]].map(p => new THREE.Vector3(...p as [number, number, number]))), h = new THREE.TubeGeometry(c, 16, 0.0135, 10); h.rotateY(-0.55); P.push({ g: h, c: '#8a4a20', c2: '#c98a48' });
  P.push({ g: ball(0.0165, -Math.sin(0.55) * 0.071, -0.037, Math.cos(0.55) * 0.071, 12), c: lite, c2: '#f2c07c' }); return P;
}
/** Round biscuit with 0 to 3 bites out of its +Y side. Its face is turned a little away from +Z, so it shows as a disc and never as a line. */
const TILT = 0.6;
function biscuit(bites: number): Part[] {
  const r = PROP_SIZE.biscuit.r, B: [number, number, number][] = ([[0, 0.98, 0.44], [0.55, 0.72, 0.5], [-0.42, 0.55, 0.62]] as [number, number, number][]).slice(0, bites).flatMap(([x, y, q]) => [[x, y, q], [x - q * 0.62, y - q * 0.42, q * 0.42], [x + q * 0.62, y - q * 0.42, q * 0.42], [x, y - q * 0.72, q * 0.42]] as [number, number, number][]), cy = -0.45;
  const inBite = (x: number, y: number) => B.some(([a, b, q]) => (x - a) ** 2 + (y - b) ** 2 < q * q), edge = (k: number) => { const s = new THREE.Shape(), n = 66; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); let q = 0; while (q < 2) { const x = ca * q, y = cy + sa * q, d = Math.hypot(x, y), l = k * (1 + 0.045 * Math.cos(Math.atan2(y, x) * 22)); if (d > l || inBite(x, y)) break; q += 0.02; } const x = ca * q * r, y = (cy + sa * q) * r; if (i) s.lineTo(x, y); else s.moveTo(x, y); } return s; };
  const P: Part[] = [{ g: slab(edge(1), 0.013, 0.003, 1), c: '#b86f28', c2: '#cf8a3c' }]; for (const b of [false, true]) { P.push({ g: flat(edge(0.84), 0.0067, b), c: '#f0bd6e', c2: '#ffd78e' }); for (const [x, y] of [[0, 0], [0.42, 0.24], [-0.42, 0.24], [0.42, -0.26], [-0.42, -0.26], [0, 0.5], [0, -0.52]]) if (!inBite(x, y * 1.02) && !inBite(x, y + 0.12)) P.push({ g: A(flat(circle(0.1 * r), 0, b), (b ? -x : x) * r, y * r, b ? -0.0071 : 0.0071), c: '#7a431a' }); }
  return P;
}
/** Royal Crunch, the family brand: a fat roll with a torn top, two biscuits looking out. */
function packet(): Part[] {
  const h = 0.15, tube = (y0: number, y1: number, k = 1): THREE.BufferGeometry => { const g = new THREE.CylinderGeometry(1, 1, y1 - y0, 24, 1, true); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 0.034 * k, p.getY(i) + (y0 + y1) / 2, p.getZ(i) * 0.026 * k); g.computeVertexNormals(); return g; }, B = (y: number) => (void y, 0.0335);
  const P: Part[] = [{ g: tube(-0.062, 0.05), c: '#c3142c', c2: '#f0283f' }, { g: tube(-0.03, 0.028, 1.03), c: '#ffc42e', c2: '#ffdc58' }, { g: tube(-0.034, -0.03, 1.05), c: '#fff7e2' }, { g: tube(0.028, 0.032, 1.05), c: '#fff7e2' }, { g: A(new THREE.BoxGeometry(0.066, 0.014, 0.004), 0, -0.068, 0), c: '#ff5a68', c2: '#c3142c' }, { g: A(new THREE.CylinderGeometry(0.0335, 0.0255, 0.012, 24, 1, false), 0, -0.0565, 0, 0, 0, 0, 1, -1, 0.76), c: '#a30f22' }];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; P.push({ g: A(new THREE.ConeGeometry(0.0125, 0.02, 3), Math.sin(a) * 0.033, 0.057, Math.cos(a) * 0.025, 0, a, 0, 1, 1, 0.35), c: '#f0283f', c2: '#ffd9dd' }); }
  P.push({ g: A(new THREE.CylinderGeometry(0.029, 0.029, 0.009, 20), 0.002, 0.052, 0.004, 1.35, 0, 0.12), c: '#d9983f', c2: '#ffd78e' }, { g: A(new THREE.CylinderGeometry(0.028, 0.028, 0.009, 20), -0.003, 0.046, -0.009, 1.45, 0, -0.1), c: '#c98434', c2: '#f0bd6e' });
  for (const t of [0, Math.PI]) { const Z = (g: THREE.BufferGeometry) => { wrap(g, B, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * 0.8); if (t) g.rotateY(t); return g; }; P.push({ g: Z(flat(circle(0.0215, 0, -0.001), 0.0014)), c: '#b86f28' }, { g: Z(flat(circle(0.0185, 0, -0.001), 0.002)), c: '#f5c679' }, { g: Z(flat(crownShape(0.0115), 0.0027)), c: '#c3142c' }); }
  void h; return P;
}
/** Handle in the hand, oval glass above it. */
function mirror(): Part[] {
  const cy = 0.155, a = 0.066, b = 0.084, P: Part[] = [{ g: lathe([[0, -0.056], [0.009, -0.053], [0.0125, -0.046], [0.008, -0.038], [0.0095, -0.03], [0.0125, 0], [0.0095, 0.03], [0.0075, 0.04], [0.014, 0.048], [0.008, 0.056], [0.0125, 0.068], [0.018, 0.076]], 12), c: '#c98a18', c2: '#ffd75a' }, { g: A(slab(circle(b, 0, 0, a / b), 0.008, 0.002, 14), 0, cy, -0.002), c: '#c98a18', c2: '#ffd75a' }, { g: A(new THREE.TorusGeometry(b, 0.0085, 8, 36), 0, cy, 0.001, 0, 0, 0, a / b, 1, 1), c: '#e8a822', c2: '#ffe27a' }];
  for (let i = 0; i < 22; i++) { const t = (i / 22) * Math.PI * 2 + 0.14; P.push({ g: ball(i % 2 ? 0.0062 : 0.0088, Math.cos(t) * (a + 0.0085), cy + Math.sin(t) * (b + 0.0085), 0.001, 7), c: i % 2 ? '#ffe9a0' : '#f0b52e' }); }
  P.push({ g: A(slab(crownShape(0.024), 0.012, 0.003), 0, cy + b + 0.016, 0), c: '#ffc93a', c2: '#ffeb9a' }, { g: ball(0.0055, 0, cy + b + 0.012, 0.008, 8), c: '#ff2f5e' }, { g: A(flat(crownShape(0.03), 0, true), 0, cy, -0.0068), c: '#fff0b8' });
  const oval = (z: number, k: number) => A(flat(circle(b * k, 0, 0, a / b), 0), 0, cy, z); P.push({ g: oval(0.0026, 0.95), c: '#6fb4e8', c2: '#e2f6ff' });
  for (const [x, w] of [[-0.014, 0.018], [0.01, 0.007]]) { const s = new THREE.Shape(); s.moveTo(x - w - 0.026, -0.046); s.lineTo(x - 0.026, -0.05); s.lineTo(x + w + 0.024, 0.05); s.lineTo(x + 0.024, 0.052); P.push({ g: A(flat(s, 0), 0, cy, 0.0031), c: '#ffffff', k: 1.15 }); } return P;
}
function choco(): Part[] {
  const T = 0.085, R = () => 0.0342, P: Part[] = [{ g: lathe([[0, -T], [0.029, -T], [0.0335, -T + 0.005], [0.034, -T + 0.012], [0.034, 0.012], [0.034, 0.012], [0.033, 0.018]]), c: '#5b2c12', c2: '#8a4a22' }, { g: lathe([[0.033, 0.018], [0.0295, 0.029], [0.022, 0.037], [0.0205, 0.042]]), c: '#c4875a', c2: '#e8c9ae' },
    { g: lathe([[0, 0.04], [0.0245, 0.04], [0.0255, 0.043], [0.0255, 0.053], [0.0235, 0.056], [0, 0.056]]), c: '#ffffff', c2: '#ffffff' }, { g: ring(0.0255, 0.0022, 0.0465), c: '#ff5a5a' }, { g: lathe([[0.0062, 0.05], [0.0062, 0.078], [0.0052, T], [0, T]], 10), c: '#ff4c4c' }];
  for (const y of [0.061, 0.071]) P.push({ g: lathe([[0.0065, y], [0.0065, y + 0.005]], 10), c: '#ffffff' });
  const band = () => new THREE.CylinderGeometry(0.0346, 0.0346, 0.05, 24, 1, true); P.push({ g: A(band(), 0, -0.032, 0), c: '#fff3dc', c2: '#ffffff' });       // label: a chocolate drop and cow patches
  for (const t of [0, 2.09, 4.19]) { const d = new THREE.Shape(); d.moveTo(0, -0.008); d.bezierCurveTo(0.004, -0.018, 0.0135, -0.024, 0.0125, -0.036); d.bezierCurveTo(0.011, -0.053, -0.011, -0.053, -0.0125, -0.036); d.bezierCurveTo(-0.0135, -0.024, -0.004, -0.018, 0, -0.008); P.push({ g: wrap(flat(d, 0.0008), R, t), c: '#6a3416' }, { g: wrap(flat(circle(0.0034, -0.0045, -0.038, 0.7), 0.0012), R, t), c: '#ffffff' }, { g: wrap(flat(circle(0.0075, 0.031, -0.02, 1.35), 0.0008), R, t), c: '#8a4a22' }, { g: wrap(flat(circle(0.0055, 0.036, -0.045, 1.5), 0.0008), R, t), c: '#8a4a22' }); }
  for (const t of [0.9, 3.9]) { const s = new THREE.Shape(); s.moveTo(-0.0022, -0.003); s.lineTo(0.0022, -0.003); s.lineTo(0.0022, 0.012); s.lineTo(-0.0022, 0.012); P.push({ g: wrap(flat(s, 0.0009), R, t), c: '#ffffff' }); } return P;
}
function babyBottle(): Part[] {
  const T = 0.07, R = (y: number) => 0.0282 - 0.0022 * Math.exp(-(((y + 0.012) / 0.014) ** 2)), side: [number, number][] = []; for (let i = 0; i <= 10; i++) { const y = -T + 0.004 + i * 0.0072; side.push([R(y), y]); }
  const P: Part[] = [{ g: lathe([[0, -T], [0.025, -T], ...side]), c: '#f6f1e4', c2: '#fffdf6' }, { g: lathe([[R(0.006), 0.006], [R(0.02), 0.02], [0.027, 0.026], [0.025, 0.03]]), c: '#a9dcf5', c2: '#cfeefc' }, { g: lathe([[0, 0.028], [0.0275, 0.028], [0.0292, 0.031], [0.0292, 0.04], [0.026, 0.044], [0, 0.044]]), c: '#1f9dff', c2: '#52bdff' }, { g: lathe([[0.02, 0.043], [0.0175, 0.05], [0.0105, 0.0535], [0.0082, 0.058], [0.0088, 0.064], [0.0062, 0.0688], [0, T]], 14), c: '#f0a860', c2: '#ffcf94' }];
  for (const t of [0.35, 0.35 + Math.PI]) for (let i = 0; i < 4; i++) { const s = new THREE.Shape(), w = i & 1 ? 0.007 : 0.012, y = -0.05 + i * 0.0165; s.moveTo(-0.004, y); s.lineTo(-0.004 + w, y); s.lineTo(-0.004 + w, y + 0.0034); s.lineTo(-0.004, y + 0.0034); P.push({ g: wrap(flat(s, 0.0006), R, t), c: '#ff5a7a' }); }
  for (const t of [1.9, 1.9 + Math.PI]) P.push({ g: wrap(A(flat(starShape(0.0105), 0.0006), 0, -0.036), R, t), c: '#ffc42e' });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; P.push({ g: A(new THREE.BoxGeometry(0.003, 0.009, 0.002), Math.sin(a) * 0.0293, 0.0355, Math.cos(a) * 0.0293, 0, a), c: '#0f7fdc' }); } return P;
}
function spatula(): Part[] {
  const s = outline(0.082, 0.1, 0.016); for (const x of [-0.021, 0, 0.021]) { const o = outline(0.009, 0.056, 0.0044), q = new THREE.Path(); q.setFromPoints(o.getPoints(4).map(p => new THREE.Vector2(p.x + x, p.y - 0.004))); s.holes.push(q); }
  const blade = slab(s, 0.005, 0.0012); A(blade, 0, 0.292, 0.016, 0.16); return [{ g: lathe([[0, -0.066], [0.009, -0.064], [0.013, -0.056], [0.0105, -0.03], [0.0125, 0.01], [0.0105, 0.05], [0.0125, 0.066], [0.009, 0.072], [0, 0.073]], 12), c: '#b3171f', c2: '#f23a34' }, { g: ring(0.0118, 0.0024, -0.056, 14), c: '#ffd23e' }, { g: ring(0.0118, 0.0024, 0.066, 14), c: '#ffd23e' }, { g: lathe([[0.0052, 0.07], [0.0046, 0.2], [0.006, 0.252]], 8), c: '#aeb8c6', c2: '#e4ebf4' }, { g: blade, c: '#c2ccd8', c2: '#f4f8ff' }];
}
/** Held by the heel, toe up, sole to the front: ready to use. */
function slipper(): Part[] {
  const sole = (k: number) => { const s = new THREE.Shape(), m = (x: number, y: number): [number, number] => [x * k, 0.075 + (y - 0.075) * k]; s.moveTo(...m(0, -0.05)); s.bezierCurveTo(...m(0.042, -0.05), ...m(0.036, 0.01), ...m(0.034, 0.05)); s.bezierCurveTo(...m(0.034, 0.09), ...m(0.05, 0.11), ...m(0.049, 0.15)); s.bezierCurveTo(...m(0.047, 0.215), ...m(-0.047, 0.215), ...m(-0.049, 0.15)); s.bezierCurveTo(...m(-0.05, 0.11), ...m(-0.034, 0.09), ...m(-0.034, 0.05)); s.bezierCurveTo(...m(-0.036, 0.01), ...m(-0.042, -0.05), ...m(0, -0.05)); return s; };
  const P: Part[] = [{ g: slab(sole(1), 0.016, 0.004, 10), c: '#7c4526', c2: '#9c5c34' }, { g: A(slab(sole(0.93), 0.01, 0.003, 10), 0, 0, -0.01), c: '#ffd6e2' }], up = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); A(up, 0, 0.14, -0.006, -Math.PI / 2, 0, 0, 0.05, 0.05, 0.062); P.push({ g: up, c: '#e02a62', c2: '#ff5a8c' });
  for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI * 2; P.push({ g: ball(i < 8 ? 0.0105 : 0.013, i < 8 ? Math.cos(a) * 0.014 : 0, 0.145 + (i < 8 ? Math.sin(a) * 0.014 : 0), i < 8 ? -0.053 : -0.059, 7), c: '#fff4f8' }); }
  for (let i = 0; i < 6; i++) P.push({ g: A(new THREE.BoxGeometry(0.05 + (i > 2 ? 0.02 : 0), 0.006, 0.003), 0, -0.02 + i * 0.036, 0.0085), c: '#5a2f18' }); return P;
}
const MAKE: Record<PropId, () => Part[]> = { coffee, phone, tablet, cane, biscuit: () => biscuit(0), packet, mirror, choco, babyBottle, spatula, slipper };

// ---------- shared resources ----------
const geometry = (id: PropId) => memo('pose-prop-' + id, () => merge(MAKE[id]())), bitten = (n: number) => memo('pose-biscuit-' + n, () => merge(biscuit(n)).rotateY(TILT));
const lit = () => memo('pose-prop-lit', () => litMat({ rough: 0.42 })), glass = () => memo('pose-prop-screen', () => [lit(), flatMat('#ffffff', 1.3, poseAtlas())]);
const GLASS = { phone: [0.081, 0.176, 0.0072], tablet: [0.194, 0.128, 0.0132] } as const, box = new Float32Array(4);
/** Phone and tablet: body and screen in one geometry, two groups. Shares every buffer but the UVs, which are its own so each screen plays by itself. */
function withScreen(id: 'phone' | 'tablet'): THREE.BufferGeometry {
  const base = memo('pose-screen-' + id, () => {
    const b = geometry(id), [w, h, z] = GLASS[id], q = new THREE.PlaneGeometry(w, h).translate(0, 0, z), n = b.attributes.position.count, g = new THREE.BufferGeometry(), cat = (k: string, s: number, x: ArrayLike<number>) => { const a = new Float32Array(n * s + 4 * s); a.set(b.attributes[k].array); a.set(x, n * s); g.setAttribute(k, new THREE.BufferAttribute(a, s)); };
    cat('position', 3, q.attributes.position.array); cat('normal', 3, q.attributes.normal.array); cat('color', 3, new Float32Array(12).fill(1)); const m = b.index!.count; g.setIndex([...(b.index!.array as Uint16Array), ...Array.from(q.index!.array, i => i + n)]); g.addGroup(0, m, 0); g.addGroup(m, 6, 1); g.userData.n = n; q.dispose(); return g;
  }), g = new THREE.BufferGeometry(), n = base.userData.n as number; for (const k of ['position', 'normal', 'color']) g.setAttribute(k, base.attributes[k]); g.setIndex(base.index); for (const x of base.groups) g.addGroup(x.start, x.count, x.materialIndex); g.userData.n = n;
  const uv = new THREE.BufferAttribute(new Float32Array((n + 4) * 2).fill(0.5), 2); uv.setUsage(THREE.DynamicDrawUsage); g.setAttribute('uv', uv); return g;
}
const biscuits: { mesh: THREE.Mesh; n: number }[] = [], V = new THREE.Vector3(), Q = new THREE.Quaternion(), FACE = new THREE.Vector3(Math.sin(TILT), 0, Math.cos(TILT));
/** Someone bites: the biscuit nearest to `mouth` (world) loses a piece on the side that faces it. */
export function biteBiscuit(mouth: THREE.Vector3) {
  let b: (typeof biscuits)[number] | null = null, best = 0.16; for (const x of biscuits) if (x.mesh.visible && x.mesh.parent) { const d = V.setFromMatrixPosition(x.mesh.matrixWorld).distanceTo(mouth); if (d < best) { best = d; b = x; } }
  if (!b || b.n >= 3) return; if (!b.n) { V.copy(mouth); b.mesh.worldToLocal(V); b.mesh.quaternion.multiply(Q.setFromAxisAngle(FACE, Math.atan2(V.y, V.x * FACE.z - V.z * FACE.x) - Math.PI / 2)); } b.mesh.geometry = bitten(++b.n);
}
/** Is this prop in that hand right now? The effects stop when the phone goes away or the cup is thrown. */
export function held(bone: THREE.Object3D, id: PropId): THREE.Object3D | null { for (const c of bone.children) if (c.userData.prop === id && c.visible) return c; return null; }

export function createHandProp(id: PropId): HandProp {
  const sc = id === 'phone' || id === 'tablet', mesh = new THREE.Mesh(sc ? withScreen(id) : id === 'biscuit' ? bitten(0) : geometry(id), sc ? glass() : lit()); mesh.name = 'prop-' + id; mesh.userData.prop = id; mesh.customDepthMaterial = plainDepth; mesh.castShadow = id === 'cane';      // the rest is too small to be missed
  if (id === 'biscuit') { const b = { mesh, n: 0 }; biscuits.push(b); for (let i = 1; i < 4; i++) bitten(i); mesh.addEventListener('removed', () => { b.n = 0; mesh.geometry = bitten(0); }); }
  let shown = -1; const show = (cell: number) => { if (cell === shown) return; shown = cell; const uv = mesh.geometry.attributes.uv as THREE.BufferAttribute, n = mesh.geometry.userData.n as number; cellUV(cell, box); uv.setXY(n, box[0], box[3]); uv.setXY(n + 1, box[2], box[3]); uv.setXY(n + 2, box[0], box[1]); uv.setXY(n + 3, box[2], box[1]); uv.clearUpdateRanges(); uv.addUpdateRange(n * 2, 8); uv.needsUpdate = true; };
  if (sc) show(0); return { id, mesh, screen(s, t) { if (!sc) return; const d = SCREENS[s], k = Math.max(0, Math.floor(t * d.fps)); show(d.f[d.once ? Math.min(k, d.f.length - 1) : k % d.f.length]); } };
}
