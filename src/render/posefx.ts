// Effects of the personality poses: sparkles, hearts, crumbs, puffs. All of them are births in the particle system of fx.ts, so they add no draw
// call. The holograms (trading chart, video editor, crown of light) share one more mesh: up to four panels, one draw, hidden when nobody uses it.
import * as THREE from 'three';
import type { PoseFx } from '../data/poses';
import { ROSTER } from '../data/roster';
import type { C3, Particles, Sty } from './particles';
import { biteBiscuit, held } from './poseprops';
import { ART, poseAtlas } from './posescreen';
import { SP } from './sprites';

export interface PoseFxLayer { object: THREE.Object3D; pose(k: PoseFx, follow: THREE.Object3D, tall: number, stage?: boolean): { dead: boolean }; update(dt: number): void; clear(): void }

const U = (a: number, b: number) => a + Math.random() * (b - a), R = (a = 1) => (Math.random() * 2 - 1) * a, TAU = Math.PI * 2, clamp = (x: number) => Math.min(1, Math.max(0, x)), ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
const st = (s: Partial<Sty> & { sp: number; life: number; s0: number; c0: C3 }): Sty => ({ s1: s.s0, ...s });
/** Bouncy arrival: overshoots a little, then rests at 1. */
const land = (u: number) => { u = clamp(u); const v = u - 1; return 1 + 2.7 * v * v * v + 1.7 * v * v; };

// ---------- styles (sizes in metres for someone 1.8 m tall) ----------
const GOLD: C3 = [2.7, 1.65, 0.42], ROSE: C3 = [2.6, 0.85, 1.25], WHITE: C3 = [3, 2.9, 2.6];
const twinkle = st({ sp: SP.twinkle, life: 0.62, s0: 0.022, s1: 0.055, c0: GOLD, c1: WHITE, rv: 0.7, fi: 0.3, fo: 0.45, sv: 0.4, a: 1 }), twinkleP = st({ ...twinkle, c0: ROSE }), twinkleW = st({ ...twinkle, c0: WHITE });
const mote = st({ sp: SP.twinkle, life: 0.95, s0: 0.038, s1: 0.016, c0: GOLD, m: 4, g: 1.05, sv: 0.5, fo: 0.6, fi: 0.1 }), moteP = st({ ...mote, c0: ROSE }), dot = st({ ...mote, sp: SP.core, s0: 0.016, s1: 0.006, c0: [4, 2.8, 1.2] });
const auraBack = st({ sp: SP.halo, life: 1.5, lv: 0, s0: 0.62, s1: 0.95, sv: 0, c0: [1.2, 0.68, 0.24], a: 0.6, asp: -0.72, fi: 0.22, fo: 0.45 }), auraRay = st({ sp: SP.rays, life: 1.4, lv: 0, s0: 0.6, s1: 1.0, sv: 0, c0: [1.25, 0.72, 0.28], a: 0.34, asp: -1, rv: 0.25, fi: 0.25, fo: 0.4 });
const auraRing = st({ sp: SP.wave, life: 0.95, lv: 0, s0: 0.4, s1: 0.62, sv: 0, c0: [2.4, 1.4, 0.42], a: 0.85, m: 2, fi: 0.12, fo: 0.55 }), auraFloor = st({ sp: SP.wave, life: 0.8, lv: 0, s0: 0.15, s1: 1.05, c0: [2.2, 1.4, 0.7], a: 0.7, m: 2, fo: 0.2 }), auraBeam = st({ sp: SP.beam, life: 0.9, s0: 0.5, s1: 0.95, c0: [1.5, 1.0, 0.5], m: 5, asp: 0.09, a: 0.17, fi: 0.2, fo: 0.35 });
const flashCore = st({ sp: SP.halo, life: 0.17, lv: 0, s0: 0.16, s1: 0.42, c0: [3.4, 3.6, 4], a: 1, fi: 0.02, fo: 0.2 }), flashStar = st({ sp: SP.flare, life: 0.24, lv: 0, s0: 0.5, s1: 0.2, c0: [5, 5.2, 6], fi: 0.02, fo: 0.35 });
const heart = st({ sp: SP.heart, life: 1.5, s0: 0.03, s1: 0.066, c0: [2.2, 0.16, 0.42], c1: [2.3, 0.5, 0.85], add: 0, g: -0.35, dr: 1.3, rv: 0.5, fi: 0.08, fo: 0.62, sv: 0.4 }), heartP = st({ ...heart, c0: [2.4, 0.75, 1.15], c1: [2.6, 1.2, 1.5] }), like = st({ ...heart, sp: SP.like, c0: [1.25, 1.25, 1.25], c1: [1.25, 1.25, 1.25], s0: 0.034, s1: 0.06, rv: 0.4 });
const steam = st({ sp: SP.smoke, life: 1.15, s0: 0.022, s1: 0.085, c0: [0.95, 0.95, 1], a: 0.34, add: 0.35, g: -0.16, dr: 1, rv: 1.2, fi: 0.25, fo: 0.3 });
const crumb = st({ sp: SP.rect, life: 0.75, s0: 0.0085, c0: [0.95, 0.52, 0.2], add: 0, m: 3, g: 6, dr: 0.8, rv: 12, sv: 0.6, fo: 0.85 }), crumbL = st({ ...crumb, c0: [1.25, 0.85, 0.42] }), crumbDust = st({ sp: SP.smoke2, life: 0.35, s0: 0.015, s1: 0.05, c0: [0.9, 0.62, 0.36], a: 0.35, add: 0, dr: 3, g: 0.6, rv: 1, fo: 0.2 });
const dropM = st({ sp: SP.drop, life: 0.62, s0: 0.016, s1: 0.011, c0: [1.3, 1.27, 1.2], add: 0, g: 7, dr: 0.4, sv: 0.5, rv: 0, fo: 0.8 }), dropC = st({ ...dropM, c0: [0.42, 0.17, 0.06], c1: [0.5, 0.2, 0.08], s0: 0.026, s1: 0.018, life: 0.75 }), splat = st({ sp: SP.wave, life: 0.3, s0: 0.02, s1: 0.13, c0: [0.7, 0.36, 0.18], add: 0, a: 0.8, fo: 0.2 }), splatM = st({ ...splat, c0: [1.2, 1.2, 1.15] });
const puff = st({ sp: SP.cloud, life: 0.95, s0: 0.018, s1: 0.1, c0: [0.78, 1.25, 0.62], c1: [1.15, 1.3, 1.05], add: 0, a: 0.85, dr: 2.4, g: -0.25, rv: 1.2, fi: 0.06, fo: 0.4, sv: 0.3 }), burpRing = st({ sp: SP.wave, life: 0.5, lv: 0, s0: 0.03, s1: 0.2, c0: [0.7, 1.7, 0.6], a: 0.8, add: 0.5, dr: 2, fo: 0.25 }), fizz = st({ sp: SP.bubble, life: 1.2, s0: 0.014, s1: 0.026, c0: [1.1, 1.9, 1.1], add: 0.5, dr: 1.5, g: -0.4, sv: 0.6, fo: 0.8 });
const NOTE_C: C3[] = [[2.4, 0.5, 0.75], [2.4, 1.6, 0.25], [0.35, 1.9, 0.8], [0.4, 1.3, 2.6], [2, 0.7, 2.4]], NOTES = NOTE_C.map(c => st({ sp: SP.music, life: 1.5, s0: 0.03, s1: 0.058, c0: c, add: 0.1, g: -0.25, dr: 1, rv: 0.5, fi: 0.1, fo: 0.6 }));
const zed = st({ sp: SP.zed, life: 1.7, lv: 0.05, s0: 0.022, s1: 0.066, c0: [0.95, 1.35, 2.2], add: 0.15, g: -0.05, dr: 0.7, rv: 0.25, fi: 0.12, fo: 0.6, sv: 0.08 }), dust = st({ sp: SP.smoke, life: 0.6, s0: 0.03, s1: 0.13, c0: [0.75, 0.66, 0.56], a: 0.4, add: 0.1, dr: 3, g: -0.25, rv: 1, fo: 0.2, fi: 0.08 });
const bill = st({ sp: SP.note, life: 1.9, s0: 0.062, c0: [1.1, 1.15, 1.05], add: 0, m: 3, g: 1.7, dr: 1.4, rv: 5, fo: 0.85, sv: 0.1 }), coin = st({ sp: SP.coin, life: 1.1, s0: 0.026, c0: [2, 1.6, 0.7], add: 0, m: 3, g: 6, dr: 0.3, rv: 12, fo: 0.85 });
const gain = st({ sp: SP.gain, life: 1.1, lv: 0.1, s0: 0.045, s1: 0.062, c0: [0.25, 2.3, 0.85], add: 0, dr: 0.8, rv: 0, fi: 0.12, fo: 0.55, sv: 0.15 }), loss = st({ ...gain, sp: SP.loss, c0: [2.6, 0.22, 0.32] });

