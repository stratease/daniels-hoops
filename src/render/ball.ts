// The ball. Seams, panels and pebbles are computed on the sphere in the shader, so it stays crisp in close replays.
import * as THREE from 'three';
import { plainDepth } from './prepass';
import type { BallState } from '../core/types';
import { COURT } from '../core/types';
import { N, canvas, memo, pixels, texOf } from '../courts/tex';

export const BALL_SKINS = ['classic', 'gold', 'ankara', 'galaxy', 'candy'] as const;
interface Skin { a: string; b: string; seam: string; rough: number; metal: number; mode: number; bump: number; glow: number }
const SKINS: Record<string, Skin> = {
  classic: { a: '#d2601f', b: '#bd4f17', seam: '#17110e', rough: 0.56, metal: 0, mode: 0, bump: 1, glow: 0 },
  gold: { a: '#ffc23d', b: '#e39a1c', seam: '#1b120a', rough: 0.27, metal: 0.95, mode: 0, bump: 0.7, glow: 0 },
  ankara: { a: '#f2a51e', b: '#123f73', seam: '#160f12', rough: 0.55, metal: 0, mode: 1, bump: 0.8, glow: 0 },
  galaxy: { a: '#2a1262', b: '#c03fb8', seam: '#5fe6ff', rough: 0.3, metal: 0.15, mode: 2, bump: 0.35, glow: 1 },
  candy: { a: '#e3203a', b: '#fff5f0', seam: '#7e0f20', rough: 0.24, metal: 0, mode: 3, bump: 0.25, glow: 0 },
};
/** Tiling hexagonal pebble normals. */
const pebbles = () => memo('pebble', () => { const S = 128, C = 8, h = new Float32Array(S * S), cs = S / C; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let m = 1e9; const gy = Math.floor(y / cs); for (let j = gy - 1; j <= gy + 1; j++) { const ox = (j & 1) * 0.5, gx = Math.floor(x / cs - ox); for (let i = gx - 1; i <= gx + 1; i++) { const dx = x / cs - (i + 0.5 + ox), dy = y / cs - (j + 0.5); m = Math.min(m, dx * dx + dy * dy); } } h[y * S + x] = Math.max(0, 1 - m * 5.2); }
  return pixels(S, (x, y, i, p) => { const q = (u: number, v: number) => h[((y + v) & 127) * S + ((x + u) & 127)]; p[0] = 128 + (q(-1, 0) - q(1, 0)) * 150; p[1] = 128 + (q(0, -1) - q(0, 1)) * 150; p[2] = Math.sqrt(h[i]) * 255; }, { srgb: false }); });
const ankara = () => memo('ankara', () => { const S = 256, [c, g] = canvas(S, S); g.fillStyle = '#0f3a6b'; g.fillRect(0, 0, S, S); const flower = (x: number, y: number, r: number) => { for (const [k, col] of [[1, '#f2a51e'], [0.86, '#a8231f'], [0.7, '#fff2d2'], [0.58, '#0f3a6b'], [0.42, '#f2a51e'], [0.2, '#a8231f']] as const) { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2, q = r * k * (k > 0.5 ? 1 + 0.1 * Math.cos(a * 8) : 1); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); } g.strokeStyle = '#fff2d2'; g.lineWidth = 2.5; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.24, y + Math.sin(a) * r * 0.24); g.lineTo(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4); g.stroke(); } };
  g.strokeStyle = '#1f8a86'; g.lineWidth = 5; for (let i = -4; i < 12; i++) { g.beginPath(); for (let y = 0; y <= S; y += 8) g.lineTo(i * 32 + Math.sin((y / S) * Math.PI * 4) * 9, y); g.stroke(); } for (const [x, y] of [[64, 64], [192, 192]]) flower(x, y, 58); for (const [x, y] of [[192, 64], [64, 192]]) flower(x, y, 34); return texOf(c, { repeat: true }); });
const noise = () => memo('skyNoise', () => { const a = N.a(), b = N.b(); return pixels(512, (_x, _y, i, p) => { p[0] = a[i] * 255; p[1] = b[i] * 255; }, { srgb: false }); });

