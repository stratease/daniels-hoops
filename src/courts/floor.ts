// The playing surface: painted art on concrete with chips, cracks and scuffs, baked lamp light, and an optional wet or icy mirror.
import * as THREE from 'three';
import { addPrepass } from '../render/prepass';
import { HERO } from './mat';
import { COURT } from '../core/types';
import type { Quality } from '../core/api';
import { QUALITY } from '../render/shared';
import type { Builder, V3 } from './build';
import { TILE, canvas, texOf, type Ctx } from './tex';

export const FLOOR = { x0: -15.5, x1: 15.5, z0: -10.1, z1: 10.3 };
/** Distance behind the court centre of the shop fronts and signs, for the reflections. */
const BACKDROP = 15;
export const FENCE = { x: COURT.length / 2 + COURT.fencePad, z: COURT.width / 2 + COURT.fencePad };

/** Draws in metres: +x right, +y = +Z toward the camera, origin at centre court. */
export function paintCanvas(q: Quality, art: (g: Ctx) => void): THREE.CanvasTexture {
  const w = q === 'high' ? 4096 : q === 'medium' ? 3072 : 2048, k = w / (FLOOR.x1 - FLOOR.x0), h = Math.round((FLOOR.z1 - FLOOR.z0) * k), [c, g] = canvas(w, h);
  g.setTransform(k, 0, 0, k, -FLOOR.x0 * k, -FLOOR.z0 * k); art(g);
  return texOf(c, { aniso: 16 });
}

const L2 = COURT.length / 2, W2 = COURT.width / 2, LW = 0.052;
export const KEY = { x0: L2 - 5.8, half: 2.45 };
/** The area inside the arc for side s, as a path. */
export function arcPath(g: Ctx, s: number, r: number = COURT.threeR) {
  const zz = Math.min(W2, r), a = Math.asin(Math.min(1, W2 / r)); g.beginPath();
  if (r > W2) { g.moveTo(s * L2, -zz); g.lineTo(s * (COURT.hoopX - Math.cos(a) * r), -zz); if (s > 0) g.arc(COURT.hoopX, 0, r, Math.PI + a, Math.PI - a, true); else g.arc(-COURT.hoopX, 0, r, -a, a, false); g.lineTo(s * L2, zz); g.closePath(); }
  else { g.moveTo(s * L2, -r); g.lineTo(s * COURT.hoopX, -r); g.arc(s * COURT.hoopX, 0, r, -Math.PI / 2, Math.PI / 2, s > 0); g.lineTo(s * L2, r); g.closePath(); }
}
/** Regulation lines that match COURT exactly. */
export function courtLines(g: Ctx, o: { main: string; key?: string; arc?: string; ghost?: string }) {
  g.lineCap = 'butt'; g.lineJoin = 'miter'; g.lineWidth = LW; g.strokeStyle = o.main;
  g.strokeRect(-L2 + LW / 2, -W2 + LW / 2, COURT.length - LW, COURT.width - LW);
  g.beginPath(); g.moveTo(0, -W2); g.lineTo(0, W2); g.stroke(); g.beginPath(); g.arc(0, 0, 1.8, 0, 7); g.stroke();
  for (const s of [-1, 1]) {
    const hx = s * COURT.hoopX, r = COURT.threeR, a = Math.asin(W2 / r);
    g.strokeStyle = o.arc ?? o.main; g.lineWidth = LW * 1.25; g.beginPath(); if (s > 0) g.arc(hx, 0, r, Math.PI + a, Math.PI - a, true); else g.arc(hx, 0, r, -a, a); g.stroke();
    g.strokeStyle = o.key ?? o.main; g.lineWidth = LW; const kx = s * KEY.x0; g.strokeRect(Math.min(kx, s * L2), -KEY.half, L2 - KEY.x0, KEY.half * 2);
    g.beginPath(); g.arc(kx, 0, 1.8, -Math.PI / 2, Math.PI / 2, s > 0); g.stroke(); g.save(); g.setLineDash([0.32, 0.28]); g.beginPath(); g.arc(kx, 0, 1.8, -Math.PI / 2, Math.PI / 2, s < 0); g.stroke(); g.restore();
    g.beginPath(); g.arc(hx, 0, 1.25, -Math.PI / 2, Math.PI / 2, s > 0); g.stroke();
    g.fillStyle = o.key ?? o.main; for (const z of [-1, 1]) for (const d of [2.3, 3.35, 4.1, 4.85]) g.fillRect(s * (L2 - d) - (d < 2.5 ? 0.13 : LW / 2), z > 0 ? KEY.half : -KEY.half - 0.16, d < 2.5 ? 0.26 : LW, 0.16);
    g.strokeStyle = o.main; for (const z of [-1, 1]) { g.beginPath(); g.moveTo(s * (L2 - 8.6), z * W2); g.lineTo(s * (L2 - 8.6), z * (W2 - 0.6)); g.stroke(); }
  }
}