// ---------- holograms ----------
const SLOTS = 4, HALF = 0.35, ASP = 0.45 / 0.7, NC = 14;
/** Closing prices: a climb with two honest dips, and a promising start that falls off a cliff. */
const RISE = [0.06, 0.15, 0.1, 0.22, 0.31, 0.25, 0.2, 0.36, 0.48, 0.43, 0.58, 0.7, 0.66, 0.84, 0.97], CRASH = [0.66, 0.74, 0.7, 0.82, 0.93, 0.88, 0.96, 0.8, 0.58, 0.64, 0.42, 0.27, 0.32, 0.13, 0.03];
const glArr = (n: string, a: number[]) => `const float ${n}[${a.length}] = float[${a.length}]( ${a.map(x => x.toFixed(3)).join(', ')} );`, rect = (r: readonly number[]) => `vec4( ${(r[0] / 1024).toFixed(5)}, ${(r[1] / 1024).toFixed(5)}, ${(r[2] / 1024).toFixed(5)}, ${(r[3] / 1024).toFixed(5)} )`;
const HVERT = `attribute vec2 slot; uniform vec4 P[${SLOTS}], S[${SLOTS}], I[${SLOTS}]; varying vec2 v; varying vec4 vI; varying float part, front;
void main() { int i = int( slot.x + 0.5 ); vI = I[i]; part = slot.y; front = step( 0.0, S[i].w ); v = position.xy; bool crown = vI.x > 2.5; if ( vI.z <= 0.001 || ( crown && part > 0.5 ) ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
  float o = vI.z * smoothstep( 0.0, 0.22, vI.y ), o2 = smoothstep( 0.0, 0.12, vI.y ); vec4 c = viewMatrix * vec4( P[i].xyz, 1.0 ); vec2 h = crown ? vec2( 1.0, 0.75 ) * P[i].w : vec2( mix( 0.5, 1.0, o2 ), ${ASP.toFixed(4)} * max( o, 0.02 ) ) * P[i].w;
  vec2 q = part < 0.5 ? position.xy : vec2( position.x, S[i].w ); q *= h; q.x *= 1.0 - 0.07 * front * q.y / max( h.y, 0.001 );   /* in front of the body it leans back a little */
  /* nudged towards the camera along the line of sight, so it stays where it is in the picture but clears arms and belly */
  if ( part > 0.5 && position.y > 0.0 ) { c = viewMatrix * vec4( S[i].xyz, 1.0 ); c.xyz *= 1.0 - 0.1 / length( c.xyz ); } else { c.xyz *= 1.0 - ( crown ? 0.0 : front > 0.5 ? 0.42 : 0.12 ) / length( c.xyz ); c.xy += q; }
  gl_Position = projectionMatrix * c; }`;
