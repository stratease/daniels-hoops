// Collects a whole street into a handful of merged meshes and bakes sun, sky, lamps, occlusion into vertex colours.
// Baked meshes are unlit at run time, so scenery costs almost nothing and night courts can use dozens of lamps.
import * as THREE from 'three';
import { litMat } from './mat';
import { TILE, clamp, rng, smooth, type UV } from './tex';

export type V3 = [number, number, number];
export interface Lamp { p: V3; c: V3; r: number; dir?: V3; cone?: number }        // c = linear colour * intensity at 1 m
export interface BakeEnv {
  sunDir: V3; sun: V3; sky: V3; ground: V3; bounce?: V3; lamps: Lamp[];
  haze: { a: V3; b: V3; dir: V3; start: number; end: number; max: number };        // a = away from the glow, b = toward it
}
export interface Add {
  p?: V3; r?: V3; s?: V3 | number;
  c?: THREE.ColorRepresentation; top?: THREE.ColorRepresentation;                  // vertical gradient c -> top
  m?: string; uv?: UV | 'world' | 'keep'; tile?: number;
  e?: number;                                                                     // emissive: colour * e, not baked
  tw?: number;                                                                    // twinkle amount 0..1 (random phase)
  sway?: number; hang?: boolean; phase?: number;                                                  // sway metres at the top of the part (scaled by local height)
  ao?: number; solid?: boolean; seg?: number; shade?: number; vary?: number; noSun?: boolean;
}
interface Bucket { pos: number[]; nor: number[]; uv: number[]; col: number[]; aux: number[]; idx: number[]; flag: number[]; pr: number[] }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _s = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color(), _c2 = new THREE.Color();

export const bakedUniforms = () => ({
  time: { value: 0 }, hazeA: { value: new THREE.Vector3() }, hazeB: { value: new THREE.Vector3() }, hazeDir: { value: new THREE.Vector3(-1, 0, 0) }, hazeP: { value: new THREE.Vector3(20, 90, 0.8) },
  wind: { value: 1 }, gain: { value: 1 }, hype: { value: 0 },
});
export type BakedUniforms = ReturnType<typeof bakedUniforms>;

const BVERT = `attribute vec4 aux; attribute vec3 tint; varying vec2 vUv; varying vec3 vCol; varying vec4 vHaze; uniform float time, wind, hype; uniform vec3 hazeA, hazeB, hazeDir, hazeP;
void main() { vUv = uv; vec3 p = position;
  if ( aux.x > 0.0 ) { float ph = aux.y * 6.2831; p.x += aux.x * wind * ( sin( time * 1.1 + ph + p.z * 0.35 ) * 0.7 + sin( time * 2.7 + ph * 2.3 + p.x ) * 0.3 ); p.z += aux.x * wind * 0.6 * sin( time * 1.6 + ph * 1.7 + p.x * 0.4 ); p.y += aux.x * wind * 0.25 * sin( time * 2.1 + ph * 3.1 ); }
  float tw = 1.0; if ( aux.z > 0.0 ) { float s = sin( time * ( 1.3 + aux.y * 2.2 ) + aux.y * 40.0 ); tw = 1.0 - aux.z * ( 0.5 - 0.5 * s ) ; tw = mix( tw, 1.35 + 0.6 * sin( time * 9.0 + aux.y * 30.0 ), hype * aux.z * 0.7 ); }
  vCol = tint * tw; vec4 w = modelMatrix * vec4( p, 1.0 ); vec3 d = w.xyz - cameraPosition; float l = length( d ); d /= max( l, 0.01 );
  float g = pow( clamp( dot( d, hazeDir ) * 0.5 + 0.5, 0.0, 1.0 ), 3.0 ); vHaze = vec4( mix( hazeA, hazeB, g ), clamp( ( l - hazeP.x ) / ( hazeP.y - hazeP.x ), 0.0, 1.0 ) ); vHaze.a = hazeP.z * ( 1.0 - exp( -2.4 * vHaze.a ) ) * ( 1.0 - 0.75 * clamp( aux.w, 0.0, 1.0 ) );
  gl_Position = projectionMatrix * viewMatrix * w; }`;
