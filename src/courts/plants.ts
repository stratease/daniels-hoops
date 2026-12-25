// Palms and leafy trees, one merged geometry each so the wind sways the whole plant.
import * as THREE from 'three';
import { rng } from './tex';

class G { p: number[] = []; n: number[] = []; c: number[] = []; i: number[] = [];
  tri(a: number[], b: number[], d: number[], n: number[], c: THREE.Color) { const o = this.p.length / 3; this.p.push(...a, ...b, ...d); for (let k = 0; k < 3; k++) { this.n.push(...n); this.c.push(c.r, c.g, c.b); } this.i.push(o, o + 1, o + 2); }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(this.p.length / 3 * 2), 2)); g.setIndex(this.i); return g; } }
const mix = (a: THREE.Color, b: THREE.Color, k: number) => a.clone().lerp(b, k);

export function palm(h: number, seed: number, detail = 1, o: { leaf?: string; tip?: string; trunk?: string; lean?: number } = {}): THREE.BufferGeometry {
  const r = rng(seed), g = new G(), lean = o.lean ?? (r() - 0.5) * 1.6, lz = (r() - 0.5) * 0.8, leaf = new THREE.Color(o.leaf ?? '#3d6b2a'), tip = new THREE.Color(o.tip ?? '#a8b04a'), tr = new THREE.Color(o.trunk ?? '#8a6a4c'), dark = new THREE.Color('#4c3826');
  const ax = (t: number) => [lean * t * t, h * t, lz * t * t]; const S = 9, K = 7;
  for (let s = 0; s < S; s++) { const t0 = s / S, t1 = (s + 1) / S, a = ax(t0), b = ax(t1), ra = 0.2 * (1 - t0 * 0.5) + (s === 0 ? 0.08 : 0), rb = 0.2 * (1 - t1 * 0.5), cc = s & 1 ? tr : mix(tr, dark, 0.35); for (let k = 0; k < K; k++) { const u = (k / K) * 6.2832, v = ((k + 1) / K) * 6.2832, P = (q: number[], rr: number, w: number) => [q[0] + Math.cos(w) * rr, q[1], q[2] + Math.sin(w) * rr], n = [Math.cos((u + v) / 2), 0.1, Math.sin((u + v) / 2)]; g.tri(P(a, ra, u), P(b, rb, u), P(a, ra, v), n, cc); g.tri(P(a, ra, v), P(b, rb, u), P(b, rb, v), n, cc); } }
  const c = ax(1), F = Math.round(18 * (0.6 + 0.4 * detail)), M = Math.round(24 * detail);
  for (let f = 0; f < F; f++) { const a = f * 2.39996 + r() * 0.4, k = f / F, up = 1.15 - k * 1.55 + r() * 0.15, L = 2.9 + r() * 0.9 - (k < 0.2 ? 0.7 : 0), dx = Math.cos(a), dz = Math.sin(a), droop = 0.75 + k * 0.55 + r() * 0.35; const at = (t: number) => [c[0] + dx * L * t * (1 - 0.16 * t), c[1] + 0.1 + L * (up * t * 0.72 - droop * t * t * 0.86), c[2] + dz * L * t * (1 - 0.16 * t)];
    for (let m = 1; m <= M; m++) { const t = m / M, q = at(t), q2 = at(Math.min(1.02, t + 0.055)), w = 0.78 * Math.pow(Math.sin(Math.min(1, t * 0.86 + 0.14) * Math.PI), 0.7) + 0.06, col = mix(mix(leaf, tip, t * 0.55 + r() * 0.35), dark, k > 0.88 ? 0.6 : 0), sag = 0.35 + r() * 0.35 + k * 0.3; for (const s of [-1, 1]) { const e = [q[0] - dz * s * w * 0.8 + dx * w * 0.5, q[1] - w * sag, q[2] + dx * s * w * 0.8 + dz * w * 0.5]; g.tri(q, q2, e, [dx * 0.3 - dz * s * 0.45, 0.75, dz * 0.3 + dx * s * 0.45], col); } }
    for (let m = 0; m < 5; m++) { const p = at(m / 5), q = at((m + 1) / 5), w = 0.035 * (1 - m / 6); g.tri([p[0] - dz * w, p[1], p[2] + dx * w], [q[0], q[1], q[2]], [p[0] + dz * w, p[1], p[2] - dx * w], [0, 1, 0], tip); } }
  for (let k = 0; k < 6; k++) { const a = k * 1.05, q = [c[0] + Math.cos(a) * 0.2, c[1] - 0.22, c[2] + Math.sin(a) * 0.2]; const R = 0.13, cc = new THREE.Color(k & 1 ? '#7a8a35' : '#a5762f'); const v = [[R, 0, 0], [0, 0, R], [-R, 0, 0], [0, 0, -R]]; for (let j = 0; j < 4; j++) for (const y of [-R * 1.2, R * 1.2]) g.tri([q[0], q[1] + y, q[2]], [q[0] + v[j][0], q[1], q[2] + v[j][2]], [q[0] + v[(j + 1) % 4][0], q[1], q[2] + v[(j + 1) % 4][2]], [v[j][0], y, v[j][2]], cc); }
  return g.done();
}
/** Broad leafy crown made of leaf cards. */
export function tree(h: number, spread: number, seed: number, cards: number, cols: [string, string, string]): THREE.BufferGeometry {
  const r = rng(seed), g = new G(), tr = new THREE.Color('#5d4634'), C = cols.map(c => new THREE.Color(c)), K = 6; for (let k = 0; k < K; k++) { const u = (k / K) * 6.2832, v = ((k + 1) / K) * 6.2832, n = [Math.cos(u), 0, Math.sin(u)]; g.tri([Math.cos(u) * 0.16, 0, Math.sin(u) * 0.16], [Math.cos(u) * 0.11, h * 0.62, Math.sin(u) * 0.11], [Math.cos(v) * 0.16, 0, Math.sin(v) * 0.16], n, tr); g.tri([Math.cos(v) * 0.16, 0, Math.sin(v) * 0.16], [Math.cos(u) * 0.11, h * 0.62, Math.sin(u) * 0.11], [Math.cos(v) * 0.11, h * 0.62, Math.sin(v) * 0.11], n, tr); }
  const L = Array.from({ length: 7 }, () => [(r() - 0.5) * spread * 1.1, h * (0.68 + r() * 0.24), (r() - 0.5) * spread * 1.1, spread * (0.3 + r() * 0.22)]);
  for (let i = 0; i < cards; i++) { const q = L[i % 7], a = r() * 6.2832, y = r() * 2 - 0.85, s = Math.sqrt(Math.max(0, 1 - y * y * 0.9)), n = [Math.cos(a) * s, y, Math.sin(a) * s], rr = q[3] * (0.82 + r() * 0.24), p = [q[0] + n[0] * rr, q[1] + n[1] * rr * 0.72, q[2] + n[2] * rr], z = 0.17 + r() * 0.16, t1 = r() * 6.28, col = mix(mix(C[0], C[1], Math.max(0, y * 0.5 + 0.5)), C[2], r() * 0.45), e = (k: number) => [p[0] + Math.cos(t1 + k) * z, p[1] + Math.sin(t1 * 1.7 + k) * z * 0.7, p[2] + Math.sin(t1 + k) * z]; g.tri(e(0), e(2.1), e(4.2), [n[0] * 0.8, n[1] * 0.6 + 0.5, n[2] * 0.8], col); }
  return g.done();
}

/** A little clump of grass blades, base at y = 0. */
export function tuft(seed: number, h = 0.3, n = 9): THREE.BufferGeometry {
  const r = rng(seed), P: number[] = [], N: number[] = [], C: number[] = [], lo = new THREE.Color('#3f5a24'), hi = new THREE.Color('#b9c060');
  for (let i = 0; i < n; i++) { const a = r() * 6.283, q = r() * 0.1, x = Math.cos(a) * q, z = Math.sin(a) * q, l = 0.06 + r() * 0.16, k = h * (0.6 + r() * 0.6), w = 0.016 + r() * 0.014, dx = Math.cos(a), dz = Math.sin(a); P.push(x - dz * w, 0, z + dx * w, x + dz * w, 0, z - dx * w, x + dx * l, k, z + dz * l); for (const c of [lo, lo, hi]) { N.push(dx * 0.5, 0.86, dz * 0.5); C.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(Array.from({ length: P.length / 3 }, (_, i) => i)); return g;
}
