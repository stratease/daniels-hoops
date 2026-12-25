// Small geometry toolbox shared by the head, hair and headwear builders.
import * as THREE from 'three';

export type V3 = [number, number, number];
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const gauss = (d: number, s: number) => Math.exp(-(d * d) / (s * s));
export const gauss2 = (dx: number, dy: number, sx: number, sy: number) => Math.exp(-(dx * dx) / (sx * sx) - (dy * dy) / (sy * sy));
export const smax = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
export const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);   // Math.hypot is several times slower
export const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Cheap smooth 3D value noise, -1..1. */
export function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  const h = (i: number, j: number, k: number) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) & 0xffff) / 32767.5 - 1; };
  const a = lerp(lerp(h(xi, yi, zi), h(xi + 1, yi, zi), u), lerp(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v);
  const b = lerp(lerp(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), lerp(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v);
  return lerp(a, b, w);
}

export type RGB = [number, number, number];
export const hex = (s: string): RGB => { const n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mixc = (a: string, b: string, t: number): string => { const p = hex(a), q = hex(b); return `#${[0, 1, 2].map(i => Math.round(lerp(p[i], q[i], clamp(t))).toString(16).padStart(2, '0')).join('')}`; };
export const rgba = (s: string, a: number) => { const c = hex(s); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
/** sRGB hex to linear floats, for vertex colours. */
export const lin = (s: string): RGB => hex(s).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }) as RGB;

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!];
}
export function texture(c: HTMLCanvasElement, o: { srgb?: boolean; repeat?: boolean; aniso?: number } = {}): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = o.aniso ?? 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

