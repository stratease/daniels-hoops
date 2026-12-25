// CPU blend shapes: sparse position and normal deltas, touched only when a face control really changes.
import * as THREE from 'three';

interface Target { i: Uint32Array; dp: Float32Array; dn: Float32Array }
export class Morpher {
  private t: Target[] = []; private w: number[] = []; private last: number[] = []; private used: Uint32Array = new Uint32Array(0); private lo = 0; private n = 0;
  constructor(readonly geo: THREE.BufferGeometry, private p0: Float32Array, private n0: Float32Array) {}
  add(p: Float32Array, n: Float32Array, eps: number): number {
    const id: number[] = []; for (let v = 0; v < p.length / 3; v++) { let d = 0, e = 0; for (let k = 0; k < 3; k++) { d = Math.max(d, Math.abs(p[v * 3 + k] - this.p0[v * 3 + k])); e = Math.max(e, Math.abs(n[v * 3 + k] - this.n0[v * 3 + k])); } if (d > eps || e > 0.03) id.push(v); }
    const i = new Uint32Array(id), dp = new Float32Array(id.length * 3), dn = new Float32Array(id.length * 3); id.forEach((v, q) => { for (let k = 0; k < 3; k++) { dp[q * 3 + k] = p[v * 3 + k] - this.p0[v * 3 + k]; dn[q * 3 + k] = n[v * 3 + k] - this.n0[v * 3 + k]; } });
    this.t.push({ i, dp, dn }); this.w.push(0); this.last.push(0); return this.t.length - 1;
  }
  seal() { const s = new Set<number>(); for (const t of this.t) for (const v of t.i) s.add(v); this.used = new Uint32Array([...s].sort((a, b) => a - b)); this.lo = this.used.length ? this.used[0] : 0; this.n = this.used.length ? this.used[this.used.length - 1] - this.lo + 1 : 0;
    for (const a of ['position', 'normal']) (this.geo.getAttribute(a) as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage); }
  set(k: number, w: number) { this.w[k] = w; }
  /** @returns true when buffers were rewritten */
  apply(): boolean {
    let ch = false; for (let k = 0; k < this.w.length; k++) if (Math.abs(this.w[k] - this.last[k]) > 0.004 || (this.w[k] === 0 && this.last[k] !== 0)) { ch = true; break; } if (!ch) return false;
    const pa = this.geo.getAttribute('position') as THREE.BufferAttribute, na = this.geo.getAttribute('normal') as THREE.BufferAttribute, p = pa.array as Float32Array, n = na.array as Float32Array, u = this.used, p0 = this.p0, n0 = this.n0;
    for (let q = 0; q < u.length; q++) { const j = u[q] * 3; p[j] = p0[j]; p[j + 1] = p0[j + 1]; p[j + 2] = p0[j + 2]; n[j] = n0[j]; n[j + 1] = n0[j + 1]; n[j + 2] = n0[j + 2]; }
    for (let k = 0; k < this.t.length; k++) { const w = this.w[k]; this.last[k] = w; if (w === 0) continue; const { i, dp, dn } = this.t[k]; for (let q = 0; q < i.length; q++) { const j = i[q] * 3, s = q * 3; p[j] += dp[s] * w; p[j + 1] += dp[s + 1] * w; p[j + 2] += dp[s + 2] * w; n[j] += dn[s] * w; n[j + 1] += dn[s + 1] * w; n[j + 2] += dn[s + 2] * w; } }
    pa.clearUpdateRanges(); na.clearUpdateRanges(); pa.addUpdateRange(this.lo * 3, this.n * 3); na.addUpdateRange(this.lo * 3, this.n * 3); pa.needsUpdate = na.needsUpdate = true; return true;
  }
}