export function createBall(skin: string): { object: THREE.Object3D; update(b: BallState, dt: number): void; setSkin(s: string): void } {
  const U = { bA: { value: new THREE.Color() }, bB: { value: new THREE.Color() }, bS: { value: new THREE.Color() }, bP: { value: new THREE.Vector4() }, peb: { value: pebbles() }, pat: { value: ankara() as THREE.Texture }, nse: { value: noise() }, fire: { value: 0 }, bt: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vO; uniform vec3 bA, bB, bS; uniform vec4 bP; uniform sampler2D peb, pat, nse; uniform float fire, bt; uniform mat3 normalMatrix; vec3 oN; float gSeam, gStar;
float seam( vec3 o ) { float c = abs( abs( o.x ) - 0.5 - 0.42 * o.y * o.y ) / sqrt( 1.0 + 0.7 * o.y * o.y ); return min( min( abs( o.x ), abs( o.y ) ), c ); }`)
      .replace('#include <map_fragment>', `
  oN = normalize( vO ); float sd = seam( oN ); float aa = max( fwidth( sd ), 0.0015 ); gSeam = 1.0 - smoothstep( 0.021 - aa, 0.021 + aa, sd ); gStar = 0.0;
  float inner = step( abs( oN.x ), 0.5 + 0.42 * oN.y * oN.y ); float panel = mod( inner + step( 0.0, oN.x ) + step( 0.0, oN.y ), 2.0 );
  vec3 w3 = pow( abs( oN ), vec3( 5.0 ) ); w3 /= w3.x + w3.y + w3.z; float mot = texture2D( nse, oN.xy * 0.6 + oN.z * 0.37 ).r; vec3 bc;
  if ( bP.w < 0.5 ) bc = mix( bA, bB, panel ) * ( 0.86 + 0.28 * mot );
  else if ( bP.w < 1.5 ) { vec3 t = texture2D( pat, oN.yz * 0.62 + 0.25 ).rgb * w3.x + texture2D( pat, oN.xz * 0.62 + 0.25 ).rgb * w3.y + texture2D( pat, oN.xy * 0.62 + 0.25 ).rgb * w3.z; bc = t; }
  else if ( bP.w < 2.5 ) { float n1 = texture2D( nse, oN.xy * 0.42 + oN.z * 0.3 + bt * 0.006 ).r, n2 = texture2D( nse, oN.yz * 0.8 - oN.x * 0.4 ).r; bc = mix( bA * 0.35, bA, n2 ); bc = mix( bc, bB, smoothstep( 0.45, 0.85, n1 ) ); bc = mix( bc, vec3( 0.12, 0.55, 0.95 ), smoothstep( 0.55, 0.9, n2 ) * 0.7 ); vec3 q = oN * 6.5, iq = floor( q ); float h = fract( sin( dot( iq, vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.5 ); vec3 ce = 0.3 + 0.4 * vec3( h, fract( h * 7.0 ), fract( h * 13.0 ) ); gStar = step( 0.35, h ) * smoothstep( 0.2 + 0.1 * h, 0.03, length( fract( q ) - ce ) ) * ( 0.6 + 0.4 * sin( bt * 3.0 + h * 40.0 ) ); }
  else { float a = atan( oN.y, oN.x ) / 6.28318, sw = fract( a * 6.0 + oN.z * 0.85 ); float e = fwidth( a * 6.0 + oN.z * 0.85 ); if ( e > 0.5 ) e = 0.02; bc = mix( bA, bB, smoothstep( 0.5 - e, 0.5 + e, sw ) * ( 1.0 - smoothstep( 1.0 - e, 1.0, sw ) ) ); }
  float ao = smoothstep( 0.0, 0.055, sd ); diffuseColor.rgb = mix( bc * ( 0.72 + 0.28 * ao ), bS, gSeam );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( bP.x + ( mot - 0.5 ) * 0.14, 0.72, gSeam );').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = bP.y * ( 1.0 - gSeam );')
      .replace('#include <normal_fragment_maps>', `{ float e = 0.012; vec3 t1 = normalize( cross( oN, abs( oN.y ) < 0.9 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 ) ) ), t2 = cross( oN, t1 ); float k = 0.045;
  float s0 = smoothstep( 0.0, k, seam( oN ) ), s1 = smoothstep( 0.0, k, seam( normalize( oN + t1 * e ) ) ), s2 = smoothstep( 0.0, k, seam( normalize( oN + t2 * e ) ) ); vec3 dn = ( t1 * ( s0 - s1 ) + t2 * ( s0 - s2 ) ) * 1.35;
  const float T = 5.2; vec2 px = texture2D( peb, oN.zy * T ).xy - 0.5, py = texture2D( peb, oN.xz * T ).xy - 0.5, pz = texture2D( peb, oN.xy * T ).xy - 0.5; dn += ( vec3( 0.0, px.y, px.x ) * w3.x + vec3( py.x, 0.0, py.y ) * w3.y + vec3( pz, 0.0 ) * w3.z ) * 1.15 * bP.z * ( 1.0 - gSeam );
  normal = normalize( normalMatrix * normalize( oN + dn ) ); }`)
      .replace('#include <emissivemap_fragment>', `{ float fr = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 2.0 ); float fl = texture2D( nse, oN.xy * 0.5 + vec2( oN.z * 0.4, -bt * 0.55 ) ).r; totalEmissiveRadiance += fire * ( vec3( 3.4, 0.8, 0.1 ) * ( fr * 1.1 + gSeam * 1.1 + 0.9 * smoothstep( 0.5, 0.85, fl ) ) ); if ( bP.w > 1.5 && bP.w < 2.5 ) totalEmissiveRadiance += vec3( 0.75, 0.9, 1.0 ) * gStar * 3.0 + bS * gSeam * 0.9 + bB * fr * 0.5; }`);
  };
  mat.customProgramCacheKey = () => 'hoops-ball'; const geo = new THREE.SphereGeometry(COURT.ballR, 40, 28), mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.customDepthMaterial = plainDepth; mesh.receiveShadow = true; mesh.name = 'ball';
  const setSkin = (n: string) => { const k = SKINS[n] ?? SKINS.classic; U.bA.value.set(k.a); U.bB.value.set(k.b); U.bS.value.set(k.seam); U.bP.value.set(k.rough, k.metal, k.bump, k.mode); }; setSkin(skin);
  const ax = new THREE.Vector3(), dq = new THREE.Quaternion(); mesh.quaternion.setFromEuler(new THREE.Euler(0.4, 0.5, 0.2));
  return { object: mesh, setSkin, update(b, dt) { mesh.position.set(b.pos.x, b.pos.y, b.pos.z); U.bt.value += dt; U.fire.value += ((b.fire ? 1 : 0) - U.fire.value) * Math.min(1, dt * 8); ax.set(b.spin.x, b.spin.y, b.spin.z); const w = ax.length(); if (w > 0.01) { dq.setFromAxisAngle(ax.multiplyScalar(1 / w), Math.min(w, 45) * dt); mesh.quaternion.premultiply(dq).normalize(); } } };
}
