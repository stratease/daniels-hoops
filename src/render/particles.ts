// One instanced draw for every particle. Motion is integrated in the vertex shader; the CPU only writes a particle once, at birth.
import * as THREE from 'three';
import { GRID, spriteAtlas } from './sprites';

export type C3 = readonly [number, number, number];
/** m: 0 billboard, 1 velocity streak, 2 flat on the ground, 3 tumbling card, 4 orbit (vel = start angle, angular speed, radius), 5 upright beam standing on its position. */
export interface Sty { sp: number; life: number; lv?: number; s0: number; s1: number; sv?: number; c0: C3; c1?: C3; a?: number; add?: number; g?: number; dr?: number; m?: number; fi?: number; fo?: number; rv?: number; tint?: boolean; asp?: number }
const N = 28;

const VERT = `attribute vec4 iA, iB, iC, iD, iE, iF, iG; uniform float t; uniform vec3 anchors[12]; varying vec2 vUv; varying vec4 vC; varying float vAdd;
void main() { float age = t - iA.w, u = age / iB.w; vUv = vec2( 0.0 ); vC = vec4( 0.0 ); vAdd = 0.0;
  if ( u < 0.0 || u >= 1.0 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
  float mode = mod( iF.z, 8.0 ), anc = floor( iF.z / 8.0 ), g = iF.x, dr = iF.y; vec3 V = iB.xyz, p, vel = V;
  if ( mode > 3.5 && mode < 4.5 ) { float a = V.x + V.y * age; p = iA.xyz + vec3( cos( a ) * V.z, sin( age * 5.0 + V.x * 3.0 ) * 0.05 + g * age, sin( a ) * V.z ); vel = vec3( -sin( a ), 0.0, cos( a ) ) * V.y * V.z; }
  else { float k = dr > 0.01 ? ( 1.0 - exp( -dr * age ) ) / dr : age; p = iA.xyz + V * k; p.y -= 0.5 * g * age * age / ( 1.0 + dr * age * 0.6 ); vel = V * exp( -dr * age ); vel.y -= g * age / ( 1.0 + dr * age ); }
  p += anchors[ int( anc ) ];   /* 0-5 players, 6 ball, 8 nothing (stays zero), 7 and 9-11 lent out to pose effects */
  float e = 1.0 - ( 1.0 - u ) * ( 1.0 - u ), s = mix( iC.x, iC.y, e ), rot = iC.z + iC.w * age, fo = floor( iF.w ) / 100.0, fi = fract( iF.w );
  float al = smoothstep( 0.0, max( fi, 0.001 ), u ) * ( 1.0 - smoothstep( fo, 1.0, u ) ) * iG.x; vec2 q = position.xy; float asp = iG.y; vec4 mv;
  if ( mode > 2.5 && mode < 3.5 ) { float ground = step( p.y, 0.03 ); p.xz += vec2( sin( age * 4.0 + iC.z * 5.0 ), cos( age * 3.3 + iC.z * 7.0 ) ) * 0.14 * min( age, 1.0 ) * ( 1.0 - ground ); p.y = max( p.y, 0.02 + fract( iC.z * 3.7 ) * 0.02 );
    float r2 = mix( rot * 1.3, 0.0, ground ), r3 = mix( rot * 0.9 + iC.z, 1.5708, ground ); vec3 X = vec3( cos( rot ), 0.0, sin( rot ) ), Y = vec3( -sin( rot ) * cos( r3 ), sin( r3 ) , cos( rot ) * cos( r3 ) ); Y = mix( vec3( sin( r2 ) * -X.z, cos( r2 ), sin( r2 ) * X.x ), vec3( -X.z, 0.0, X.x ), ground );
    float lit = 0.62 + 0.38 * abs( cos( r2 * 1.7 + iC.z ) ); vC = vec4( mix( iD.rgb, iE.rgb, u ) * lit, al ); mv = viewMatrix * vec4( p + ( X * q.x * asp + Y * q.y ) * s, 1.0 ); }
  else if ( mode > 1.5 && mode < 2.5 ) { float c = cos( rot ), n = sin( rot ); vec2 r = vec2( q.x * asp * c - q.y * n, q.x * asp * n + q.y * c ) * s; mv = viewMatrix * vec4( p.x + r.x, max( p.y, 0.012 ), p.z - r.y, 1.0 ); mv.z += 0.03; vC = vec4( mix( iD.rgb, iE.rgb, u ), al ); }
  else if ( mode > 4.5 ) { vec3 R = normalize( vec3( viewMatrix[0][0], 0.0, viewMatrix[2][0] ) ); vec3 U = normalize( vec3( sin( rot ) * R.x, cos( rot ), sin( rot ) * R.z ) ); mv = viewMatrix * vec4( p + R * q.x * s * asp + U * ( q.y + 1.0 ) * s, 1.0 ); vC = vec4( mix( iD.rgb, iE.rgb, u ), al ); }
  else { mv = viewMatrix * vec4( p, 1.0 ); vec2 r;
    if ( mode > 0.5 && mode < 1.5 ) { vec3 vv = ( viewMatrix * vec4( vel, 0.0 ) ).xyz; float l = length( vv.xy ); vec2 d = l > 0.001 ? vv.xy / l : vec2( 1.0, 0.0 ); float len = s * ( 0.6 + min( l, 18.0 ) * 0.16 ) * asp; r = d * q.x * len + vec2( -d.y, d.x ) * q.y * s; }
    else { float c = cos( rot ), n = sin( rot ); r = vec2( q.x * asp * c - q.y * n, q.x * asp * n + q.y * c ) * s; }
    mv.xy += r; mv.z += asp < 0.0 ? -0.55 : min( s * 0.6, 0.42 ); /* negative aspect: stay behind the body */ vC = vec4( mix( iD.rgb, iE.rgb, u ), al ); }
  vAdd = iE.w; vec2 cell = vec2( mod( iD.w, ${GRID}.0 ), floor( iD.w / ${GRID}.0 ) ); vec2 uu = vec2( q.x * 0.5 + 0.5, 0.5 - q.y * 0.5 ); vUv = vec2( ( cell.x + uu.x ) / ${GRID}.0, 1.0 - ( cell.y + uu.y ) / ${GRID}.0 ); gl_Position = projectionMatrix * mv; }`;
