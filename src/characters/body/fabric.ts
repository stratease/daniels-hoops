// Shared procedural fabrics: one small normal/roughness array texture plus one tiling wrinkle map, and the outfit material that
// samples them. The atlas alpha doubles as a team-colour mask: alpha 1 = printed colour, 0.5 = tinted by uTeam.
import * as THREE from 'three';
import { makeMaterial } from '../materials';
import { rng } from './util';

const N = 128, LAYERS = 9;
//             jersey  mesh  twill  terry  rib   leather satin metal rubber
const TILE = [0.034, 0.05, 0.03, 0.062, 0.042, 0.085, 0.12, 0.05, 0.05];
const STR = [0.55, 1.15, 0.5, 0.85, 1.1, 0.35, 0.12, 0.1, 0.4];
const ROUGH = [0.9, 0.72, 0.88, 0.97, 0.9, 0.46, 0.56, 0.3, 0.62];
let arr: THREE.DataArrayTexture | null = null, wrk: THREE.DataTexture | null = null;

function lattice(n: number, seed: number) { const r = rng(seed), g = Float32Array.from({ length: n * n }, () => r() * 2 - 1); return (x: number, y: number) => { x = ((x % n) + n) % n; y = ((y % n) + n) % n; const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const i1 = (i + 1) % n, j1 = (j + 1) % n; const p = g[j * n + i] + (g[j * n + i1] - g[j * n + i]) * a, q = g[j1 * n + i] + (g[j1 * n + i1] - g[j1 * n + i]) * a; return p + (q - p) * b; }; }
function build() {
  const n32 = lattice(32, 5), n16 = lattice(16, 9), n64 = lattice(64, 13), T = Math.PI * 2, out = new Uint8Array(N * N * LAYERS * 4), h = new Float32Array(N * N), dk = new Float32Array(N * N);
  const f: ((u: number, v: number) => [number, number])[] = [
    (u, v) => { const x = u * 24, y = v * 30 + 0.5 * Math.abs(Math.sin(x * Math.PI)) * 1.4; return [0.5 + 0.5 * Math.cos(y * T) * (0.4 + 0.6 * Math.abs(Math.sin(x * Math.PI))), 1]; },
    (u, v) => { const x = u * 9, y = v * 9 * 1.0, o = Math.floor(y) % 2 ? 0.5 : 0; void o; const a = (x % 1) - 0.5, b = (y % 1) - 0.5, c = ((x + 0.5) % 1) - 0.5, d = ((y + 0.5) % 1) - 0.5; const r = Math.min(Math.hypot(a, b), Math.hypot(c, d)); const k = Math.min(1, Math.max(0, (r - 0.17) / 0.13)); return [k * k * (3 - 2 * k) * 1.6, 0.62 + 0.38 * k]; },
    (u, v) => { const t = ((u + v) * 22) % 1; return [0.7 * Math.sin(t * Math.PI) + 0.25 * Math.sin(u * 64 * T) * 0.5, 0.94 + 0.06 * Math.sin(t * Math.PI)]; },
    (u, v) => { const a = n64(u * 64, v * 64), b = n32(u * 32, v * 32); return [Math.abs(a) * 1.2 + b * 0.6, 0.86 + 0.14 * Math.min(1, Math.abs(a) * 1.6)]; },
    (u, v) => { const t = Math.abs(Math.sin(u * 8 * Math.PI)); return [Math.pow(t, 0.7) * 1.9 + 0.12 * Math.sin(v * 40 * T), 0.72 + 0.28 * t]; },
    (u, v) => { const a = Math.abs(n32(u * 32, v * 32)), b = Math.abs(n16(u * 16, v * 16)); return [Math.min(1, a * 3) * 0.5 + Math.min(1, b * 3) * 0.5, 1]; },
    (u, v) => [n16(u * 16, v * 4) * 0.5, 1], (u, v) => [n32(u * 32, v * 32) * 0.2, 1], (u, v) => [n64(u * 64, v * 64) * 0.4, 1]];
  for (let l = 0; l < LAYERS; l++) { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const r = f[l](i / N, j / N); h[j * N + i] = r[0]; dk[j * N + i] = r[1]; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const dx = h[j * N + ((i + 1) % N)] - h[j * N + ((i + N - 1) % N)], dy = h[((j + 1) % N) * N + i] - h[((j + N - 1) % N) * N + i], o = (l * N * N + j * N + i) * 4; const s = STR[l] * 1.1; const k = 1 / Math.hypot(dx * s, dy * s, 0.5); out[o] = 127.5 - dx * s * k * 127; out[o + 1] = 127.5 - dy * s * k * 127; out[o + 2] = dk[j * N + i] * 255; out[o + 3] = ROUGH[l] * 255; } }
  arr = new THREE.DataArrayTexture(out, N, N, LAYERS); arr.format = THREE.RGBAFormat; arr.wrapS = arr.wrapT = THREE.RepeatWrapping; arr.magFilter = THREE.LinearFilter; arr.minFilter = THREE.LinearMipmapLinearFilter; arr.generateMipmaps = true; arr.anisotropy = 4; arr.needsUpdate = true;
  // wrinkles: ridged noise stretched along random directions
  const M = 256, w = new Float32Array(M * M), a = lattice(5, 21), b = lattice(9, 22), c = lattice(16, 23), e = lattice(3, 24);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const u = i / M, v = j / M, wx = e(u * 3, v * 3) * 0.12, wy = e(u * 3 + 1.5, v * 3 + 0.7) * 0.12; const r = (g: (x: number, y: number) => number, n: number, sx: number) => { const q = 1 - Math.abs(g((u + wx) * n * sx, (v + wy) * n)) * 2.2; return q > 0 ? q * q : 0; }; w[j * M + i] = r(a, 5, 2) * 0.8 + r(b, 9, 1) * 0.3 + (e(u * 6, v * 6) * 0.5 + 0.5) * 0.9 + r(c, 16, 1) * 0.06; }
  const wd = new Uint8Array(M * M * 4); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const dx = w[j * M + ((i + 1) % M)] - w[j * M + ((i + M - 1) % M)], dy = w[((j + 1) % M) * M + i] - w[((j + M - 1) % M) * M + i], k = 1 / Math.hypot(dx * 5, dy * 5, 1), o = (j * M + i) * 4; wd[o] = 127.5 - dx * 5 * k * 127; wd[o + 1] = 127.5 - dy * 5 * k * 127; wd[o + 2] = Math.min(255, w[j * M + i] * 160); wd[o + 3] = 255; }
  wrk = new THREE.DataTexture(wd, M, M); wrk.wrapS = wrk.wrapT = THREE.RepeatWrapping; wrk.magFilter = THREE.LinearFilter; wrk.minFilter = THREE.LinearMipmapLinearFilter; wrk.generateMipmaps = true; wrk.anisotropy = 4; wrk.needsUpdate = true;
}
export function warmFabric() { if (!arr) build(); }