export interface FloorOpts {
  paint: THREE.Texture; concrete: THREE.ColorRepresentation; wear: number; rough: [number, number]; lampGain?: number; keep?: number;   // rough = [paint, concrete]
  mirror?: { strength: number; puddles: number; tint: V3; characters: boolean }; snow?: number;
}
export interface Floor { mesh: THREE.Mesh; update(time: number, hype: number): void; hideInMirror: THREE.Object3D[]; dispose(): void }

export function createFloor(b: Builder, o: FloorOpts, quality: Quality): Floor {
  const w = FLOOR.x1 - FLOOR.x0, h = FLOOR.z1 - FLOOR.z0, g = new THREE.PlaneGeometry(w, h); g.rotateX(-Math.PI / 2); g.translate((FLOOR.x0 + FLOOR.x1) / 2, 0, (FLOOR.z0 + FLOOR.z1) / 2);
  // baked lamps (rgb) and occlusion (a), half a metre per texel
  const lw = 64, lh = 42, ld = new Float32Array(lw * lh * 4), out: V3 = [0, 0, 0]; const sky = b.env.sky, gnd = b.env.ground; b.env.sky = [0, 0, 0]; b.env.ground = [0, 0, 0]; b.prepare();
  for (let y = 0, i = 0; y < lh; y++) for (let x = 0; x < lw; x++, i += 4) { const p: V3 = [FLOOR.x0 + ((x + 0.5) / lw) * w, 0, FLOOR.z0 + ((y + 0.5) / lh) * h]; b.irradiance(p, [0, 1, 0], 0, out, false); ld[i] = out[0]; ld[i + 1] = out[1]; ld[i + 2] = out[2]; ld[i + 3] = b.openness(p); }
  b.env.sky = sky; b.env.ground = gnd;
  const lm = new THREE.DataTexture(ld, lw, lh, THREE.RGBAFormat, THREE.FloatType); lm.magFilter = lm.minFilter = THREE.LinearFilter; lm.type = THREE.HalfFloatType; { const hf = new Uint16Array(ld.length); for (let i = 0; i < ld.length; i++) hf[i] = THREE.DataUtils.toHalfFloat(ld[i]); lm.image.data = hf as any; } lm.needsUpdate = true;

  const wantMirror = !!o.mirror && quality !== 'low'; const rt = wantMirror ? new THREE.WebGLRenderTarget(quality === 'high' ? 960 : 512, quality === 'high' ? 540 : 288, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 }) : null;
  const U = { paintMap: { value: o.paint }, detail: { value: TILE.detail() }, detailN: { value: TILE.detailN() }, lampMap: { value: lm }, conc: { value: new THREE.Color(o.concrete) }, fp: { value: new THREE.Vector4(o.wear, o.rough[0], o.rough[1], o.lampGain ?? 1) },
    mirror: { value: rt?.texture ?? null }, mirrorMat: { value: new THREE.Matrix4() }, mir: { value: new THREE.Vector4(o.mirror?.strength ?? 0, o.mirror?.puddles ?? 0, 0, 0) }, mirTint: { value: new THREE.Vector3(...(o.mirror?.tint ?? [1, 1, 1])) }, hero: { value: HERO.k }, keep: { value: o.keep ?? 0 }, snow: { value: o.snow ?? 0 }, ftime: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); mat.defines = { ...mat.defines, SET: '' }; if (rt) mat.defines = { ...mat.defines, MIRROR: '' }; if (o.snow) mat.defines = { ...mat.defines, SNOWY: '' }; if (o.mirror) mat.defines = { ...mat.defines, WET: '' };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec4 vMir; uniform mat4 mirrorMat;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vMir = mirrorMat * vec4( vW, 1.0 );');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW; varying vec4 vMir; uniform sampler2D paintMap, detail, detailN, lampMap, mirror; uniform vec3 conc, mirTint; uniform vec4 fp, mir; uniform float snow, ftime, keep, hero;
