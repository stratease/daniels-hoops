import * as THREE from 'three';
import type { CharId, OutfitId } from '../../data/roster';
import type { FaceControls, Quality } from '../../core/api';
import type { Rig } from '../rig';
import { makeMaterial, neckRadius, NECK_OVERLAP } from '../materials';
import { canvas, clamp, smooth, texture, type V3 } from './kit';
import { Head, type Expr } from './sculpt';
import { EYES, FACES, SKINS } from './people';
import { buildHeadMesh } from './mesh';
import { paintSkin } from './paint';
import { buildWet } from './wet';
import { Morpher } from './morph';
import { HairKit, hairTexture, lineAt, type HairTex } from './hair';
import { styleFor, type Swing } from './styles';
import { metalTextures, wearFor } from './wear';

export interface HeadBuild {
  meshes: { geometry: THREE.BufferGeometry; material: THREE.Material; name: string; castShadow?: boolean }[];
  applyFace(f: FaceControls): void;
  springs?: { bone: THREE.Bone; stiffness: number; damping: number; gravity: number; limit: number }[];
  extraBones?: THREE.Bone[];
}
/** Family hair material, but cards keep their volume normals on both faces, and edges are resolved by MSAA. */
function hairMaterial(tex: HairTex, quality: Quality, roughness?: number) {
  const tx = hairTexture(tex, quality === 'high' ? 1024 : 512), m = makeMaterial('hair', { map: tx.map, vertexColors: true, side: THREE.DoubleSide, roughness: roughness ?? 0.92, alphaTest: 0.36 }); m.alphaToCoverage = true;
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendEquationAlpha = THREE.MaxEquation;   // edge alpha drives coverage only: it must never lower the canvas alpha, or the page shines through
  if (quality !== 'low') { m.bumpMap = tx.bump; m.bumpScale = tex === 'curl' ? 1.6 : 1; }
  const base = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { base.call(m, s, r); s.uniforms.uRim = { value: tex === 'curl' ? 0.04 : 0.2 }; s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;', 'sampledDiffuseColor.rgb /= pow( max( sampledDiffuseColor.a, 0.05 ), 2.2 ); diffuseColor *= sampledDiffuseColor;')).replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/\? getShadow\(/g, '? 0.45 + 0.55 * getShadow(')); };   // softened: layered cards would self-shadow into noise
  m.customProgramCacheKey = () => 'family-hair-cards'; return m;
}
let white: THREE.Texture | null = null, metal: THREE.Material | null = null;
const whiteMap = () => { if (!white) { const [c, g] = canvas(4, 4); g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); white = texture(c); } return white; };
function metalMaterial() { if (metal) return metal; const t = metalTextures(), m = makeMaterial('metal', { map: t.map, roughnessMap: t.orm, vertexColors: true, roughness: 1, metalness: 1, transparent: true }); m.metalnessMap = t.orm; return (metal = m); }
export function buildHead(id: CharId, outfit: OutfitId, rig: Rig, quality: Quality): HeadBuild {
  const low = quality === 'low', b = rig.body, S = b.headH, chin = b.height - b.headH, zo = rig.joints.head[2] + 0.008 * b.height, nj = rig.joints.neck;
  const tm = [performance.now()], lap = () => tm.push(performance.now());
  const T = (x: number, y: number, z: number): V3 => [x * S, y * S + chin, z * S + zo];
  const face = FACES[id], H = new Head(face, { y: (nj[1] - NECK_OVERLAP.headDown * b.height - chin) / S, z: (nj[2] - zo) / S, r: neckRadius(b) / S });
  const BI = { head: 5, neck: 4, chest: 3 };

  // ---- skin ----
  const q = low ? 0.55 : 1, style = styleFor(id, outfit, H), wear = wearFor(id, outfit, H, q), cover = wear.cover ?? style.cover;
  const hidden = cover ? (phi: number, v: number) => H.base(phi, v)[1] > lineAt(cover, phi) + 0.05 : undefined;
  const m = buildHeadMesh(H, { spacing: low ? 1.75 : 1, scalp: 0.06, lash: face.lash, hidden }); lap();
  const toChar = (p: Float32Array) => { for (let i = 0; i < p.length; i += 3) { p[i] *= S; p[i + 1] = p[i + 1] * S + chin; p[i + 2] = p[i + 2] * S + zo; } return p; };
  const p0 = m.positions(face.rest), n0 = m.normals(p0); toChar(p0);
  const skin = new THREE.BufferGeometry(), N = m.count, attr = (g: THREE.BufferGeometry, k: string, a: Float32Array | Uint16Array, n: number) => g.setAttribute(k, new THREE.BufferAttribute(a, n));
  attr(skin, 'position', p0.slice(), 3); attr(skin, 'normal', n0.slice(), 3); attr(skin, 'uv', new Float32Array(m.uv), 2); skin.setIndex(m.idx);
  const col = new Float32Array(N * 3), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const a = m.ao[i]; col[i * 3] = a; col[i * 3 + 1] = a < 1 ? a ** 1.12 : a; col[i * 3 + 2] = a < 1 ? a ** 1.2 : a;
    const v = m.neckV[i], h = smooth(0.12, 0.25, v), c = 0.8 * (1 - smooth(0, 0.12, v)); si[i * 4] = BI.head; si[i * 4 + 1] = BI.neck; si[i * 4 + 2] = BI.chest; sw[i * 4] = h; sw[i * 4 + 1] = (1 - h) * (1 - c); sw[i * 4 + 2] = (1 - h) * c; }
  attr(skin, 'color', col, 3); attr(skin, 'skinIndex', si, 4); attr(skin, 'skinWeight', sw, 4);
  const P = paintSkin(H, { ...SKINS[id], extra: style.paint }, quality === 'high' ? 1024 : 512); lap();
  const skinMat = makeMaterial('skin', { map: texture(P.c, { aniso: 8 }), vertexColors: true });

  // ---- eyes and mouth ----
  const wet = buildWet(H, EYES[id], low, quality === 'high' ? 256 : 128), wg = wet.buf.toGeometry(T);
  const wetP = (e: Expr) => toChar(wet.evalJaw(e)), w0 = wetP(face.rest), wn = new Float32Array(wet.buf.n); (wg.getAttribute('position').array as Float32Array).set(w0);

  // ---- expression ----
  const mk = (o: Partial<Expr>): Expr => ({ ...face.rest, ...o }), sm = new Morpher(skin, p0, n0), wm = new Morpher(wg, w0, wn), eps = S * 2e-4;
  const reg = (e: Expr, jaw: boolean) => { const p = m.positions(e), n = m.normals(p); const k = sm.add(toChar(p), n, eps); wm.add(jaw ? wetP(e) : w0, wn, eps); return k; };
  const kHalf = reg(mk({ blink: Math.max(0.55, face.rest.blink) }), false), kShut = reg(mk({ blink: 1 }), false), kGrin = reg(mk({ smile: Math.max(0.5, face.rest.smile) }), true), kSmile = reg(mk({ smile: 1 }), true), kFrown = reg(mk({ smile: -0.85, open: 0 }), true), kOpen = reg(mk({ open: 1 }), true), kUp = reg(mk({ brow: 1 }), false), kDown = reg(mk({ brow: -1 }), false);
  sm.seal(); wm.seal(); lap();
  const eyePos = wg.getAttribute('position') as THREE.BufferAttribute, eyeNor = wg.getAttribute('normal') as THREE.BufferAttribute, eyeN0 = wn.slice(); let ex = 9, ey = 9;
  const gaze = (gx: number, gy: number) => {
    if (Math.abs(gx - ex) < 0.004 && Math.abs(gy - ey) < 0.004) return false; ex = gx; ey = gy;
    const p = eyePos.array as Float32Array, n = eyeNor.array as Float32Array, pitch = -gy * 0.3, cp = Math.cos(pitch), sp = Math.sin(pitch);
    for (let k = 0; k < 2; k++) { const E = wet.eyes[k], side = k === 0 ? 1 : -1, yaw = gx * 0.42 + side * wet.rest.yaw, cy = Math.cos(yaw), sy = Math.sin(yaw), c = T(...E.c);
      for (let v = E.start; v < E.start + E.count; v++) { const j = v * 3; for (let q = 0; q < 2; q++) { const src = q ? eyeN0 : w0, dst = q ? n : p, ox = q ? 0 : c[0], oy = q ? 0 : c[1], oz = q ? 0 : c[2], x = src[j] - ox, y = src[j + 1] - oy, z = src[j + 2] - oz, y1 = y * cp - z * sp, z1 = y * sp + z * cp; dst[j] = ox + x * cy + z1 * sy; dst[j + 1] = oy + y1; dst[j + 2] = oz - x * sy + z1 * cy; } } }
    const cnt = (wet.eyes[1].start + wet.eyes[1].count) * 3; eyePos.addUpdateRange(0, cnt); eyeNor.addUpdateRange(0, cnt); eyePos.needsUpdate = eyeNor.needsUpdate = true; return true;
  };
  const applyFace = (f: FaceControls) => {
    const bl = clamp(f.blink), h = 0.55; sm.set(kHalf, bl < h ? bl / h : 1 - (bl - h) / (1 - h)); sm.set(kShut, bl < h ? 0 : (bl - h) / (1 - h));
    let s = clamp(f.smile, -1, 1); if (face.lipSnap && s > 0.5) { const u = clamp((s - 0.62) / 0.16); s = 0.5 + 0.5 * (0.12 * (s - 0.5) * 2 + 0.88 * u * u * (3 - 2 * u)); }   // lips part quickly: a half open smile looks tense
    const o = clamp(f.mouth), w = clamp(f.brow, -1, 1); for (const M of [sm, wm]) { M.set(kGrin, s <= 0 ? 0 : s < 0.5 ? s * 2 : 2 - s * 2); M.set(kSmile, Math.max(0, s * 2 - 1)); M.set(kFrown, Math.max(0, -s)); M.set(kOpen, o); }
    sm.set(kUp, Math.max(0, w)); sm.set(kDown, Math.max(0, -w)); sm.apply(); wm.apply(); gaze(clamp(f.eyeX, -1, 1), clamp(f.eyeY, -1, 1));
  };
  applyFace({ blink: 0, smile: 0, mouth: 0, brow: 0, eyeX: 0, eyeY: 0 }); lap();
  // ---- hair, headwear, jewellery ----
  const meshes: HeadBuild['meshes'] = [{ geometry: skin, material: skinMat, name: 'headSkin', castShadow: false }, { geometry: wg, material: wet.material, name: 'headWet', castShadow: true }];
  if (style.build) { const kit = new HairKit(H, 40 + id.length * 7, q); style.build(kit); const mat = hairMaterial(style.tex, quality, style.roughness); meshes.push({ geometry: kit.b.toGeometry(T), material: mat, name: 'hair', castShadow: true }); }
  // every accessory uses one of two feature sets (cloth with a map, jewellery with palette maps and vertex alpha), so programs are shared
  if (wear.cloth) meshes.push({ geometry: wear.cloth.buf.toGeometry(T), material: makeMaterial('cloth', { map: wear.cloth.map ? texture(wear.cloth.map, { repeat: wear.cloth.repeat }) : whiteMap(), vertexColors: true, side: THREE.DoubleSide, roughness: wear.cloth.roughness }), name: 'headwear', castShadow: true });
  if (wear.metal) meshes.push({ geometry: wear.metal.toGeometry(T, true), material: metalMaterial(), name: 'headMetal', castShadow: false });
  // swinging bones: hair chains, twists, earrings
  const swings: Swing[] = [...(style.swings ?? []), ...(wear.swings ?? [])], extraBones: THREE.Bone[] = [], springs: HeadBuild['springs'] = [], at: V3[] = [];
  for (const w of swings) { const bone = new THREE.Bone(); bone.name = w.name; const p = T(...w.at), par = w.parent === 'head' ? rig.bones.head : extraBones[w.parent], pp = w.parent === 'head' ? rig.joints.head : at[w.parent]; bone.position.set(p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]); bone.userData.tip = new THREE.Vector3(...w.tip).multiplyScalar(S); par.add(bone); extraBones.push(bone); at.push(p); springs.push({ bone, stiffness: w.stiffness, damping: w.damping, gravity: w.gravity, limit: w.limit }); }
  lap();
  if ((globalThis as any).HEAD_TIMES) console.log(id, 'mesh/paint/morph/face/hair', tm.slice(1).map((t, i) => Math.round(t - tm[i])).join(' '), 'verts', N);
  return { meshes, applyFace, springs, extraBones };
}
