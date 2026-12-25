// Pieces every court shares: light rig, sky dome, cage, scoreboard, boombox, bench area.
import * as THREE from 'three';
import { LAYER } from '../render/prepass';
import { flatMat, litMat, white } from './mat';
import { COURT } from '../core/types';
import type { MatchState } from '../core/types';
import type { CourtView, Quality } from '../core/api';
import { TEAM } from '../render/shared';
import type { Add, Builder, V3 } from './build';
import { FENCE } from './floor';
import { mergeParts } from './hoop';
import { FONT, N, canvas, memo, pixels, texOf, type Ctx } from './tex';

export interface RigOpts { key: { dir: V3; color: string; intensity: number }; sky: string; ground: string; hemi: number; rims: { dir: V3; color: string; intensity: number }[] }
/** One shadow casting key fitted to the whole court, so shadows never pop or crawl. */
export function lightRig(o: RigOpts, q: Quality): THREE.Group {
  const g = new THREE.Group(), key = new THREE.DirectionalLight(o.key.color, o.key.intensity), d = new THREE.Vector3(...o.key.dir).normalize(); key.position.copy(d).multiplyScalar(45); key.target.position.set(0, 0, 0); g.add(key, key.target);
  key.castShadow = true; const view = new THREE.Matrix4().lookAt(key.position, key.target.position, new THREE.Vector3(0, 1, 0)).invert(), v = new THREE.Vector3(), min = new THREE.Vector3(1e9, 1e9, 1e9), max = min.clone().negate();
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0, 1]) { v.set(x * (y ? 12.4 : 14.3), y * 4.2, z * (y ? 7 : 9)).applyMatrix4(view); min.min(v); max.max(v); }
  const c = key.shadow.camera; c.left = min.x; c.right = max.x; c.bottom = min.y; c.top = max.y; c.near = 8; c.far = 80; c.updateProjectionMatrix(); c.layers.mask = 1 | (1 << LAYER.side) | (1 << LAYER.shadowOnly);
  const w = max.x - min.x, h = max.y - min.y, S = q === 'high' ? 3072 : q === 'medium' ? 2048 : 1024; key.shadow.mapSize.set(S, Math.max(512, Math.round((S * h) / w / 64) * 64)); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.018; key.shadow.radius = q === 'high' ? 2.2 : 1.5;
  g.add(new THREE.HemisphereLight(o.sky, o.ground, o.hemi)); for (const r of q === 'low' ? o.rims.slice(0, 1) : o.rims) { const l = new THREE.DirectionalLight(r.color, r.intensity); l.position.set(...r.dir).multiplyScalar(20); g.add(l, l.target); }
  return g;
}