/** Growing buffer of vertices in normalised head space; `toGeometry` moves it into character space with skin weights. */
export class Buf {
  p: number[] = []; n: number[] = []; uv: number[] = []; c: number[] = []; idx: number[] = []; bone: number[] = []; w: number[] = []; a: number[] = []; alpha = 1;
  /** current bone slots written with each vertex: [bone, weight, bone, weight] (indices into rig.list + extraBones) */
  skin: [number, number, number, number] = [5, 1, 0, 0];
  get count() { return this.p.length / 3; }
  v(p: V3, n: V3, u = 0, v = 0, c: RGB = [1, 1, 1]): number {
    this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.uv.push(u, v); this.c.push(c[0], c[1], c[2]); this.a.push(this.alpha);
    this.bone.push(this.skin[0], this.skin[2], 0, 0); this.w.push(this.skin[1], this.skin[3], 0, 0); return this.p.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number) { this.idx.push(a, b, c, a, c, d); }
  /** Rows x cols patch from a position function; normals from the mesh. `wrap` closes the columns. */
  grid(rows: number, cols: number, f: (r: number, c: number) => { p: V3; u?: number; v?: number; c?: RGB }, o: { flip?: boolean; wrap?: boolean } = {}): number {
    const s = this.count;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) { const q = f(r, c); this.v(q.p, [0, 0, 0], q.u ?? c / cols, q.v ?? r / rows, q.c); }
    const at = (r: number, c: number) => s + r * (cols + 1) + c;
    const i0 = this.idx.length;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) o.flip ? this.quad(at(r, c), at(r + 1, c), at(r + 1, c + 1), at(r, c + 1)) : this.quad(at(r, c), at(r, c + 1), at(r + 1, c + 1), at(r + 1, c));
    this.normals(s, i0, o.wrap ? v => { const k = (v - s) % (cols + 1); return k === cols ? v - cols : v; } : undefined);
    return s;
  }
  /** Area weighted normals for vertices >= s using triangles from index i0. */
  normals(s: number, i0: number, weld?: (v: number) => number) {
    const n = this.n, p = this.p, W = weld ?? ((v: number) => v);
    for (let i = i0; i < this.idx.length; i += 3) {
      const a = this.idx[i], b = this.idx[i + 1], c = this.idx[i + 2];
      const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const q of [a, b, c]) { const k = W(q) * 3; n[k] += nx; n[k + 1] += ny; n[k + 2] += nz; }
    }
    for (let v = s; v < this.count; v++) { const k = W(v) * 3, l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; if (W(v) === v) { n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; } }
    if (weld) for (let v = s; v < this.count; v++) { const k = W(v); if (k !== v) for (let j = 0; j < 3; j++) n[v * 3 + j] = n[k * 3 + j]; }
  }
  /** Tapered tube along a path. `r(t)` radius, `sides` >= 2 (2 = flat ribbon, needs a double sided material). */
  tube(path: V3[], r: (t: number) => number, sides: number, o: { c?: (t: number, a: number) => RGB; u0?: number; u1?: number; vScale?: number; v?: (t: number) => number; up?: V3; flat?: number; cap?: boolean } = {}) {
    const N = path.length - 1, s = this.count, up0 = o.up ?? [0.31, 0.8, 0.51] as V3; let nrm: V3 = norm(cross(norm(sub(path[1], path[0])), up0));
    for (let i = 0; i <= N; i++) {
      const t = i / N, d = norm(sub(path[Math.min(N, i + 1)], path[Math.max(0, i - 1)]));
      nrm = norm(add(nrm, d, -dot(nrm, d))); const bi = cross(d, nrm), rad = r(t);
      for (let k = 0; k <= sides; k++) {
        const a = sides === 2 ? (k === 0 ? 0 : k === 1 ? Math.PI / 2 : Math.PI) : (k / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a) * (o.flat ?? 1);
        const off: V3 = [nrm[0] * ca + bi[0] * sa, nrm[1] * ca + bi[1] * sa, nrm[2] * ca + bi[2] * sa];
        const nn: V3 = o.flat ? norm([nrm[0] * ca * o.flat + bi[0] * Math.sin(a), nrm[1] * ca * o.flat + bi[1] * Math.sin(a), nrm[2] * ca * o.flat + bi[2] * Math.sin(a)]) : off;
        this.v(add(path[i], off, rad), nn, lerp(o.u0 ?? 0, o.u1 ?? 1, k / sides), o.v ? o.v(t) : t * (o.vScale ?? 1), o.c?.(t, k / sides) ?? [1, 1, 1]);
      }
    }
    const m = sides + 1;
    for (let i = 0; i < N; i++) for (let k = 0; k < sides; k++) this.quad(s + i * m + k, s + i * m + k + 1, s + (i + 1) * m + k + 1, s + (i + 1) * m + k);
    if (o.cap) for (let k = 1; k < sides - 1; k++) this.tri(s + N * m, s + N * m + k, s + N * m + k + 1);
  }
  /** Ellipsoid blob with optional displacement. */
  blob(c: V3, r: V3, lat: number, lon: number, o: { c?: (d: V3) => RGB; d?: (d: V3) => number; uv?: (d: V3) => [number, number]; from?: number; to?: number } = {}) {
    const a0 = o.from ?? 0, a1 = o.to ?? Math.PI;
    this.grid(lat, lon, (i, j) => { const a = lerp(a0, a1, i / lat), b = (j / lon) * Math.PI * 2, d: V3 = [Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b)], k = 1 + (o.d?.(d) ?? 0);
      const uv = o.uv?.(d); return { p: [c[0] + d[0] * r[0] * k, c[1] + d[1] * r[1] * k, c[2] + d[2] * r[2] * k], u: uv?.[0], v: uv?.[1], c: o.c?.(d) }; }, { wrap: true, flip: true });
  }
  toGeometry(T: (x: number, y: number, z: number) => V3, rgba = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), N = this.count, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const q = T(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]); pos[i * 3] = q[0]; pos[i * 3 + 1] = q[1]; pos[i * 3 + 2] = q[2]; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2)); g.setAttribute('color', rgba ? new THREE.BufferAttribute(Float32Array.from({ length: N * 4 }, (_, i) => (i % 4 === 3 ? this.a[i >> 2] : this.c[(i >> 2) * 3 + (i % 4)])), 4) : new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(this.bone), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(this.w), 4));
    g.setIndex(N > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    return g;
  }
}