const FRAG = `uniform sampler2D map; varying vec2 vUv; varying vec4 vC; varying float vAdd;
void main() { vec4 s = texture2D( map, vUv ); float a = s.a * vC.a; if ( a < 0.003 ) discard; gl_FragColor = vec4( s.rgb * vC.rgb, 1.0 );
#include <tonemapping_fragment>
#include <colorspace_fragment>
  gl_FragColor = vec4( gl_FragColor.rgb * a, a * ( 1.0 - vAdd ) ); }`;

/** A ring of `cap` particles. Only the part used since everything was last dead is drawn, and only what was born since the last frame is uploaded. */
export class Particles {
  mesh: THREE.Mesh; time = 0; tint: [number, number, number] = [1, 1, 1]; anchors = Array.from({ length: 12 }, () => new THREE.Vector3()); private d: Float32Array; private buf: THREE.InstancedInterleavedBuffer; private head = 0; private lo = 1e9; private hi = -1; private top = 0; private g: THREE.InstancedBufferGeometry; private U; private lastBirth = -1e9; private maxLife = 0;
  constructor(readonly cap: number) {
    this.d = new Float32Array(cap * N).fill(-1e6); for (let i = 0; i < cap; i++) this.d[i * N + 7] = 1; this.buf = new THREE.InstancedInterleavedBuffer(this.d, N, 1); this.buf.setUsage(THREE.DynamicDrawUsage); const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); ['iA', 'iB', 'iC', 'iD', 'iE', 'iF', 'iG'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4))); g.instanceCount = cap;
    this.U = { map: { value: spriteAtlas() }, t: { value: 0 }, anchors: { value: this.anchors } };
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }); this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; this.mesh.name = 'fx-particles';
  }
  emit(s: Sty, x: number, y: number, z: number, vx: number, vy: number, vz: number, k = 1, anchor = 8, rot = Math.random() * 6.283) {
    const o = this.head * N, d = this.d, q = 1 + (Math.random() - 0.5) * 2 * (s.sv ?? 0.25), L = s.life * (1 + (Math.random() - 0.5) * 2 * (s.lv ?? 0.25)), T = s.tint ? this.tint : ONE, c1 = s.c1 ?? s.c0, rv = s.rv ?? 0;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = this.time; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = L; d[o + 8] = s.s0 * q * k; d[o + 9] = s.s1 * q * k; d[o + 10] = rot; d[o + 11] = rv * (Math.random() * 2 - 1) + Math.sign(rv) * 0;
    d[o + 12] = s.c0[0] * T[0]; d[o + 13] = s.c0[1] * T[1]; d[o + 14] = s.c0[2] * T[2]; d[o + 15] = s.sp; d[o + 16] = c1[0] * T[0]; d[o + 17] = c1[1] * T[1]; d[o + 18] = c1[2] * T[2]; d[o + 19] = s.add ?? 1; d[o + 20] = s.g ?? 0; d[o + 21] = s.dr ?? 0; d[o + 22] = (s.m ?? 0) + anchor * 8; d[o + 23] = Math.floor((s.fo ?? 0.55) * 100) + Math.min(0.99, s.fi ?? 0.04); d[o + 24] = s.a ?? 1; d[o + 25] = s.asp ?? 1;
    if (this.head < this.lo) this.lo = this.head; if (this.head > this.hi) this.hi = this.head; this.head++; if (this.head > this.top) this.top = this.head; if (this.head >= this.cap) { this.head = 0; this.flush(); } this.lastBirth = this.time; if (L > this.maxLife) this.maxLife = L;
  }
  update(dt: number) {
    this.time += dt; this.U.t.value = this.time; const live = this.time - this.lastBirth < this.maxLife; this.mesh.visible = live; if (this.hi >= 0) this.flush();
    if (live) this.g.instanceCount = this.top; else { this.maxLife = 0; this.head = this.top = 0; }
  }
  /** Marks the particles born since the last call for upload. */
  private flush() { const q = this.buf.updateRanges; if (q.length > 6) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.top * N); } else this.buf.addUpdateRange(this.lo * N, (this.hi - this.lo + 1) * N); this.buf.needsUpdate = true; this.lo = 1e9; this.hi = -1; }
  clear() { this.time += 200; }
}
const ONE: [number, number, number] = [1, 1, 1];