const BFRAG = `uniform sampler2D map; uniform float gain; uniform vec3 mode; varying vec2 vUv; varying vec3 vCol; varying vec4 vHaze;
void main() { vec4 t = texture2D( map, vUv ); 
#ifdef SOFT
  if ( mode.x > 0.0 ) { t.a = smoothstep( mode.x - fwidth( t.a ) * 0.6, mode.x + fwidth( t.a ) * 0.6 + 0.001, t.a ); if ( t.a < 0.5 ) discard; }
#endif
  vec3 c = t.rgb * vCol * gain; c = mix( c, vHaze.rgb, vHaze.a ); gl_FragColor = vec4( c, 1.0 );
#ifdef SOFT
  if ( mode.y > 0.5 ) gl_FragColor.a = t.a; if ( mode.z > 0.5 ) gl_FragColor = vec4( t.rgb * t.a * vCol * gain, 0.0 );
#endif
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export interface BakedOpts { blend?: boolean; cut?: number; add?: boolean; side?: THREE.Side; gain?: number }
export function bakedMaterial(map: THREE.Texture, u: BakedUniforms, o: BakedOpts = {}): THREE.ShaderMaterial {
  // Just two programs: plain, and one double sided program whose cut / blend / add behaviour comes from a uniform.
  const soft = !!(o.blend || o.add || o.cut || o.side === THREE.DoubleSide), mix = !!(o.blend || o.add);
  return new THREE.ShaderMaterial({ vertexShader: BVERT, fragmentShader: BFRAG, defines: soft ? { SOFT: '' } : {}, uniforms: { ...u, map: { value: map }, mode: { value: new THREE.Vector3(o.cut ?? 0, o.blend ? 1 : 0, o.add ? 1 : 0) }, ...(o.gain ? { gain: { value: o.gain } } : {}) }, side: soft ? THREE.DoubleSide : THREE.FrontSide,
    transparent: mix, depthWrite: !mix, blending: o.add ? THREE.CustomBlending : o.blend ? THREE.NormalBlending : soft ? THREE.NoBlending : THREE.NormalBlending, ...(o.add ? { blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } : {}) });
}

export class Builder {
  private b = new Map<string, Bucket>(); private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private boxes: number[] = []; readonly mats = new Map<string, { map: () => THREE.Texture; o?: BakedOpts; order?: number; lit?: { rough: number; metal?: number }; caster?: boolean }>(); r = rng(1234);
  constructor(readonly env: BakeEnv, readonly u: BakedUniforms) {
    for (const k of ['white', 'plaster', 'concrete', 'brick', 'corrugated', 'shutter', 'wood', 'asphalt', 'dirt', 'snow'] as const) this.mats.set(k, { map: TILE[k] });
    this.mats.set('chain', { map: TILE.chain, o: { blend: true, side: THREE.DoubleSide }, order: 6 });
    this.mats.set('lit', { map: TILE.white, lit: { rough: 0.62 } }); this.mats.set('metal', { map: TILE.white, lit: { rough: 0.38, metal: 0.35 } }); this.mats.set('caster', { map: TILE.white, caster: true });
    this.mats.set('leaf', { map: TILE.white, o: { side: THREE.DoubleSide } });
    this.mats.set('glow', { map: TILE.white });
    u.hazeA.value.set(...env.haze.a); u.hazeB.value.set(...env.haze.b); u.hazeDir.value.set(...env.haze.dir).normalize(); u.hazeP.value.set(env.haze.start, env.haze.end, env.haze.max);
  }
  at(p: V3, r: V3 | number, f: () => void, s: number | V3 = 1) { const rr: V3 = typeof r === 'number' ? [0, r, 0] : r, ss: V3 = typeof s === 'number' ? [s, s, s] : s; const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rr)), new THREE.Vector3(...ss)); this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m)); f(); this.stack.pop(); }
  /** Blocks sun and sky for baking (world aligned box). */
  occ(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) { this.boxes.push(x0, y0, z0, x1, y1, z1); }
  private big: number[] = [];
  private bucket(n: string) { let k = this.b.get(n); if (!k) { k = { pos: [], nor: [], uv: [], col: [], aux: [], idx: [], flag: [], pr: [] }; this.b.set(n, k); } return k; }

  // Small parts and foliage share a light probe (centre, half size, baked colour for the six axes) instead of tracing rays per vertex.
  private probes: { c: V3; h: V3; f: number; cube: Float32Array | null }[] = []; private cells = new Map<number, number>();
  private cell(x: number, y: number, z: number, f: number): number { const S = 0.65, a = Math.floor(x / S), b = Math.floor(y / S), c = Math.floor(z / S), key = ((a + 512) * 1024 + (c + 512)) * 256 + (b + 16); let i = this.cells.get(key); if (i === undefined) { i = this.probes.length; this.probes.push({ c: [(a + 0.5) * S, (b + 0.5) * S, (c + 0.5) * S], h: [0, 0, 0], f, cube: null }); this.cells.set(key, i); } return i; }
  private face(p: { c: V3; h: V3; f: number; cube: Float32Array | null }, a: number, s: number): number {
    const c = (p.cube ??= new Float32Array(18).fill(-1)), at = (a * 2 + s) * 3; if (c[at] < 0) { const d: V3 = [0, 0, 0], q: V3 = [p.c[0], p.c[1], p.c[2]], l: V3 = [0, 0, 0]; d[a] = s ? -1 : 1; q[a] += d[a] * p.h[a]; this.irradiance(q, d, p.f > 9 ? (p.f - 10) * 2 : p.f, l, p.f < 9); c.set(l, at); } return at;
  }
  private probe(i: number, n: V3, out: V3) {
    const p = this.probes[i]; out[0] = out[1] = out[2] = 0; for (let a = 0; a < 3; a++) { const w = n[a] * n[a]; if (w < 0.01) continue; const at = this.face(p, a, n[a] < 0 ? 1 : 0), c = p.cube!; out[0] += c[at] * w; out[1] += c[at + 1] * w; out[2] += c[at + 2] * w; }
  }

  geo(g: THREE.BufferGeometry, o: Add = {}): this {
    const k = this.bucket(o.m ?? 'white'), P = g.attributes.position, pa = P.array, na = g.attributes.normal.array, ua = g.attributes.uv.array, I = g.index, base = k.pos.length / 3;
    const s: V3 = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
    _m.compose(_v.set(...(o.p ?? [0, 0, 0])), _q.setFromEuler(_e.set(...(o.r ?? [0, 0, 0]))), _s.set(...s)); _m.premultiply(this.stack[this.stack.length - 1]); _nm.getNormalMatrix(_m);
    let y0 = 1e9, y1 = -1e9; for (let i = 1; i < pa.length; i += 3) { const y = pa[i]; if (y < y0) y0 = y; if (y > y1) y1 = y; } const dy = Math.max(1e-5, y1 - y0);
    _c.set(o.c ?? '#ffffff'); if (o.vary) { const v = 1 + (this.r() - 0.5) * 2 * o.vary; _c.multiplyScalar(v); } const hasTop = o.top !== undefined; if (hasTop) _c2.set(o.top!);
    const e = o.e ?? 0, uvm = o.uv ?? 'world', tile = o.tile ?? 2, ph = o.phase ?? this.r(), sh = o.shade ?? 1, mk = e ? e : sh; const vc = g.attributes.color;
    let x0 = 1e9, X1 = -1e9, Y0 = 1e9, Y1 = -1e9, z0 = 1e9, Z1 = -1e9;
    for (let i = 0; i < P.count; i++) {
      const j = i * 3, lx = pa[j], ly = pa[j + 1], lz = pa[j + 2], nx = na[j], ny = na[j + 1], nz = na[j + 2];
      _v.set(lx, ly, lz).applyMatrix4(_m); _n.set(nx, ny, nz).applyMatrix3(_nm).normalize(); k.pos.push(_v.x, _v.y, _v.z); k.nor.push(_n.x, _n.y, _n.z);
      if (_v.x < x0) x0 = _v.x; if (_v.x > X1) X1 = _v.x; if (_v.y < Y0) Y0 = _v.y; if (_v.y > Y1) Y1 = _v.y; if (_v.z < z0) z0 = _v.z; if (_v.z > Z1) Z1 = _v.z;
      if (uvm === 'world') { const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), X = lx * s[0], Y = ly * s[1], Z = lz * s[2]; if (ay >= ax && ay >= az) k.uv.push(X / tile, Z / tile); else if (ax >= az) k.uv.push(Z / tile, Y / tile); else k.uv.push(X / tile, Y / tile); }
      else if (uvm === 'keep') k.uv.push(ua[i * 2], ua[i * 2 + 1]); else k.uv.push(uvm[0] + (uvm[2] - uvm[0]) * ua[i * 2], uvm[1] + (uvm[3] - uvm[1]) * ua[i * 2 + 1]);
      const h = (ly - y0) / dy; let r = _c.r, gg = _c.g, b = _c.b; if (hasTop) { r += (_c2.r - r) * h; gg += (_c2.g - gg) * h; b += (_c2.b - b) * h; } if (vc) { r *= vc.getX(i); gg *= vc.getY(i); b *= vc.getZ(i); }
      k.col.push(r * mk, gg * mk, b * mk); k.aux.push(o.sway ? (o.hang ? o.sway * (1 - h) * (1 - h) + 0.004 : o.sway * h * h) : 0, ph, o.tw ?? 0, e ? 1 : 0); k.flag.push(e ? -1 : (o.ao ?? 1) * (o.noSun ? 0.5 : 1) + (o.noSun ? 10 : 0));
    }
    const fl = k.flag[base], small = P.count > 30 && Math.max(X1 - x0, Y1 - Y0, Z1 - z0) < 0.95, leafy = P.count > 200 && (o.m === 'leaf' || o.m === 'cut');
    if (e || !(small || leafy)) for (let i = 0; i < P.count; i++) k.pr.push(-1); else if (leafy) for (let j = base * 3; j < k.pos.length; j += 3) k.pr.push(this.cell(k.pos[j], k.pos[j + 1], k.pos[j + 2], fl)); else { const id = this.probes.length; this.probes.push({ c: [(x0 + X1) / 2, (Y0 + Y1) / 2, (z0 + Z1) / 2], h: [(X1 - x0) / 2, (Y1 - Y0) / 2, (Z1 - z0) / 2], f: fl, cube: null }); for (let i = 0; i < P.count; i++) k.pr.push(id); }
    if (I) for (let i = 0; i < I.count; i++) k.idx.push(base + I.getX(i)); else for (let i = 0; i < P.count; i++) k.idx.push(base + i);
    if (o.solid) this.boxes.push(x0, Y0, z0, X1, Y1, Z1);
    return this;
  }
  /** Box centred on x/z, sitting on y = p[1]. Large faces are subdivided so baked light has something to land on. */
  box(w: number, h: number, d: number, o: Add = {}): this {
    const seg = o.seg ?? 1.1, n = (v: number) => clamp(Math.round(v / seg), 1, 24), g = new THREE.BoxGeometry(w, h, d, n(w), n(h), n(d)); g.translate(0, h / 2, 0);
    return this.geo(g, { solid: Math.min(w, h, d) > 0.12 && Math.max(w, h, d) > 0.6 && !o.e, ...o });
  }
  cyl(r0: number, r1: number, h: number, o: Add & { n?: number; open?: boolean; hs?: number } = {}): this { const g = new THREE.CylinderGeometry(r1, r0, h, o.n ?? 10, o.hs ?? clamp(Math.round(h / 1.2), 1, 12), !!o.open); g.translate(0, h / 2, 0); return this.geo(g, o); }
  ball(r: number, o: Add & { n?: number } = {}): this { const n = o.n ?? 10; return this.unit('s' + n, () => new THREE.SphereGeometry(1, n, Math.max(4, (n * 0.6) | 0)), r, o); }
  /** Tiny faceted bead: bulbs, leaves, berries. */
  gem(r: number, o: Add = {}): this { return this.unit('i', () => new THREE.IcosahedronGeometry(1, 0), r, o); }
  // Street dressing repeats the same little shapes thousands of times, so build each once and scale it.
  private units = new Map<string, THREE.BufferGeometry>();
  private unit(key: string, make: () => THREE.BufferGeometry, r: number, o: Add): this { let g = this.units.get(key); if (!g) this.units.set(key, (g = make())); const s = o.s ?? 1; return this.geo(g, { ...o, s: typeof s === 'number' ? s * r : [s[0] * r, s[1] * r, s[2] * r] }); }
  /** Soft cap of snow, w x d, sitting on y = p[1]. */
  cap(w: number, d: number, h: number, o: Add = {}): this { const lo = w < 0.5; return this.unit(lo ? 'c0' : 'c1', () => { const g = new THREE.SphereGeometry(1, lo ? 7 : 12, lo ? 2 : 4, 0, 6.3, 0, Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = P.getX(i), c = P.getZ(i), f = Math.max(Math.abs(a), Math.abs(c)) / (Math.hypot(a, c) || 1) || 1; P.setXYZ(i, (a / f) * 0.5, Math.pow(Math.max(0, P.getY(i)), 0.6) * 0.5, (c / f) * 0.5); } g.computeVertexNormals(); return g; }, 1, { ...o, s: [w, h * 2, d] }); }
  /** Upright quad facing +Z, centred on p. */
  quad(w: number, h: number, o: Add = {}): this { return this.geo(new THREE.PlaneGeometry(w, h, clamp(Math.round(w / 1.2), 1, 20), clamp(Math.round(h / 1.2), 1, 12)), o); }
  /** Straight round bar between two points. */
  bar(a: V3, b: V3, r: number, o: Add & { n?: number } = {}): this { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r, r, L, o.n ?? 6, clamp(Math.round(L / 1.6), 1, 24), true); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize())); g.translate(...a); return this.geo(g, o); }
  /** Hanging cable. */
  cable(a: V3, b: V3, sag: number, r: number, o: Add & { n?: number } = {}): V3[] { const n = 14, pts: V3[] = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); this.geo(new THREE.TubeGeometry(c, 18, r, o.n ?? 4, false), o); return pts; }
  /** Horizontal grid that catches baked light. */
  ground(x0: number, z0: number, x1: number, z1: number, y: number, o: Add = {}): this { const w = x1 - x0, d = z1 - z0, seg = o.seg ?? 1, g = new THREE.PlaneGeometry(w, d, clamp(Math.round(w / seg), 1, 90), clamp(Math.round(d / seg), 1, 60)); g.rotateX(-Math.PI / 2); return this.geo(g, { ...o, p: [(x0 + x1) / 2, y, (z0 + z1) / 2] }); }

  private grid = new Map<number, number[]>();
  private indexBoxes() { this.grid.clear(); const B = this.boxes; this.big = []; for (let i = 0; i < B.length; i += 6) if (B[i + 4] > 1.4 && (B[i + 3] - B[i]) * (B[i + 4] - B[i + 1]) + (B[i + 5] - B[i + 2]) * (B[i + 4] - B[i + 1]) + (B[i + 3] - B[i]) * (B[i + 5] - B[i + 2]) > 2.2) this.big.push(i); for (let i = 0; i < B.length; i += 6) { for (let x = Math.floor((B[i] - 2.5) / 4); x <= Math.floor((B[i + 3] + 2.5) / 4); x++) for (let z = Math.floor((B[i + 2] - 2.5) / 4); z <= Math.floor((B[i + 5] + 2.5) / 4); z++) { const k = (x + 500) * 1000 + z + 500; let l = this.grid.get(k); if (!l) this.grid.set(k, (l = [])); l.push(i); } } }
  private hit(list: number[] | null, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number): number {
    const B = this.boxes, ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9), n = list ? list.length : B.length / 6; let best = far;
    for (let q = 0; q < n; q++) { const i = list ? list[q] : q * 6; let a = (B[i] - ox) * ix, b = (B[i + 3] - ox) * ix, lo = a < b ? a : b, hi = a < b ? b : a; a = (B[i + 1] - oy) * iy; b = (B[i + 4] - oy) * iy; let l = a < b ? a : b, h = a < b ? b : a; if (l > lo) lo = l; if (h < hi) hi = h; if (lo > hi) continue; a = (B[i + 2] - oz) * iz; b = (B[i + 5] - oz) * iz; l = a < b ? a : b; h = a < b ? b : a; if (l > lo) lo = l; if (h < hi) hi = h; if (lo > hi || lo <= 0.001) continue; if (lo < best) best = lo; }
    return best;
  }
  /** Incoming light at a point. `floorY` darkens creases near the ground. */
  irradiance(p: V3, n: V3, ao = 1, out: V3 = [0, 0, 0], sun = true): V3 {
    const E = this.env, up = n[1] * 0.5 + 0.5; let occ = 0; const ox = p[0] + n[0] * 0.04, oy = p[1] + n[1] * 0.04, oz = p[2] + n[2] * 0.04;
    if (ao > 0 && this.boxes.length) { const l = this.grid.get((Math.floor(p[0] / 4) + 500) * 1000 + Math.floor(p[2] / 4) + 500); if (l && l.length < 90) { for (let i = 0; i < DIRS.length; i += 3) { const x = n[0] * 0.8 + DIRS[i], y = n[1] * 0.8 + DIRS[i + 1], z = n[2] * 0.8 + DIRS[i + 2], q = 1 / Math.sqrt(x * x + y * y + z * z), t = this.hit(l, ox, oy, oz, x * q, y * q, z * q, 2.4); occ += 1 - t / 2.4; if (y * q < 0 && oy > 0) { const tg = oy / -(y * q); if (tg < 2.4 && tg < t) occ += (1 - tg / 2.4) * 0.45; } } occ = Math.min(1, occ / (DIRS.length / 3) * 1.35); } }
    const a = 1 - occ * ao * 0.85, k = a / Math.PI; for (let i = 0; i < 3; i++) out[i] = (E.ground[i] + (E.sky[i] - E.ground[i]) * up) * k;
    const d = E.sunDir, nl = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; if (sun && nl > 0) { let v = 0; if (nl > 0.02) for (let j = 0; j < 3; j++) { const jx = d[0] + JIT[j][0], jy = d[1] + JIT[j][1], jz = d[2] + JIT[j][2]; if (this.hit(this.big, ox, oy, oz, jx, jy, jz, 60) >= 60) v += 1 / 3; } const s = (nl * v) / Math.PI; out[0] += E.sun[0] * s; out[1] += E.sun[1] * s; out[2] += E.sun[2] * s; }
    for (const L of E.lamps) { const x = L.p[0] - p[0], y = L.p[1] - p[1], z = L.p[2] - p[2], d2 = x * x + y * y + z * z, r2 = L.r * L.r; if (d2 > r2) continue; const D = Math.sqrt(d2) + 1e-4, c = (n[0] * x + n[1] * y + n[2] * z) / D; let f = clamp(c * 0.8 + 0.2); if (f <= 0) continue; const w = 1 - d2 / r2; f *= (w * w) / (d2 + 0.35); if (L.dir) { const cs = -(x * L.dir[0] + y * L.dir[1] + z * L.dir[2]) / D; f *= smooth(L.cone! - 0.25, L.cone! + 0.1, cs); } f *= (1 - occ * 0.6) / Math.PI; out[0] += L.c[0] * f; out[1] += L.c[1] * f; out[2] += L.c[2] * f; }
    return out;
  }
  prepare() { this.indexBoxes(); }
  /** Sky visibility on the ground, for contact darkening on the floor. */
  openness(p: V3): number { const l = this.grid.get((Math.floor(p[0] / 4) + 500) * 1000 + Math.floor(p[2] / 4) + 500); if (!l) return 1; let o = 0; for (let i = 0; i < 12; i++) { const a = i * 2.39996, y = 0.25 + (i / 12) * 0.7, q = Math.sqrt(1 - y * y); o += 1 - this.hit(l, p[0], 0.02, p[2], Math.cos(a) * q, y, Math.sin(a) * q, 2.4) / 2.4; } return clamp(1 - (o / 12) * 1.25, 0.15, 1); }
  get vertexCount() { let n = 0; this.b.forEach(k => (n += k.pos.length / 3)); return n; }

  /** Bakes and returns the meshes. Yields between buckets so a loading screen can breathe. */
  async build(group: THREE.Object3D, pause: () => Promise<void>): Promise<void> {
    this.indexBoxes(); const L: V3 = [0, 0, 0], P: V3 = [0, 0, 0], NN: V3 = [0, 1, 0]; let t = performance.now();
    for (const [name, k] of this.b) {
      const n = k.pos.length / 3, col = new Float32Array(k.col), d = this.mats.get(name); if (!d) throw new Error('no material ' + name);
      if (d.lit || d.caster) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(k.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(k.nor), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(k.uv), 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(k.idx);
        const m = new THREE.Mesh(g, litMat({ map: d.map(), rough: d.lit?.rough ?? 1, metal: d.lit?.metal }));
        if (d.caster) { const q = m.material as THREE.Material; q.colorWrite = q.depthWrite = false; q.shadowSide = THREE.DoubleSide; }
        m.name = 'lit-' + name; m.castShadow = true; m.receiveShadow = !d.caster; m.matrixAutoUpdate = false; if (d.caster) m.frustumCulled = false; group.add(m); continue;
      }
      for (let i = 0; i < n; i++) { let f = k.flag[i]; if (f < 0) continue; const sun = f < 9; if (!sun) f = (f - 10) * 2; const j = i * 3; P[0] = k.pos[j]; P[1] = k.pos[j + 1]; P[2] = k.pos[j + 2]; NN[0] = k.nor[j]; NN[1] = k.nor[j + 1]; NN[2] = k.nor[j + 2]; if (k.pr[i] >= 0) this.probe(k.pr[i], NN, L); else this.irradiance(P, NN, f, L, sun); col[j] *= L[0]; col[j + 1] *= L[1]; col[j + 2] *= L[2];
        if ((i & 2047) === 0 && performance.now() - t > 24) { await pause(); t = performance.now(); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(k.pos), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(k.uv), 2)); g.setAttribute('tint', new THREE.BufferAttribute(col, 3)); g.setAttribute('aux', new THREE.BufferAttribute(new Float32Array(k.aux), 4));
      g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(k.idx), 1) : new THREE.BufferAttribute(new Uint16Array(k.idx), 1));
      const m = new THREE.Mesh(g, bakedMaterial(d.map(), this.u, d.o)); m.name = 'baked-' + name; m.matrixAutoUpdate = false; if (d.order) m.renderOrder = d.order; group.add(m);
    }
    this.b.clear(); this.probes.length = 0; this.cells.clear();
  }
}
const DIRS = (() => { const r: number[] = [], n = 9; for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996; r.push(Math.cos(a) * q, y, Math.sin(a) * q); } return r; })();
const JIT: V3[] = [[0.02, 0.01, 0.015], [-0.018, 0.015, -0.01], [0.004, -0.02, -0.018]];
export const lin = (c: THREE.ColorRepresentation, k = 1): V3 => { const q = new THREE.Color(c); return [q.r * k, q.g * k, q.b * k]; };