const HFRAG = `uniform sampler2D map; varying vec2 v; varying vec4 vI; varying float part, front;
${glArr('UP', RISE)}
${glArr('DN', CRASH)}
const float A = ${(1 / ASP).toFixed(4)}; const vec3 GREEN = vec3( 0.06, 1.9, 0.62 ), RED = vec3( 2.3, 0.13, 0.22 );
float box( vec2 p, vec2 b, float r ) { vec2 d = abs( p ) - b + r; return length( max( d, 0.0 ) ) + min( max( d.x, d.y ), 0.0 ) - r; }
float val( int i ) { i = clamp( i, 0, ${NC} ); return vI.x < 0.5 ? UP[i] : DN[i]; }
float avg( int i ) { return ( val( i - 1 ) + val( i ) + val( i + 1 ) ) / 3.0; }
float seg( vec2 p, vec2 a, vec2 b ) { vec2 q = p - a, d = b - a; return length( q - d * clamp( dot( q, d ) / dot( d, d ), 0.0, 1.0 ) ); }
vec4 art( vec4 r, vec2 u, vec2 dx, vec2 dy ) { if ( u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0 ) return vec4( 0.0 ); vec2 k = vec2( r.z, r.w ); return textureGrad( map, vec2( r.x + u.x * r.z, 1.0 - r.y - ( 1.0 - u.y ) * r.w ), dx * k, dy * k ); }
/* one glyph: 0-9 + - . % $ */
float glyph( float n, vec2 u, vec2 dx, vec2 dy ) { vec4 r = ${rect(ART.glyph)}; r.z /= 15.0; r.x += n * r.z; return art( r, u, dx, dy ).a; }
/* +12.4% in six cells, u.x runs 0..6 */
float number( float x, vec2 u, vec2 dx, vec2 dy ) { if ( u.x < 0.0 || u.x >= 6.0 || u.y < 0.0 || u.y > 1.0 ) return 0.0; float a = abs( x ), k = floor( u.x ), n = k < 0.5 ? ( x < 0.0 ? 11.0 : 10.0 ) : k < 1.5 ? floor( mod( a / 10.0, 10.0 ) ) : k < 2.5 ? floor( mod( a, 10.0 ) ) : k < 3.5 ? 12.0 : k < 4.5 ? floor( mod( a * 10.0, 10.0 ) ) : 13.0; return glyph( n, vec2( fract( u.x ), u.y ), dx, dy ); }
void main() { float t = vI.y, k = vI.x, cov = 0.0, solid = 1.0; vec3 C = vec3( 0.0 );
  if ( k > 2.5 ) { vec2 u = v * 0.5 + 0.5, u2 = u * vec2( 1.24, 1.24 ) - 0.12; vec4 s = art( ${rect(ART.crown)}, u2, dFdx( u2 ), dFdy( u2 ) ); float sh = exp( -pow( ( v.x + v.y * 0.35 + 1.6 - t * 3.4 ) * 4.0, 2.0 ) ), g = exp( -dot( v, v ) * 2.6 ) * smoothstep( 1.0, 0.5, length( v ) ); C = mix( vec3( 1.9, 1.15, 0.4 ), s.rgb * ( 1.35 + 2.2 * sh ), s.a ); cov = max( s.a * 0.94, g * 0.5 ) * vI.z; solid = s.a; }
  else if ( part > 0.5 ) { float w = 0.5 - 0.5 * v.y, x = v.x / max( w, 0.02 ); vec3 tint = k < 0.5 ? vec3( 0.2, 1.5, 0.9 ) : k < 1.5 ? vec3( 1.7, 0.35, 0.4 ) : vec3( 0.45, 0.9, 1.9 ); C = tint; cov = 0.3 * ( 1.0 - 0.72 * w ) * ( 0.75 + 0.25 * sin( x * 14.0 + t * 5.0 ) ) * smoothstep( 1.0, 0.8, abs( x ) ) * vI.z * smoothstep( 0.0, 0.12, t ); solid = 0.0; }
  else {
    vec2 p = v * vec2( A, 1.0 ), dx = dFdx( p ), dy = dFdy( p ); float px = length( vec2( dx.x, dy.y ) ) * 0.75, sd = box( p, vec2( A, 1.0 ) - 0.03, 0.13 ), in0 = 1.0 - smoothstep( -px, px, sd ); vec3 tint = k < 0.5 ? vec3( 0.15, 1.5, 0.9 ) : k < 1.5 ? vec3( 1.9, 0.3, 0.36 ) : vec3( 0.4, 0.95, 2.0 );
    C = mix( vec3( 0.004, 0.016, 0.034 ), tint * 0.05, 0.5 + 0.5 * v.y ); float al = mix( 0.88, 0.76, front ), e = 0.0; vec3 c1;
    #define PUT( col, m ) { e = clamp( m, 0.0, 1.0 ); C = mix( C, col, e ); al = max( al, e ); }
    if ( k < 1.5 ) {
      float dir = k < 0.5 ? 1.0 : -1.0, T = max( 0.0, ( t - 0.18 ) * ( k < 0.5 ? 5.6 : 5.0 ) ), x0 = -A + 0.12, x1 = A - 0.12, y0 = -0.88, y1 = 0.3, cw = ( x1 - x0 ) / ${NC}.0, H = y1 - y0; vec3 col = k < 0.5 ? GREEN : RED;
      float crash = k > 0.5 ? smoothstep( 8.0, 13.0, T ) : 0.0; C += vec3( 0.16, 0.0, 0.01 ) * crash * ( 0.6 + 0.4 * sin( t * 11.0 ) );
      if ( p.y < 0.45 && p.y > y0 - 0.06 ) { vec2 gr = abs( fract( p / vec2( cw * 2.0, H / 5.0 ) ) - 0.5 ) * vec2( cw * 2.0, H / 5.0 ); PUT( tint * 0.24, 0.55 * ( 1.0 - smoothstep( px * 0.4, px * 1.3, min( gr.x, gr.y ) ) ) ) }
      /* big arrow in the empty corner of the chart */
      { vec2 q = p - vec2( x0 + 0.42, k < 0.5 ? 0.1 : -0.52 ); q.y = q.y * dir - 0.05 * sin( t * 7.0 ); float hd = max( abs( q.x ) + q.y - 0.27, 0.02 - q.y ), sm = box( q - vec2( 0.0, -0.11 ), vec2( 0.095, 0.16 ), 0.02 ), d = min( hd, sm ), on = smoothstep( 3.0, 5.0, T ); PUT( col * 0.8, on * 0.85 * ( 1.0 - smoothstep( -px, px, d ) ) ) }
      float cx = ( p.x - x0 ) / cw; int i = int( floor( cx ) );
      if ( cx >= 0.0 && cx < ${NC}.0 ) { float g = T - float( i ); if ( g > 0.0 ) { float gg = min( g, 1.0 ), o = val( i ), cl = mix( o, val( i + 1 ), gg * gg * ( 3.0 - 2.0 * gg ) ) + ( 1.0 - gg ) * 0.05 * sin( t * 23.0 ), f = ( fract( cx ) - 0.5 ) * cw, hi = max( o, cl ), lo = min( o, cl ), wk = 0.05 + 0.06 * fract( float( i ) * 0.618 ); c1 = cl >= o ? GREEN : RED;
        float b = box( vec2( f, p.y - y0 - H * 0.5 * ( hi + lo ) ), vec2( cw * 0.39, max( 0.05, 0.5 * H * ( hi - lo ) + 0.02 ) ), 0.02 ), w = box( vec2( f, p.y - y0 - H * 0.5 * ( hi + lo ) ), vec2( 0.013, H * ( 0.5 * ( hi - lo ) + wk ) ), 0.0 ), last = float( i ) > T - 1.6 ? 1.0 : 0.0; PUT( c1 * 0.6, 0.35 * exp( -max( b, 0.0 ) * 14.0 ) ) PUT( c1 * 0.8, 1.0 - smoothstep( -px, px, w ) ) PUT( c1 * ( 0.72 + 0.4 * last + 0.25 * smoothstep( 0.03, -0.06, abs( f ) - 0.02 ) ), 1.0 - smoothstep( -px, px, b ) ) } }
      /* glowing price line with a bright head */
      { float cl = min( T, ${NC}.0 ), d = 9.0; for ( int j = -1; j <= 1; j++ ) { float a = float( i + j ), b = min( a + 1.0, cl ); if ( a < 0.0 || a >= cl ) continue; float va = avg( i + j ) + 0.13, vb = mix( va, avg( i + j + 1 ) + 0.13, b - a ); d = min( d, seg( p, vec2( x0 + a * cw, y0 + H * va ), vec2( x0 + b * cw, y0 + H * vb ) ) ); }
        float hv = mix( avg( int( cl ) ), avg( int( cl ) + 1 ), fract( cl ) ) + 0.13, dh = length( p - vec2( x0 + cl * cw, y0 + H * hv ) ); vec3 lc = k < 0.5 ? vec3( 2.6, 2.0, 0.55 ) : vec3( 2.6, 1.3, 0.9 ); PUT( lc * 0.7, 0.38 * exp( -d * 26.0 ) ) PUT( lc, 1.0 - smoothstep( 0.012, 0.012 + px * 1.6, d ) ) PUT( lc * 1.5, exp( -dh * ( 24.0 + 6.0 * sin( t * 12.0 ) ) ) * 1.5 ) }
      vec2 u = ( p - vec2( x0, 0.55 ) ) / vec2( 1.2, 0.3 ); PUT( vec3( 1.5, 1.6, 1.7 ), art( ${rect(ART.forex)}, u, dx / vec2( 1.2, 0.3 ), dy / vec2( 1.2, 0.3 ) ).a )
      u = ( p - vec2( x1 - 1.23, 0.51 ) ) / vec2( 0.205, 0.38 ); PUT( col * 1.15, number( vI.w, u, dx / vec2( 0.205, 0.38 ), dy / vec2( 0.205, 0.38 ) ) )
    } else {
      float x0 = -A + 0.12, W = 2.0 * A - 0.24, u = ( p.x - x0 ) / W, ph = clamp( ( t - 0.2 ) * 0.72, 0.0, 1.0 ), cut[5] = float[5]( 0.0, 0.24, 0.5, 0.76, 1.0 ); int on = ph < 0.24 ? 0 : ph < 0.5 ? 1 : ph < 0.76 ? 2 : 3;
      { vec2 s = vec2( 1.36, 0.8 ), q = ( p - vec2( x0, 0.08 ) ) / s; vec4 r = ${rect(ART.clips)}; r.z /= 4.0; r.x += r.z * float( on ); float d = box( p - vec2( x0, 0.08 ) - s * 0.5, s * 0.5, 0.06 ); PUT( art( r, q, dx / s, dy / s ).rgb * 1.5, 1.0 - smoothstep( -px, px, d ) ) PUT( tint, 0.9 * ( 1.0 - smoothstep( px, px * 2.4, abs( d ) ) ) ) }
      { vec2 s = vec2( 1.2, 0.3 ); PUT( vec3( 1.5, 1.6, 1.8 ), art( ${rect(ART.edit)}, ( p - vec2( 0.2, 0.56 ) ) / s, dx / s, dy / s ).a ) s = vec2( 0.42 ); vec2 q = p - vec2( 0.62, 0.08 ); float sn = 0.18 * sin( t * 16.0 ); q -= s * 0.5; q = mat2( cos( sn ), sin( sn ), -sin( sn ), cos( sn ) ) * q + s * 0.5; PUT( vec3( 2.3, 1.7, 0.5 ), art( ${rect(ART.cut)}, q / s, dx / s, dy / s ).a ) }
      if ( u > 0.0 && u < 1.0 ) { for ( int j = 0; j < 4; j++ ) { float a = cut[j], b = cut[j + 1], ga = j > 0 ? 0.012 * smoothstep( 0.0, 0.05, ph - a ) : 0.0, gb = j < 3 ? 0.012 * smoothstep( 0.0, 0.05, ph - b ) : 0.0; if ( u < a || u > b ) continue; float l = x0 + W * ( a + ga ), r = x0 + W * ( b - gb ); vec2 m = vec2( ( l + r ) * 0.5, -0.25 ), hs = vec2( ( r - l ) * 0.5, 0.2 ); float d = box( p - m, hs, 0.05 * step( 0.001, ga + gb ) ); vec4 q = ${rect(ART.clips)}; q.z /= 4.0; q.x += q.z * float( j ); vec2 z = vec2( 0.711, 0.4 ); PUT( art( q, vec2( fract( ( p.x - l ) / z.x ), ( p.y + 0.45 ) / 0.4 ), dx / z, dy / z ).rgb * ( j == on ? 1.7 : 1.05 ), 1.0 - smoothstep( -px, px, d ) )
          if ( j > 0 ) PUT( vec3( 3.0 ), exp( -abs( p.x - x0 - W * a ) * 16.0 ) * exp( -max( ph - a, 0.0 ) * 14.0 ) * step( a, ph ) * step( abs( p.y + 0.4 ), 0.42 ) ) }
        float n = floor( u * 46.0 ), h = 0.03 + 0.12 * abs( sin( n * 1.9 ) * sin( n * 0.43 + 1.0 ) ), f = ( fract( u * 46.0 ) - 0.5 ) * W / 46.0; PUT( vec3( 0.2, 1.6, 1.0 ) * ( u < ph ? 1.0 : 0.45 ), 1.0 - smoothstep( -px, px, box( vec2( f, p.y + 0.62 ), vec2( 0.02, h ), 0.01 ) ) )
        PUT( vec3( 1.9, 0.85, 0.16 ), 1.0 - smoothstep( -px, px, box( p - vec2( x0 + W * 0.2, -0.86 ), vec2( W * 0.17, 0.055 ), 0.05 ) ) ) PUT( vec3( 1.0, 0.4, 2.0 ), 1.0 - smoothstep( -px, px, box( p - vec2( x0 + W * 0.68, -0.86 ), vec2( W * 0.24, 0.055 ), 0.05 ) ) ) }
      { vec2 q = p - vec2( x0 + W * ph, -0.42 ); PUT( vec3( 2.6 ), 1.0 - smoothstep( -px, px, box( q, vec2( 0.016, 0.52 ), 0.0 ) ) ) PUT( vec3( 2.6 ), 1.0 - smoothstep( -px, px, max( abs( q.x ) * 1.2 + 0.4 - q.y, q.y - 0.52 ) ) ) }
    }
    PUT( tint * 1.2, 1.0 - smoothstep( 0.012, 0.012 + px * 1.8, abs( sd + 0.02 ) ) ) C *= 0.94 + 0.06 * sin( v.y * 46.0 - t * 9.0 ); C += tint * 0.5 * exp( -pow( ( v.y + 1.3 - fract( t * 0.55 ) * 2.6 ) * 9.0, 2.0 ) ) * 0.25;
    cov = al * in0 * vI.z * ( t < 0.32 ? 0.7 + 0.3 * sin( t * 90.0 ) : 1.0 ); }
  if ( cov < 0.004 ) discard; gl_FragColor = vec4( C, 1.0 );
#include <tonemapping_fragment>
#include <colorspace_fragment>
  gl_FragColor = vec4( gl_FragColor.rgb * cov, cov * solid ); }`;