/** Camera facing strips: ball trail plus lightning bolts, one draw. */
export class Ribbons {
  mesh: THREE.Mesh; private pos: Float32Array; private tan: Float32Array; private sw: Float32Array; private col: Float32Array; private g = new THREE.BufferGeometry(); private n = 0; private idx: Uint16Array; private ni = 0; private live: THREE.BufferAttribute[] = [];
  constructor(readonly cap: number) {
    this.pos = new Float32Array(cap * 6); this.tan = new Float32Array(cap * 6); this.sw = new Float32Array(cap * 6); this.col = new Float32Array(cap * 6); this.idx = new Uint16Array(cap * 6); const A = (n: string, a: Float32Array) => { const b = new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage); this.g.setAttribute(n, b); this.live.push(b); }; A('position', this.pos); A('tan', this.tan); A('sw', this.sw); A('col', this.col); this.g.setIndex(new THREE.BufferAttribute(this.idx, 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'attribute vec3 tan, sw, col; varying vec3 vC; varying vec2 v; void main() { vec4 p = viewMatrix * vec4( position, 1.0 ); vec3 d = ( viewMatrix * vec4( tan, 0.0 ) ).xyz; vec3 s = normalize( cross( p.xyz, d ) + vec3( 1e-5 ) ); p.xyz += s * sw.x * sw.y; vC = col; v = vec2( sw.x, sw.z ); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 vC; varying vec2 v; void main() { float e = 1.0 - abs( v.x ); float a = mix( e * e, smoothstep( 0.0, 0.5, e ), v.y ); gl_FragColor = vec4( vC * a, 1.0 );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.a = 0.0; }' });
    this.mesh = new THREE.Mesh(this.g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 11; this.mesh.visible = false; this.mesh.name = 'fx-ribbons';
  }
  begin() { this.n = 0; this.ni = 0; }
  /** pts = flat xyz list; width and brightness come from w(i/n). */
  strip(p: Float32Array, count: number, width: (t: number) => number, r: number, g: number, b: number, bright: (t: number) => number, core = 0) {
    if (count < 2 || this.n + count > this.cap) return; const base = this.n * 2; for (let i = 0; i < count; i++) { const a = Math.max(0, i - 1) * 3, c = Math.min(count - 1, i + 1) * 3, t = i / (count - 1), w = width(t), k = bright(t); for (let s = 0; s < 2; s++) { const o = (this.n * 2 + s) * 3; for (let q = 0; q < 3; q++) { this.pos[o + q] = p[i * 3 + q]; this.tan[o + q] = p[c + q] - p[a + q]; } this.sw[o] = s ? 1 : -1; this.sw[o + 1] = w; this.sw[o + 2] = core; this.col[o] = r * k; this.col[o + 1] = g * k; this.col[o + 2] = b * k; } if (i) { const v = base + i * 2, j = this.ni; this.idx[j] = v - 2; this.idx[j + 1] = v - 1; this.idx[j + 2] = v; this.idx[j + 3] = v; this.idx[j + 4] = v - 1; this.idx[j + 5] = v + 1; this.ni += 6; } this.n++; }
  }
  end() { this.mesh.visible = this.ni > 0; if (!this.ni) return; for (const a of this.live) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 6); a.needsUpdate = true; } const ix = this.g.index!; ix.clearUpdateRanges(); ix.addUpdateRange(0, this.ni); ix.needsUpdate = true; this.g.setDrawRange(0, this.ni); }
}