vec4 gD, gLamp; vec3 gN; float gRough, gWet, gSnow;`)
      .replace('#include <map_fragment>', `
  vec2 w2 = vW.xz; vec2 fuv = vec2( ( w2.x - (${FLOOR.x0.toFixed(2)}) ) / ${w.toFixed(3)}, ( w2.y - (${FLOOR.z0.toFixed(2)}) ) / ${h.toFixed(3)} );
  vec4 paint = texture2D( paintMap, vec2( fuv.x, 1.0 - fuv.y ) ); gLamp = texture2D( lampMap, fuv );
  gD = texture2D( detail, w2 * 0.37 ); vec4 big = texture2D( detail, w2.yx * vec2( 0.061, 0.053 ) + 0.31 ); vec4 fine = texture2D( detail, w2 * 1.31 + 0.2 );
  float grain = gD.r * 0.55 + fine.r * 0.45;
  float traffic = smoothstep( 5.5, 1.0, length( ( abs( w2 ) - vec2( 9.4, 0.0 ) ) * vec2( 0.8, 1.0 ) ) ) * 0.5 + smoothstep( 4.0, 0.0, length( w2 ) ) * 0.12;
  float wear = gD.g * 0.4 + fine.g * 0.3 + big.g * 0.46 + traffic * 0.09 - 0.16 * smoothstep( keep + 0.5, keep - 0.2, length( w2 ) ); float thr = 1.02 - fp.x * 0.5;
  float cover = ( 1.0 - 0.93 * smoothstep( thr - 0.035, thr + 0.03, wear ) );
  vec3 cc = conc * ( 0.74 + 0.5 * grain ) * ( 0.8 + 0.42 * big.r );
  vec3 pc = paint.rgb * ( 0.86 + 0.28 * grain ) * ( 0.88 + 0.24 * big.g );
  vec3 fc = mix( cc, pc, cover ); float crack = max( gD.b * 0.8, big.b ) ; fc *= 1.0 - 0.55 * crack * ( 0.4 + 0.6 * big.a );
  gRough = mix( fp.z, fp.y, cover ) + ( grain - 0.5 ) * 0.22 + ( big.g - 0.5 ) * 0.16; gWet = 0.0; gSnow = 0.0;
#ifdef WET
  float pud = big.a * 0.55 + gD.a * 0.25 + big.g * 0.3; gWet = smoothstep( 0.62 - mir.y * 0.3, 0.78 - mir.y * 0.3, pud ); fc *= mix( 0.78, 0.5, gWet ); gRough = mix( gRough * 0.72, 0.05, gWet );
#endif
#ifdef SNOWY
  vec2 ed = vec2( abs( w2.x ) - 12.05, abs( w2.y ) - 6.55 ); float edge = max( ed.x, ed.y ); float sn = big.a * 0.6 + gD.g * 0.5 + fine.a * 0.22;
  gSnow = smoothstep( 0.86, 1.12, sn + ( smoothstep( 1.15, 2.35, edge ) * 0.95 + smoothstep( -0.4, 0.6, edge ) * 0.08 ) * snow - 0.06 ); gSnow = max( gSnow, smoothstep( 0.93, 1.05, sn ) * 0.35 * snow );
  fc = mix( fc, vec3( 0.78, 0.84, 0.94 ) * ( 0.86 + 0.2 * grain ), gSnow ); gRough = mix( gRough, 0.82, gSnow ); gWet *= 1.0 - gSnow;