class Holo {
  mesh: THREE.Mesh; P = Array.from({ length: SLOTS }, () => new THREE.Vector4()); S = Array.from({ length: SLOTS }, () => new THREE.Vector4()); I = Array.from({ length: SLOTS }, () => new THREE.Vector4()); used = new Uint8Array(SLOTS); private drawn = 0;
  constructor() {
    const pos: number[] = [], slot: number[] = [], idx: number[] = []; for (let i = 0; i < SLOTS; i++) { const o = i * 7; pos.push(0, 1, 0, -1, -1, 0, 1, -1, 0, -1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0); for (let j = 0; j < 7; j++) slot.push(i, j < 3 ? 1 : 0); idx.push(o, o + 1, o + 2, o + 3, o + 4, o + 5, o + 3, o + 5, o + 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('slot', new THREE.Float32BufferAttribute(slot, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: HVERT, fragmentShader: HFRAG, uniforms: { map: { value: poseAtlas() }, P: { value: this.P }, S: { value: this.S }, I: { value: this.I } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
    this.mesh.name = 'fx-holo'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 11.5; this.mesh.matrixAutoUpdate = false; this.mesh.onAfterRender = () => { this.drawn++; };
  }
  take() { for (let i = 0; i < SLOTS; i++) if (!this.used[i]) { this.used[i] = 1; return i; } return -1; }
  free(i: number) { if (i < 0) return; this.used[i] = 0; this.I[i].z = 0; }
  /** Drawn empty until the GPU has seen it a few times (that happens behind the loading screen), then only while a panel is up. */
  tick() { let on = this.drawn < 3; for (let i = 0; i < SLOTS; i++) if (this.used[i]) on = true; this.mesh.visible = on; }
}

// ---------- the running effects ----------
/** Particle anchors that are free for people: what is born on one moves along with whoever it follows. */
const LENT = [7, 9, 10, 11], NONE = 8, TAIL = 1.3;
interface Run { an: number; k: PoseFx; f: THREE.Object3D; h: number; hh: number; hl: number; sg: number; t: number; acc: number; n: number; dead: boolean; head: THREE.Object3D | null; slot: number; side: number; out: number; had: boolean; stage: boolean }
const DUR: Record<PoseFx, number> = { glow: 1.6, sparkle: 0.8, flash: 0.3, hearts: 1.3, likes: 1.8, edit: 2.4, forexUp: 6, forexDown: 6, steam: 6, splash: 0.25, crumbs: 0.1, notes: 1.3, burp: 0.55, milk: 0.35, cash: 0.7, crown: 1.7, zzz: 1.9, dust: 0.4 };
const V = new THREE.Vector3(), W = new THREE.Vector3(), D = new THREE.Vector3(), HOLO: Partial<Record<PoseFx, number>> = { forexUp: 0, forexDown: 1, edit: 2, crown: 3 };
const at = (o: THREE.Object3D, x: number, y: number, z: number) => V.set(x, y, z).applyMatrix4(o.matrixWorld);

export function createPoseFx(P: Particles, Q: number): PoseFxLayer {
  const object = new THREE.Group(), holo = new Holo(), runs: Run[] = []; object.name = 'fx-poses'; object.add(holo.mesh);
  /** A point: lips for a head, the middle of the grip for a hand (`up` along the prop), the floor for a body. */
  const spot = (r: Run, up = 0) => r.sg ? at(r.f, r.sg * 0.45 * r.hl, -0.035, up) : r.head === r.f ? at(r.f, 0, 0.095 * r.hh, 0.44 * r.hh) : at(r.f, 0, 0, 0);
  /** Moves V out of the outline of the head: no star, heart or thumb is ever born on a face. */
  const clearFace = (r: Run, m = 0) => { if (!r.head) return; const x = V.x, y = V.y, z = V.z; at(r.head, 0, 0.42 * r.hh, 0); const cx = V.x, cy = V.y, dx = x - cx, dy = (y - cy) * 0.86, d = Math.hypot(dx, dy), q = 0.6 * r.hh + m; if (d >= q) { V.set(x, y, z); return; } if (d < 0.02) V.set(cx + (r.sg || 1) * q, cy, z); else V.set(cx + (dx * q) / d, cy + (dy * q) / d / 0.86, z); };
  /** For what rises: out of the whole column the head stands in, to side d. */
  const clearColumn = (r: Run, d: number, m: number) => { if (!r.head) return; const e = r.head.matrixWorld.elements, q = 0.52 * r.hh + m; if ((V.x - e[12]) * d < q) V.x = e[12] + d * q; };
  const lent = new Uint8Array(12), lend = () => { for (const a of LENT) if (!lent[a]) { lent[a] = 1; return a; } return NONE; }, release = (r: Run) => { if (r.an !== NONE) { lent[r.an] = 0; r.an = NONE; } };
  const births = (r: Run, dt: number, perSec: number) => { r.acc = Math.min(r.acc + dt * perSec * Q, 4); const n = Math.floor(r.acc); r.acc -= n; return n; }, many = (n: number) => Math.max(1, Math.round(n * Q));
  const panel = (r: Run, dt: number) => {
    const kind = HOLO[r.k]!, i = r.slot, prop = held(r.f, 'phone'); if (prop) r.had = true; const life = kind === 2 ? 1.62 : DUR[r.k]; if (r.out < 0 && (r.dead || r.t > life || (r.had && !prop))) r.out = 0; if (r.out >= 0) r.out += dt; if (r.out > 0.16) return false; if (!r.head) return false;
    const k = 0.72 + 0.28 * Math.min(1.1, r.h / 1.8), w = HALF * k * (r.stage ? 0.87 : 1); if (prop) W.setFromMatrixPosition(prop.matrixWorld); else W.copy(spot(r)); holo.S[i].set(W.x, W.y + (r.stage ? -0.05 : 0.05), W.z, r.stage ? 1 : -1); at(r.head, 0, 0.42 * r.hh, 0);
    if (!r.side) r.side = V.x < -0.3 ? 1 : V.x > 0.3 ? -1 : W.x < V.x ? -1 : 1;      // towards the middle of the picture: never cut off, never under the speech bubble
    const x = r.stage ? V.x : V.x + r.side * (0.62 * r.hh + w + 0.03), bob = 0.012 * Math.sin(r.t * 2.4), z = V.z + (r.stage ? 0.1 : 0.12); let y = Math.max(V.y - 0.02, W.y + w * ASP + 0.1) + bob; if (r.stage) y = Math.min(V.y - 1.15 * r.hh, W.y - 0.13) - w * ASP + bob;      // select stage: before the belly, under chin and phone
    const p = holo.P[i], j = kind === 1 && r.t > 1.7 && r.t < 2.9 ? 0.012 : 0; if (r.t < 0.02 || r.n < 1) { p.set(x, y, z, w); r.n = 1; } else { const s = 1 - Math.exp(-dt * 7); p.x += (x - p.x) * s; p.y += (y - p.y) * s; p.z += (z - p.z) * s; } if (j) { p.x += R(j); p.y += R(j); }
    const u = clamp((r.t - 0.2) / 2.5), g = kind === 0 ? 24.8 * u * u + 2.4 * Math.sin(r.t * 5) * u * (1 - u) + Math.max(0, r.t - 2.7) * 0.7 : u < 0.45 ? 9.4 * u : 4.2 - 47 * ((u - 0.45) / 0.55) ** 1.3 - Math.max(0, r.t - 2.7) * 0.4; holo.I[i].set(kind, r.t, r.out < 0 ? 1 : 1 - r.out / 0.16, g);
    if (kind < 2 && r.out < 0 && r.t > 0.8) for (let b = births(r, dt, 3.4); b > 0; b--) { const up = kind === 0 ? 1 : -1; const e = Math.random() < 0.5 ? -1 : 1; P.emit(up > 0 ? gain : loss, p.x + (r.stage && up > 0 ? e * w * U(1.08, 1.25) : R(w * 0.85)), p.y + (r.stage && up > 0 ? U(-0.6, 0.6) : up * 0.98) * w * ASP, p.z + 0.1, R(0.05), up * U(0.16, 0.3), 0, k, 8, R(0.1)); }
    return true;
  };
  const crown = (r: Run) => {
    if (r.t > DUR.crown || r.dead) return false; const u = r.t / 0.55, p = holo.P[r.slot]; at(r.f, 0, (1.09 + 0.75 * (1 - land(u)) + 0.02 * Math.sin(r.t * 5)) * r.hh, 0.32 * r.hh); p.set(V.x, V.y, V.z, r.hh * 0.7 * (0.7 + 0.3 * land(u))); holo.I[r.slot].set(3, r.t, ease(r.t / 0.18) * (1 - ease((r.t - DUR.crown + 0.35) / 0.35)), 0);
    if (r.n < 1 && u > 0.72) { r.n = 1; for (let i = many(9); i > 0; i--) { const a = U(-0.35, Math.PI + 0.35); P.emit(i % 3 ? twinkle : twinkleP, V.x + Math.cos(a) * r.hh * 0.62, V.y + Math.sin(a) * r.hh * 0.4, V.z + 0.05, Math.cos(a) * 0.22, Math.sin(a) * 0.2, 0, 0.8, 8, 0); } } return true;
  };
  const step = (r: Run, dt: number): boolean => {
    const s = 0.62 + 0.38 * Math.min(1.1, r.h / 1.8), first = r.t === 0; r.t += Math.max(dt, 1e-5); if (r.slot >= 0) return r.k === 'crown' ? crown(r) : panel(r, dt); const t = r.t, A = P.anchors[r.an], an = r.an;
    if (an !== NONE) { at(r.f, 0, 0, 0); A.copy(V); if (t > DUR[r.k] + TAIL) return false; if (r.dead || t > DUR[r.k]) return true; } else if (r.dead || t > DUR[r.k]) return false;      // the last sparks still travel along
    switch (r.k) {
      case 'glow': { at(r.f, 0, 0, 0); if (an !== NONE) V.set(0, 0, 0); const x = V.x, y = V.y, z = V.z, H = r.h;
        if (first) { P.emit(auraBack, x, y + H * 0.4, z, 0, H * 0.16, 0, H * 0.75, an, 0); P.emit(auraRay, x, y + H * 0.55, z, 0, H * 0.1, 0, H * 0.62, an); P.emit(auraFloor, x, y + 0.02, z, 0, 0, 0, s, an); for (let i = many(9); i > 0; i--) { const a = U(Math.PI, TAU), q = U(0.3, 0.5) * s; P.emit(auraBeam, x + Math.cos(a) * q, y, z + Math.sin(a) * q, 0, 0, 0, H * U(0.5, 0.75), an, R(0.05)); } }
        if (r.n < 3 && t > r.n * 0.3) { r.n++; P.emit(auraRing, x, y + 0.03, z, 0, H * 1.12, 0, s * 1.1, an); }                                // rings of light travel up around the whole body
        if (t < 1.15) for (let i = births(r, dt, 46); i > 0; i--) P.emit(i % 3 ? (Math.random() < 0.7 ? mote : moteP) : dot, x, y + H * (0.02 + 0.55 * clamp(t / 1.1) * Math.random() + 0.12 * Math.random()), z, Math.random() * TAU, U(2.2, 4), U(0.3, 0.46) * s, H * 0.55, an); return true; }
      case 'sparkle': for (let i = births(r, dt, 17); i > 0; i--) { const c = r.n++ % 3, y = c ? twinkle : r.n % 2 ? twinkleW : twinkleP; if (r.sg) { const a = Math.random() * TAU, q = U(0.05, 0.13) * s; spot(r, held(r.f, 'mirror') ? 0.15 : 0.04); V.x += Math.cos(a) * q; V.y += Math.sin(a) * q; clearFace(r, 0.05 * s); P.emit(y, V.x, V.y, V.z + 0.05, Math.cos(a) * 0.12, Math.sin(a) * 0.12 + 0.05, 0, s, 8, R(0.2)); }
        else if (r.head === r.f) { const a = U(-0.45, Math.PI + 0.45), q = U(0.72, 0.95) * r.hh; at(r.f, 0, 0.45 * r.hh, 0); V.sub(A); P.emit(y, V.x + Math.cos(a) * q, V.y + Math.sin(a) * q, V.z + 0.08, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0, s, an, R(0.2)); } else { at(r.f, 0, 0, 0); V.sub(A); const a = Math.random() * TAU, q = U(0.32, 0.5) * s, f = Math.random(); P.emit(y, V.x + Math.cos(a) * q, V.y + r.h * (0.06 + 0.84 * f), V.z + Math.abs(Math.sin(a)) * q * (f > 0.7 ? -1 : 1), 0, 0.12, 0, s * 1.15, an, R(0.2)); } } return true;
      case 'flash': if (r.sg) { if (first) { spot(r, 0.07); P.emit(flashCore, V.x, V.y, V.z + 0.05, 0, 0, 0, 0.8, 8, 0); P.emit(flashStar, V.x, V.y, V.z + 0.06, 0, 0, 0, 0.7, 8, 0.2); } } else if (r.n < 3 && t > r.n * 0.09) { at(r.f, 0, 0, 0); const d = r.n++ & 1 ? 1 : -1; V.x += d * U(0.5, 0.85) * s; V.y += r.h * U(0.35, 0.85); V.z += U(0.1, 0.5); P.emit(flashCore, V.x, V.y, V.z, 0, 0, 0, s, 8, 0); P.emit(flashStar, V.x, V.y, V.z, 0, 0, 0, s, 8, R(0.3)); } return true;
      case 'hearts': for (let i = births(r, dt, 13); i > 0; i--) { spot(r, 0.05); V.x += R(0.05); V.y += R(0.03); const d = r.head && V.x < r.head.matrixWorld.elements[12] ? -1 : 1; clearColumn(r, d, 0.05 + U(0, 0.08)); P.emit(r.n++ & 1 ? heart : heartP, V.x, V.y, V.z + 0.06, d * U(0.1, 0.45) + R(0.08), U(0.3, 0.7), U(0, 0.3), s * 1.1, 8, R(0.35)); } return true;
      case 'likes': for (let i = births(r, dt, 11); i > 0; i--) { spot(r, 0.1); V.x += R(0.03); const d = r.n & 2 ? r.sg : -r.sg; clearColumn(r, d, 0.04 + U(0, 0.05)); P.emit(r.n++ % 3 === 1 ? like : r.n & 1 ? heart : heartP, V.x, V.y, V.z + 0.04, d * U(0.1, 0.45), U(0.42, 0.85), 0, s, 8, R(0.3)); } return true;
      case 'steam': { const cup = held(r.f, 'coffee'); if (cup) r.had = true; else if (r.had) return false; if (cup && r.head && Math.abs(cup.matrixWorld.elements[12] - r.head.matrixWorld.elements[12]) < 0.6 * r.hh && cup.matrixWorld.elements[13] > r.head.matrixWorld.elements[13] - 0.25) return true;      /* no fog on the face while drinking */ for (let i = births(r, dt, 9); i > 0; i--) { if (cup) W.setFromMatrixColumn(cup.matrixWorld, 1).normalize().multiplyScalar(0.075).add(V.setFromMatrixPosition(cup.matrixWorld)), V.copy(W); else spot(r, 0.07); P.emit(steam, V.x + R(0.018), V.y + 0.005, V.z + R(0.018), R(0.04), U(0.1, 0.2), 0, 1); } return true; }
      case 'splash': if (first) { spot(r, 0.085); for (let i = many(16); i > 0; i--) { const a = Math.random() * TAU, q = U(0.15, 0.7); P.emit(dropC, V.x, V.y + 0.01, V.z, Math.cos(a) * q, U(0.9, 1.9), Math.sin(a) * q * 0.7, 1, 8, R(0.4)); } P.emit(splat, V.x, V.y + 0.015, V.z + 0.02, 0, 0, 0, 1); } return true;
      case 'milk': if (first) { spot(r, 0.075); D.set(0, 0, 1).transformDirection(r.f.matrixWorld); const hd = !r.sg; if (!hd) P.emit(splatM, V.x, V.y, V.z + 0.02, 0, 0, 0, 0.7); for (let i = many(hd ? 7 : 11); i > 0; i--) P.emit(dropM, V.x + R(0.012), V.y - (hd ? 0.012 : 0), V.z, (hd ? D.x * 0.25 : 0) + R(hd ? 0.22 : 0.5), hd ? U(-0.05, 0.45) : U(0.7, 1.5), hd ? D.z * U(0.15, 0.4) : R(0.4), hd ? 0.8 : 1, 8, R(0.3)); } return true;
      case 'crumbs': if (first) { spot(r); W.copy(V); biteBiscuit(W); spot(r); D.set(0, 0, 1).transformDirection(r.f.matrixWorld); for (let i = many(13); i > 0; i--) P.emit(i % 3 ? crumb : crumbL, V.x + R(0.025), V.y - 0.004 + R(0.008), V.z, D.x * 0.25 + R(0.4), U(-0.05, 0.65), D.z * U(0.1, 0.45) + R(0.1), 1.1); P.emit(crumbDust, V.x, V.y - 0.012, V.z + 0.01, D.x * 0.15, -0.05, D.z * 0.15); } return true;
      case 'notes': for (let i = births(r, dt, 5.4); i > 0; i--) { const n = r.n++, d = n & 1 ? 1 : -1; if (r.sg) { spot(r, 0.1); clearColumn(r, d, 0.03); } else at(r.f, d * 0.55 * r.hh, 0.72 * r.hh, 0); P.emit(NOTES[n % 5], V.x + d * U(0, 0.04), V.y, V.z + 0.04, d * U(0.1, 0.32), U(0.22, 0.45), 0, s * 1.15, 8, R(0.25)); } return true;
      case 'burp': { D.set(0, 0, 1).transformDirection(r.f.matrixWorld); const d = D.x < -0.15 ? -1 : 1; if (r.n < 3 && t > r.n * 0.15) { spot(r); r.n++; P.emit(burpRing, V.x + d * 0.1, V.y - 0.02, V.z + 0.03, d * 0.85 + D.x * 0.3, -0.12, D.z * 0.3, 0.5 + r.n * 0.13); }
        for (let i = births(r, dt, 34); i > 0; i--) { spot(r); const a = U(-0.55, 0.25), q = U(0.45, 1.15); P.emit(i % 3 ? puff : fizz, V.x + d * 0.012, V.y - 0.012, V.z + 0.015, d * Math.cos(a) * q + D.x * 0.3, Math.sin(a) * q * 0.7, D.z * U(0.15, 0.5), 0.75); } return true; }
      case 'cash': for (let i = births(r, dt, 22); i > 0; i--) { spot(r, 0.02); P.emit(r.n++ % 4 ? bill : coin, V.x + R(0.04), V.y + 0.03, V.z + 0.05, R(0.9), U(0.9, 2), U(0.1, 0.7), 1); } return true;
      case 'zzz': if (r.n < 3 && t > 0.05 + r.n * 0.58) { r.n++; at(r.f, r.hh * 0.42, 0.72 * r.hh, 0.1); P.emit(zed, V.x, V.y, V.z, 0.17, 0.26, 0, s * 1.3, 8, 0.12); } return true;
      case 'dust': for (let i = births(r, dt, 26); i > 0; i--) { at(r.f, 0, 0, 0); P.emit(r.n++ % 4 === 3 ? twinkleW : dust, V.x + R(0.16) * s, V.y + U(0.02, 0.08), V.z + U(0.05, 0.22), R(0.6), U(0.1, 0.4), U(0, 0.4), s * 0.9); } return true;
    }
    return false;
  };
  return {
    object,
    pose(k, f, tall, stage = false) {
      let b = ROSTER.daddy.body; for (const c of Object.values(ROSTER)) if (Math.abs(c.body.height - tall) < Math.abs(b.height - tall)) b = c.body;
      const hand = f.name === 'handL' ? 1 : f.name === 'handR' ? -1 : 0; let root: THREE.Object3D = f; if (hand) while (root.parent && (root.parent as THREE.Bone).isBone) root = root.parent; const head = f.name === 'head' ? f : hand ? root.getObjectByName('head') ?? null : null;
      const r: Run = { an: k === 'glow' || (k === 'sparkle' && !hand) ? lend() : NONE, k, f, h: tall, hh: b.headH, hl: b.handLen, sg: hand, t: 0, acc: 0.99, n: 0, dead: false, head, slot: HOLO[k] === undefined ? -1 : holo.take(), side: 0, out: -1, had: false, stage }; if (HOLO[k] === undefined || r.slot >= 0) runs.push(r); return r;
    },
    update(dt) { let w = 0; for (let i = 0; i < runs.length; i++) { const r = runs[i]; if (step(r, dt)) runs[w++] = r; else { holo.free(r.slot); release(r); } } runs.length = w; holo.tick(); },
    clear() { for (const r of runs) { holo.free(r.slot); release(r); } runs.length = 0; holo.tick(); },
  };
}
