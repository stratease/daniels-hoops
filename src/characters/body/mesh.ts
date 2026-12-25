// A small mesh builder. POINTS carry position and skin weights and share one smooth normal; VERTICES add texture data, so
// texture seams never show up in the shading.
import * as THREE from 'three';
import { clamp, cross, norm, type RGB, type V3 } from './util';

export type Weigh = (x: number, y: number, z: number, w: Float32Array) => void;
/** Texture data of one vertex: atlas uv, fabric tile coordinates (metres), fabric layer, wrinkle strength, colour. */
export interface VD { u: number; v: number; s: number; t: number; layer: number; wr: number; c: RGB }

export class Builder {
  pos: number[] = []; wi: number[] = []; ww: number[] = [];
  vp: number[] = []; uv: number[] = []; fab: number[] = []; col: number[] = []; idx: number[] = [];
  weigh: Weigh = () => {};
  /** Low quality: trims are made with fewer steps. */
  lod = false;
  private W: Float32Array;
  constructor(public nb: number) { this.W = new Float32Array(nb); }
  get np() { return this.pos.length / 3; }
  get nv() { return this.vp.length; }
  get tris() { return this.idx.length / 3; }

  private prune() {
    const W = this.W; let tot = 0; const I = [0, 0, 0, 0], V = [0, 0, 0, 0];
    for (let k = 0; k < this.nb; k++) { const w = W[k]; if (w < 0.004) continue;
      if (w > V[3]) { let m = 3; while (m > 0 && w > V[m - 1]) { V[m] = V[m - 1]; I[m] = I[m - 1]; m--; } V[m] = w; I[m] = k; } }
    tot = V[0] + V[1] + V[2] + V[3]; if (tot <= 0) { V[0] = tot = 1; I[0] = 1; }
    for (let k = 0; k < 4; k++) { this.wi.push(I[k]); this.ww.push(V[k] / tot); }
  }
  pt(p: V3): number { this.W.fill(0); this.weigh(p[0], p[1], p[2], this.W); this.pos.push(p[0], p[1], p[2]); this.prune(); return this.np - 1; }
  /** Point that borrows blended weights from existing points, for things that must stick to a surface. */
  ptOn(p: V3, src: number[], k: number[]): number {
    this.W.fill(0); for (let i = 0; i < src.length; i++) for (let j = 0; j < 4; j++) this.W[this.wi[src[i] * 4 + j]] += this.ww[src[i] * 4 + j] * k[i];
    this.pos.push(p[0], p[1], p[2]); this.prune(); return this.np - 1;
  }
  P(i: number): V3 { return [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]]; }
  setP(i: number, p: V3) { this.pos[i * 3] = p[0]; this.pos[i * 3 + 1] = p[1]; this.pos[i * 3 + 2] = p[2]; }
  vt(p: number, d: VD): number { this.vp.push(p); this.uv.push(d.u, d.v); this.fab.push(d.s, d.t, d.layer, d.wr); this.col.push(d.c[0], d.c[1], d.c[2]); return this.vp.length - 1; }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number) {
    // split along the shorter diagonal: rounder silhouettes on bent grids
    const P = this.pos, i = this.vp[a] * 3, j = this.vp[b] * 3, k = this.vp[c] * 3, l = this.vp[d] * 3;
    const ac = (P[i] - P[k]) ** 2 + (P[i + 1] - P[k + 1]) ** 2 + (P[i + 2] - P[k + 2]) ** 2, bd = (P[j] - P[l]) ** 2 + (P[j + 1] - P[l + 1]) ** 2 + (P[j + 2] - P[l + 2]) ** 2;
    if (ac <= bd) this.idx.push(a, b, c, a, c, d); else this.idx.push(a, b, d, b, c, d);
  }
  /** Joins two rows of vertices. Counter-clockwise seen from outside when `b` lies "above" `a` and columns run to the character's left at the front. */
  strip(a: number[], b: number[]) { for (let i = 0; i + 1 < a.length; i++) this.quad(a[i], a[i + 1], b[i + 1], b[i]); }
  fan(ring: number[], c: number, flip = false) { for (let i = 0; i + 1 < ring.length; i++) flip ? this.tri(ring[i + 1], ring[i], c) : this.tri(ring[i], ring[i + 1], c); }

  mark() { return { p: this.np, v: this.nv, i: this.idx.length }; }
  /** Copies everything since `m` to the other side of the body. `keep` maps older points that are shared across the mirror. */
  mirror(m: { p: number; v: number; i: number }, swap: Int16Array, keep?: Map<number, number>) {
    const np = this.np, nv = this.nv, ni = this.idx.length, dp = np - m.p, dv = nv - m.v;
    for (let i = m.p; i < np; i++) { this.pos.push(-this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]);
      for (let k = 0; k < 4; k++) { this.wi.push(swap[this.wi[i * 4 + k]]); this.ww.push(this.ww[i * 4 + k]); } }
    for (let i = m.v; i < nv; i++) { const p = this.vp[i]; this.vp.push(p >= m.p ? p + dp : keep?.get(p) ?? p); this.uv.push(this.uv[i * 2], this.uv[i * 2 + 1]);
      for (let k = 0; k < 4; k++) this.fab.push(this.fab[i * 4 + k]); for (let k = 0; k < 3; k++) this.col.push(this.col[i * 3 + k]); }
    for (let i = m.i; i < ni; i += 3) this.idx.push(this.idx[i] + dv, this.idx[i + 2] + dv, this.idx[i + 1] + dv);
  }
  normals(): Float32Array {
    const N = new Float32Array(this.pos.length), P = this.pos, X = this.idx, vp = this.vp;
    for (let t = 0; t < X.length; t += 3) { const a = vp[X[t]] * 3, b = vp[X[t + 1]] * 3, c = vp[X[t + 2]] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; } }
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    return N;
  }
  build(withFab: boolean): THREE.BufferGeometry {
    const n = this.nv, N = this.normals(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const p = this.vp[i];
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = this.pos[p * 3 + k]; nor[i * 3 + k] = N[p * 3 + k]; }
      for (let k = 0; k < 4; k++) { si[i * 4 + k] = this.wi[p * 4 + k]; sw[i * 4 + k] = this.ww[p * 4 + k]; } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    if (withFab) g.setAttribute('aFab', new THREE.BufferAttribute(new Float32Array(this.fab), 4));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    return g;
  }
}