export interface SkyOpts { zenith: V3; upper: V3; horizon: V3; glow: V3; glowDir: V3; glowPow: number; cloudLit: V3; cloudDark: V3; cloud: number; stars: number; moon?: { dir: V3; size: number; c: V3 }; aurora?: number }
export function makeSky(o: SkyOpts): { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> } {
  const noise = memo('skyNoise', () => { const a = N.a(), b = N.b(); return pixels(512, (_x, _y, i, p) => { p[0] = a[i] * 255; p[1] = b[i] * 255; }, { srgb: false }); }); const v = (a: V3) => ({ value: new THREE.Vector3(...a) });
  const uniforms: Record<string, THREE.IUniform> = { noise: { value: noise }, time: { value: 0 }, zen: v(o.zenith), upp: v(o.upper), hor: v(o.horizon), glow: v(o.glow), gd: { value: new THREE.Vector3(...o.glowDir).normalize() }, k: { value: new THREE.Vector4(o.glowPow, o.cloud, o.stars, o.aurora ?? 0) }, cl: v(o.cloudLit), cd: v(o.cloudDark), md: { value: new THREE.Vector3(...(o.moon?.dir ?? [0, -1, 0])).normalize() }, mc: v(o.moon?.c ?? [0, 0, 0]), ms: { value: o.moon?.size ?? 0.0001 } };
  const m = new THREE.ShaderMaterial({ uniforms, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = p.xyww; gl_Position.z = p.w * 0.99999; }',
    fragmentShader: `varying vec3 d; uniform sampler2D noise; uniform float time, ms; uniform vec3 zen, upp, hor, glow, gd, cl, cd, md, mc; uniform vec4 k;
float h2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
void main() { vec3 n = normalize( d ); float y = max( n.y, 0.0 ); vec3 c = mix( hor, upp, smoothstep( 0.0, 0.26, y ) ); c = mix( c, zen, smoothstep( 0.18, 0.85, y ) );
  float g = max( dot( n, gd ), 0.0 ); c += glow * ( pow( g, k.x ) * 0.55 + pow( g, k.x * 9.0 ) * 0.9 + pow( g, k.x * 260.0 ) * 6.0 );
  if ( k.z > 0.0 ) { vec2 q = n.xz / ( 0.35 + y ) * 46.0; vec2 id = floor( q ); float r = h2( id ); vec2 f = fract( q ) - 0.5 - ( vec2( h2( id + 3.1 ), h2( id + 7.7 ) ) - 0.5 ) * 0.7; c += vec3( 0.9, 0.95, 1.0 ) * k.z * step( 0.86, r ) * smoothstep( 0.13, 0.0, length( f ) ) * ( 0.55 + 0.45 * sin( time * ( 1.0 + r * 3.0 ) + r * 60.0 ) ) * smoothstep( 0.05, 0.4, y ) * ( r - 0.8 ) * 5.0; }
  if ( k.w > 0.0 ) { vec2 q = n.xz / ( 0.25 + y ); float a = texture2D( noise, vec2( q.x * 0.16 + time * 0.0022, q.y * 0.03 ) ).r; float b = texture2D( noise, vec2( q.x * 0.5 - time * 0.004, 0.3 ) ).g; float band = smoothstep( 0.42, 0.75, a ) * ( 0.45 + 0.55 * b ) * smoothstep( 0.08, 0.3, y ) * smoothstep( 0.95, 0.35, y ); c += k.w * band * mix( vec3( 0.08, 0.75, 0.42 ), vec3( 0.35, 0.2, 0.8 ), smoothstep( 0.2, 0.65, y ) ); }
  float mo = dot( n, md ); float disc = smoothstep( cos( ms ), cos( ms * 0.93 ), mo ); c = mix( c, mc * ( 0.8 + 0.4 * texture2D( noise, n.xy * 3.0 ).r ), disc ); c += mc * 0.10 * pow( max( mo, 0.0 ), 90.0 ) + mc * 0.03 * pow( max( mo, 0.0 ), 9.0 );
  vec2 u = n.xz / ( y + 0.16 ) * 0.075; float n1 = texture2D( noise, u + time * 0.0006 ).r; float n2 = texture2D( noise, u * 2.7 - time * 0.0004 ).g; float cv = n1 * 0.72 + n2 * 0.28; float cov = smoothstep( 0.62 - k.y * 0.34, 0.9 - k.y * 0.2, cv ) * smoothstep( 0.0, 0.14, y );
  float lit = clamp( ( texture2D( noise, u + gd.xz * 0.02 + time * 0.0006 ).r - n1 ) * -3.0 + 0.45 + pow( g, 3.0 ) * 0.5, 0.0, 1.0 ); c = mix( c, mix( cd, cl, lit ) * ( 0.9 + 0.5 * pow( g, 6.0 ) ), cov * 0.9 );
  gl_FragColor = vec4( c, 1.0 );
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 20), m); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.name = 'sky'; return { mesh, uniforms };
}

export interface CageOpts { h: number; near: number; post: string; rail: string; mesh: string; meshE?: number; farGap?: [number, number]; topRail?: string }
/** Chain link cage: tall behind the far side and ends, knee high in front of the camera. */
export function cage(b: Builder, o: CageOpts) {
  const X = FENCE.x, Z = FENCE.z, dir = (p: V3, q: V3, h: number, n: number) => {
    const L = Math.hypot(q[0] - p[0], q[2] - p[2]), a = Math.atan2(-(q[2] - p[2]), q[0] - p[0]);
    b.at(p, a, () => { for (let i = 0; i <= n; i++) { b.cyl(0.04, 0.04, h + 0.05, { p: [(L * i) / n, 0, 0], c: o.post, m: 'metal', n: 8 }); b.ball(0.052, { p: [(L * i) / n, h + 0.06, 0], c: o.post, m: 'metal', n: 8 }); }
      const rails = h > 2 ? [0.12, h * 0.5, h] : [0.1, h]; for (const y of rails) b.bar([0, y, 0], [L, y, 0], y === h ? 0.03 : 0.02, { c: o.rail, m: 'metal', n: 6 });
      b.quad(L, h - 0.1, { p: [L / 2, h / 2 + 0.05, 0], m: 'chain', uv: [0, 0, L / 0.32, (h - 0.1) / 0.32], c: o.mesh, e: o.meshE, ao: 0 }); });
  };
  dir([-X, 0, -Z], [X, 0, -Z], o.h, 11); dir([-X, 0, Z], [-X, 0, -Z], o.h, 7); dir([X, 0, -Z], [X, 0, Z], o.h, 7); dir([X, 0, Z], [-X, 0, Z], o.near, 11);
}

/** LED scoreboard: redraws only when a number changes. */
export class Scoreboard {
  mesh: THREE.Mesh; private g: Ctx; private tex: THREE.CanvasTexture; private last = ''; private c: HTMLCanvasElement; private flash = 0; private mat: THREE.MeshBasicMaterial;
  constructor(w: number, h: number, private bg = '#07090f') { [this.c, this.g] = canvas(512, 176); this.tex = texOf(this.c, { aniso: 4 }); this.mat = flatMat('#ffffff', 1.9, this.tex); this.mesh = new THREE.Mesh(white(new THREE.PlaneGeometry(w, h)), this.mat); this.draw([0, 0], 0, 24); }
  bump() { this.flash = 1; }
  private seg(n: string, x: number, y: number, w: number, h: number, col: string) { const g = this.g, S: Record<string, number> = { 0: 63, 1: 6, 2: 91, 3: 79, 4: 102, 5: 109, 6: 125, 7: 7, 8: 127, 9: 111, ' ': 0 }, t = w * 0.2, m = S[n] ?? 0; const bar = (on: boolean, a: number, b: number, c: number, d: number) => { g.fillStyle = on ? col : 'rgba(255,255,255,0.045)'; g.beginPath(); g.roundRect(a, b, c, d, t * 0.4); g.fill(); }; const v = h / 2;
    bar(!!(m & 1), x + t * 0.6, y, w - t * 1.2, t); bar(!!(m & 2), x + w - t, y + t * 0.6, t, v - t * 0.9); bar(!!(m & 4), x + w - t, y + v + t * 0.3, t, v - t * 0.9); bar(!!(m & 8), x + t * 0.6, y + h - t, w - t * 1.2, t); bar(!!(m & 16), x, y + v + t * 0.3, t, v - t * 0.9); bar(!!(m & 32), x, y + t * 0.6, t, v - t * 0.9); bar(!!(m & 64), x + t * 0.6, y + v - t / 2, w - t * 1.2, t); }
  draw(score: [number, number], poss: number, clock: number) {
    const key = score.join() + poss + clock; if (key === this.last) return; this.last = key; const g = this.g; g.fillStyle = this.bg; g.fillRect(0, 0, 512, 176); g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 6; g.strokeRect(5, 5, 502, 166);
    const two = (n: number) => String(Math.max(0, n)).padStart(2, ' ').slice(-2); [0, 1].forEach(t => { const s = two(score[t]), x = t ? 356 : 36; for (let i = 0; i < 2; i++) this.seg(s[i], x + i * 64, 34, 50, 108, TEAM[t]); });
    const c = two(clock); for (let i = 0; i < 2; i++) this.seg(c[i], 206 + i * 54, 58, 40, 80, '#ffd24a'); g.font = `24px ${FONT.black}`; g.textAlign = 'center'; g.fillStyle = '#ffe9b0'; g.fillText('DANIELS', 256, 40); for (const t of [0, 1]) { g.fillStyle = poss === t ? TEAM[t] : 'rgba(255,255,255,0.08)'; g.beginPath(); g.arc(t ? 338 : 174, 90, 7, 0, 7); g.fill(); }
    this.tex.needsUpdate = true;
  }
  update(dt: number, s: MatchState | null) { if (s) this.draw(s.score, s.possession, Math.ceil(s.shotClock)); if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 0.8); this.mat.color.setScalar(1.9 + (this.flash > 0 ? (Math.sin(this.flash * 40) > 0 ? 2.2 : 0) * this.flash : 0)); } }
  dispose() { this.tex.dispose(); this.mat.dispose(); this.mesh.geometry.dispose(); }
}

/** Boombox whose cones and level bars pump with the hype. */
export class Boombox {
  group = new THREE.Group(); private pos: THREE.BufferAttribute; private cone: number[] = []; private own: { dispose(): void }[] = []; private lvl = 0.3;
  constructor(body: string, trim: string, led: string) {
    const [c, g] = canvas(512, 256); g.fillStyle = body; g.fillRect(0, 0, 512, 256); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, 0, 512, 18); g.fillStyle = '#11131a'; g.fillRect(176, 30, 160, 92); g.fillStyle = '#1b1e28'; for (let i = 0; i < 6; i++) g.fillRect(184 + i * 25, 206, 20, 26); g.strokeStyle = trim; g.lineWidth = 7; g.strokeRect(8, 8, 496, 240); for (const x of [92, 420]) { g.fillStyle = '#0c0d12'; g.beginPath(); g.arc(x, 134, 80, 0, 7); g.fill(); g.stroke(); } g.fillStyle = trim; g.font = `26px ${FONT.impact}`; g.textAlign = 'center'; g.fillText('DANIELS 100', 256, 192); for (const x of [212, 300]) { g.beginPath(); g.arc(x, 76, 26, 0, 7); g.strokeStyle = '#4c5160'; g.stroke(); }
    // One lit mesh: only the front face shows the picture, the rest sits on a texel of plain body colour.
    const t = texOf(c), bm = litMat({ map: t, rough: 0.42, metal: 0.18 }), bg = new THREE.BoxGeometry(0.82, 0.41, 0.24), hg = new THREE.TorusGeometry(0.3, 0.014, 6, 14, Math.PI); bg.translate(0, 0.205, 0); hg.scale(1, 0.42, 1); hg.translate(0, 0.41, 0);
    const uv = [bg.attributes.uv, hg.attributes.uv]; for (const [j, u] of uv.entries()) for (let i = 0; i < u.count; i++) if (j || i < 16 || i > 19) u.setXY(i, 0.117, 0.1);
    const UV = new Float32Array([...uv[0].array, ...uv[1].array]), g1 = mergeParts([{ g: bg, c: '#fff' }, { g: hg, c: '#fff' }]); g1.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); const box = new THREE.Mesh(g1, bm); box.castShadow = true;
    // The other mesh is unlit and moves: ten level bars, then the two cones.
    const P: number[] = [], C: number[] = [], I: number[] = [], lc = new THREE.Color(led).multiplyScalar(3), cc = new THREE.Color('#2a2d38'), cone = new THREE.CylinderGeometry(0.1, 0.045, 0.035, 20); cone.rotateX(Math.PI / 2); const cp = cone.attributes.position, cn = cone.attributes.normal;
    for (let i = 0; i < 10; i++) { for (let k = 0; k < 4; k++) { P.push(-0.104 + i * 0.023 + (k & 1 ? 0.0085 : -0.0085), 0.226 + (k > 1 ? 0.1 : 0), 0.1225); C.push(lc.r, lc.g, lc.b); } I.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2); }
    for (const x of [-0.262, 0.262]) { const at = P.length / 3; for (let i = 0; i < cp.count; i++) { this.cone.push(cp.getX(i), cp.getY(i), cp.getZ(i)); P.push(x + cp.getX(i), 0.195 + cp.getY(i), 0.122 + cp.getZ(i)); const k = 0.75 + 0.45 * cn.getY(i) + 0.15 * cn.getZ(i); C.push(cc.r * k, cc.g * k, cc.b * k); } for (let i = 0; i < cone.index!.count; i++) I.push(at + cone.index!.getX(i)); } cone.dispose();
    const g2 = new THREE.BufferGeometry(); this.pos = new THREE.Float32BufferAttribute(P, 3); this.pos.setUsage(THREE.DynamicDrawUsage); g2.setAttribute('position', this.pos); g2.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g2.setIndex(I); g2.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0.12), 0.5);
    const fm = flatMat('#ffffff'); this.group.add(box, new THREE.Mesh(g2, fm)); this.own.push(t, bm, g1, g2, fm); this.update(0, 0, 0);
  }
  update(dt: number, time: number, hype: number) {
    this.lvl += (0.35 + hype * 0.65 - this.lvl) * Math.min(1, dt * 2); const beat = Math.pow(Math.max(0, 1 - ((time * 1.55) % 1) * 2.4), 2), k = 1 + beat * (0.1 + 0.22 * this.lvl), kz = 1 + beat * this.lvl * 1.4, p = this.pos, c = this.cone, n = c.length / 6;
    for (let i = 0; i < n * 2; i++) p.setXYZ(40 + i, (i < n ? -0.262 : 0.262) + c[i * 3] * k, 0.195 + c[i * 3 + 1] * k, 0.122 + c[i * 3 + 2] * kz);
    for (let i = 0; i < 10; i++) { const h = (0.25 + 0.75 * Math.abs(Math.sin(time * (5 + i * 1.37) + i * 2.1))) * this.lvl * (0.6 + 0.4 * beat) + 0.06; p.setY(i * 4 + 2, 0.226 + h * 0.125); p.setY(i * 4 + 3, 0.226 + h * 0.125); } p.needsUpdate = true;
  }
  dispose() { this.own.forEach(o => o.dispose()); }
}

/** Standing spots first, then seats (pos.y = seat height). */
export function sidelineSpots(): CourtView['sideline'] {
  const s = (x: number, z: number, yaw: number, y = 0): CourtView['sideline'][number] => ({ pos: { x, y, z }, yaw, seated: y > 0 });
  return [s(-1.75, -8.1, 0.12), s(1.75, -8.1, -0.12), s(-4.9, -7.95, 0.25), s(4.9, -7.95, -0.25), s(-7.7, -8.05, 0.4), s(7.7, -8.05, -0.4), s(-13.5, -3.4, 1.35), s(13.5, -3.4, -1.35), s(-10.2, -8.1, 0.6), s(10.2, -8.1, -0.6),
    s(-3.7, -8.62, 0.15, 0.46), s(-2.85, -8.62, 0.1, 0.46), s(3.3, -8.62, -0.1, 0.46), s(6.35, -8.55, -0.3, 0.43)];
}
/** Bench, crates and cooler that match sidelineSpots. */
export function sidelineProps(b: Builder, o: { wood: string; metal: string; crate: string[]; cooler: string; towel: string }) {
  for (const [x, w] of [[-3.3, 2.1], [3.3, 1.5]] as const) { for (const z of [-0.13, 0, 0.13]) b.box(w, 0.045, 0.115, { p: [x, 0.42, -8.62 + z], c: o.wood, m: 'lit', vary: 0.12, uv: 'world' }); for (const y of [0.62, 0.78]) b.box(w, 0.1, 0.035, { p: [x, y, -8.86], c: o.wood, m: 'lit', vary: 0.12 }); for (const k of [-1, 1]) { const px = x + k * (w / 2 - 0.2); b.box(0.05, 0.42, 0.05, { p: [px, 0, -8.46], c: o.metal, m: 'metal' }); b.box(0.05, 0.9, 0.05, { p: [px, 0, -8.84], c: o.metal, m: 'metal' }); b.box(0.05, 0.05, 0.42, { p: [px, 0.37, -8.65], c: o.metal, m: 'metal' }); } }
  b.box(0.34, 0.012, 0.3, { p: [-4.05, 0.468, -8.6], c: o.towel, m: 'lit' }); b.box(0.34, 0.2, 0.012, { p: [-4.05, 0.27, -8.44], c: o.towel, m: 'lit' });
  crate(b, 6.35, 0, -8.58, 0.1, o.crate[0]); crate(b, 7.0, 0, -8.72, -0.2, o.crate[1 % o.crate.length]); crate(b, 6.95, 0.3, -8.72, 0.25, o.crate[0]); b.box(0.42, 0.03, 0.36, { p: [6.35, 0.3, -8.58], r: [0, 0.1, 0], c: o.towel, m: 'lit' }); b.box(0.42, 0.1, 0.36, { p: [6.35, 0.33, -8.58], r: [0, 0.1, 0], c: o.towel, m: 'lit' });
  b.box(0.68, 0.34, 0.4, { p: [-6.3, 0, -8.6], r: [0, 0.16, 0], c: o.cooler, m: 'lit' }); b.box(0.71, 0.09, 0.43, { p: [-6.3, 0.34, -8.6], r: [0, 0.16, 0], c: '#f4f2ec', m: 'lit' }); b.box(0.3, 0.03, 0.05, { p: [-6.3, 0.43, -8.6], r: [0, 0.16, 0], c: o.cooler, m: 'lit' });
  for (const [x, z, c] of [[-2.35, -8.5, '#59c3e8'], [-2.22, -8.62, '#f2f2f2'], [3.95, -8.55, '#ffb02e']] as const) { b.cyl(0.033, 0.033, 0.17, { p: [x, 0.465, z], c, m: 'lit', n: 10 }); b.cyl(0.015, 0.015, 0.03, { p: [x, 0.635, z], c: '#ffffff', m: 'lit', n: 8 }); }
}
export function crate(b: Builder, x: number, y: number, z: number, r: number, c: string) { b.at([x, y, z], r, () => { b.box(0.42, 0.03, 0.34, { c, m: 'lit' }); for (const yy of [0.03, 0.12, 0.21]) { for (const s of [-1, 1]) { b.box(0.42, 0.065, 0.022, { p: [0, yy, s * 0.16], c, m: 'lit' }); b.box(0.022, 0.065, 0.3, { p: [s * 0.2, yy, 0], c, m: 'lit' }); } } for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(0.035, 0.3, 0.035, { p: [s * 0.195, 0, t * 0.155], c, m: 'lit' }); b.box(0.38, 0.2, 0.3, { p: [0, 0.03, 0], c: '#1a120d', m: 'lit' }); }); }

/** Sagging string with bulbs. Returns bulb positions for lamps. */
export function bulbs(b: Builder, a: V3, z: V3, sag: number, n: number, cols: string[], o: { e?: number; r?: number; wire?: string; tw?: number; drop?: number } = {}): V3[] {
  b.cable(a, z, sag, 0.009, { c: o.wire ?? '#15161a', n: 3, ao: 0 }); const out: V3[] = []; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p: V3 = [a[0] + (z[0] - a[0]) * t, a[1] + (z[1] - a[1]) * t - sag * 4 * t * (1 - t) - (o.drop ?? 0.06), a[2] + (z[2] - a[2]) * t]; out.push(p); const c = cols[i % cols.length]; b.gem(o.r ?? 0.045, { p, s: [1, 1.35, 1], c, e: o.e ?? 6, m: 'glow', tw: o.tw ?? 0.25 }); } return out;
}
export const part = (b: Builder, m: string, defaults: Add) => (o: Add) => ({ ...defaults, m, ...o });
void COURT;