#endif
  diffuseColor.rgb = fc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( gRough, 0.045, 1.0 );')
      .replace('#include <normal_fragment_maps>', `vec2 dn = ( texture2D( detailN, w2 * 0.53 ).xy - 0.5 ) * 1.1 + ( texture2D( detailN, w2 * 2.3 ).xy - 0.5 ) * 0.8; dn *= mix( 0.5, 0.06, gWet );
  gN = normalize( vec3( dn.x, 1.0, dn.y ) ); normal = normalize( ( viewMatrix * vec4( gN, 0.0 ) ).xyz );`)
      .replace('#include <aomap_fragment>', `reflectedLight.directSpecular = min( reflectedLight.directSpecular * 0.16, vec3( 0.16 ) );   // rim lights are for people, not for glare on the floor
  reflectedLight.directDiffuse *= hero; reflectedLight.indirectDiffuse *= hero * gLamp.a; reflectedLight.indirectSpecular *= gLamp.a; reflectedLight.indirectDiffuse += gLamp.rgb * fp.w * diffuseColor.rgb;
#ifdef MIRROR
  { vec3 V = normalize( cameraPosition - vW ); float fr = 0.045 + 0.955 * pow( 1.0 - saturate( V.y ), 4.2 ); vec2 mu = vMir.xy / vMir.w; float dist = length( cameraPosition - vW );
    vec2 off = gN.xz * vec2( 0.05, 0.11 ) * ( 0.35 + 0.65 * gWet ); float lod = mix( 3.4, 0.35, gWet );
    vec3 r = textureLod( mirror, mu + off, lod ).rgb; if ( gWet < 0.95 ) { r = r * 0.4 + 0.3 * textureLod( mirror, mu + off * 1.6 + vec2( 0.0, 0.016 ), lod ).rgb + 0.3 * textureLod( mirror, mu + off * 0.6 - vec2( 0.0, 0.016 ), lod ).rgb; }
    r = min( r, vec3( 2.2 ) ); r -= max( min( r.r, min( r.g, r.b ) ) - 0.45, 0.0 );   /* white lamps would read as holes in the floor */ reflectedLight.indirectSpecular += r * mirTint * mir.x * ( fr + 0.08 ) * mix( 0.45, 1.6, gWet ) * ( 1.0 - gSnow * 0.85 ); }
#endif`);
  };
  mat.customProgramCacheKey = () => 'court-floor' + (rt ? 'M' : '') + (o.snow ? 'S' : '') + (o.mirror ? 'W' : '');
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.name = 'floor'; const hide: THREE.Object3D[] = [];

  let drop = () => {};
  if (rt) {
    const cam = new THREE.PerspectiveCamera(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), tgt = new THREE.Vector3(), rot = new THREE.Matrix4(), seen = new THREE.Matrix4(), aim = new THREE.Matrix4(), at = new THREE.Matrix4(), off: THREE.Object3D[] = [], lit = new WeakMap<THREE.Object3D, boolean>();
    const hideOne = (o: THREE.Object3D) => { if (o.visible) { o.visible = false; off.push(o); } };
    const hasLight = (o: THREE.Object3D) => { let v = lit.get(o); if (v === undefined) { v = false; o.traverse(c => { if ((c as THREE.Light).isLight) v = true; }); lit.set(o, v); } return v; };
    // Lights always stay: a different light count would rebuild every lit material.
    const hideAll = (o: THREE.Object3D) => { if ((o as THREE.Light).isLight) return; if (!hasLight(o)) hideOne(o); else for (const c of o.children) hideAll(c); };
    drop = addPrepass({ mesh, every: () => (QUALITY.value === 'high' ? 1 : 2), reuse(camera) {
      // What the floor reflects is nearly all backdrop. Follow the new view ray to that plane, then look the point up in the old picture: no lag in a slow pan. The skyline is further away and would shake in a fast one, so then the mirror is drawn every frame.
      const e = camera.matrixWorld.elements, w = at.elements, x = e[12], y = -e[13], z = e[14], D = BACKDROP, a = z + D;
      if (Math.hypot(x - w[12], y + w[13], z - w[14]) > 0.06 || e[8] * w[8] + e[9] * w[9] + e[10] * w[10] < 0.9999 || e[10] < 0.5 || a < 4) return false;
      U.mirrorMat.value.copy(seen).multiply(aim.set(a, 0, -x, -x * D, 0, a, -y, -y * D, 0, 0, a - z, -z * D, 0, 0, -1, a - D)); return true;
    }, draw(r, scene, camera) {
      const e = camera.matrixWorld.elements; if (e[13] <= 0.02) return;
      cam.position.set(e[12], -e[13], e[14]); rot.extractRotation(camera.matrixWorld); tgt.set(0, 0, -1).applyMatrix4(rot); tgt.set(e[12] + tgt.x, -(e[13] + tgt.y), e[14] + tgt.z); cam.up.set(0, 1, 0).applyMatrix4(rot); cam.up.y *= -1; cam.lookAt(tgt); cam.updateMatrixWorld();
      cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); U.mirrorMat.value.copy(seen.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse)); at.copy(camera.matrixWorld);
      hideOne(mesh); hide.forEach(hideOne); if (!o.mirror!.characters || QUALITY.value !== 'high') for (const c of scene.children) if (c !== mesh.parent) hideAll(c);
      // Shadows are left alone: three.js picks casters by the camera's layers, and this camera does not see the bystanders.
      const rtWas = r.getRenderTarget(), su = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.setRenderTarget(rtWas); r.shadowMap.autoUpdate = su;
      for (const c of off) c.visible = true; off.length = 0;
    } });
  }
  return { mesh, hideInMirror: hide, update(t) { U.ftime.value = t; }, dispose() { drop(); g.dispose(); mat.dispose(); o.paint.dispose(); lm.dispose(); rt?.dispose(); } };
}