export function outfitMaterial(map: THREE.Texture, team: THREE.Color): THREE.MeshStandardMaterial {
  warmFabric(); const m = makeMaterial('cloth', { map, vertexColors: true, roughness: 1 }); const inner = m.onBeforeCompile; const uTeam = { value: team };
  m.onBeforeCompile = (s, r) => {
    inner.call(m, s, r); s.uniforms.uFab = { value: arr }; s.uniforms.uWr = { value: wrk }; s.uniforms.uTeam = uTeam;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFab; varying vec3 vFab; flat varying int vLay;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvFab = aFab.xyw; vLay = int(aFab.z + 0.5);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform mediump sampler2DArray uFab; uniform sampler2D uWr; uniform vec3 uTeam; varying vec3 vFab; flat varying int vLay;
const float FTILE[${LAYERS}] = float[${LAYERS}](${TILE.map(t => (1 / t).toFixed(3)).join(',')});`)
      .replace('#include <map_fragment>', `vec4 fabT = texture( uFab, vec3( vFab.xy * FTILE[vLay], float( vLay ) ) ); vec4 wrT = texture2D( uWr, vFab.xy * 1.3 );
#ifdef USE_MAP
  vec4 tx = texture2D( map, vMapUv ); float tm = clamp( ( 1.0 - tx.a ) * 2.0, 0.0, 1.0 ); diffuseColor.rgb *= mix( tx.rgb, tx.rgb * uTeam, tm );
#endif
  diffuseColor.rgb *= fabT.b * ( 1.0 + ( wrT.b - 0.35 ) * 0.12 * vFab.z );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fabT.a;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vLay == 7 ? 1.0 : 0.0;')
      .replace('#include <normal_fragment_maps>', `{ vec2 dn = ( fabT.xy * 2.0 - 1.0 ) + ( wrT.xy * 2.0 - 1.0 ) * vFab.z * 0.34; vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition ); vec2 s0 = dFdx( vFab.xy ), s1 = dFdy( vFab.xy );
  vec3 q1p = cross( q1, normal ), q0p = cross( normal, q0 ); vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float dt = max( dot( T, T ), dot( B, B ) ); float sc = dt == 0.0 ? 0.0 : inversesqrt( dt );
  normal = normalize( normal + ( T * dn.x + B * dn.y ) * sc * faceDirection ); }`);
  };
  m.customProgramCacheKey = () => 'family-cloth-fab'; return m;
}