/** A finished grid of points that trims (pockets, laces, buttons) can be laid on. i runs along a row (wraps when closed), j up. */
export class Sheet {
  constructor(public b: Builder, public rows: number[][], public closed: boolean) {}
  get nj() { return this.rows.length - 1; }
  at(i: number, j: number): { p: V3; n: V3; src: number[]; k: number[] } {
    const { b, rows } = this, ni = rows[0].length; j = clamp(j, 0, this.nj);
    const j0 = Math.min(Math.floor(j), this.nj - 1), fj = j - j0; let i0 = Math.floor(i); const fi = i - i0;
    const w = (q: number) => this.closed ? ((q % ni) + ni) % ni : clamp(q, 0, ni - 1);
    const a = rows[j0][w(i0)], c = rows[j0][w(i0 + 1)], d = rows[j0 + 1][w(i0)], e = rows[j0 + 1][w(i0 + 1)];
    const k = [(1 - fi) * (1 - fj), fi * (1 - fj), (1 - fi) * fj, fi * fj], src = [a, c, d, e]; const p: V3 = [0, 0, 0];
    for (let q = 0; q < 4; q++) { const P = b.P(src[q]); for (let m = 0; m < 3; m++) p[m] += P[m] * k[q]; }
    const nrm = (ii: number, jj: number): V3 => { const j2 = clamp(jj, 0, this.nj), L = b.P(rows[j2][w(ii - 1)]), R = b.P(rows[j2][w(ii + 1)]), D = b.P(rows[Math.max(0, j2 - 1)][w(ii)]), U = b.P(rows[Math.min(this.nj, j2 + 1)][w(ii)]);
      return norm(cross([R[0] - L[0], R[1] - L[1], R[2] - L[2]], [U[0] - D[0], U[1] - D[1], U[2] - D[2]])); };
    const n0 = nrm(i0, j0), n1 = nrm(i0 + 1, j0), n2 = nrm(i0, j0 + 1), n3 = nrm(i0 + 1, j0 + 1); const n: V3 = [0, 0, 0];
    for (let m = 0; m < 3; m++) n[m] = n0[m] * k[0] + n1[m] * k[1] + n2[m] * k[2] + n3[m] * k[3];
    return { p, n: norm(n), src, k };
  }
}
