// Assembles a playable character: shared cached body, its own head, skeleton, springs and team colour.
import * as THREE from 'three';
import type { CharacterModel, FaceControls, Quality } from '../core/api';
import { ROSTER, type CharId, type OutfitId } from '../data/roster';
import { createRig, poseForBinding, toTPose } from './rig';
import { buildBody } from './body';
import { outfitMaterial, warmFabric } from './body/fabric';
import { makeSkeleton } from './body/skeleton';
import { buildHead } from './head';
import { Springs } from './springs';

export interface CharacterModelX extends CharacterModel { stats: { tris: number; bodyTris: number; geoMs: number; paintMs: number; bodyMs: number; headMs: number } }

function assemble(id: CharId, outfit: OutfitId, quality: Quality, teamColor?: string): CharacterModelX {
  const def = ROSTER[id], rig = createRig(def.body), H = def.body.height, B = buildBody(id, outfit, quality);
  const object = new THREE.Group(); object.name = 'char-' + id; object.add(rig.bones.root); toTPose(rig);
  rig.bones.root.visible = false;   // nothing below is drawn, so no render pass has to walk 45 bones; matrices are updated all the same. Whoever hangs something in a hand turns it on
  const t0 = performance.now(); const head = buildHead(id, outfit, rig, quality); const headMs = performance.now() - t0;
  const sk = makeSkeleton(rig, B.hem, B.belly);
  // the head's own bones are bound in the same modelling pose
  poseForBinding(rig); sk.drive(); rig.bones.root.updateMatrixWorld(true); 
  // one skeleton for body and head (rig bones, the body's helpers, the head's own swinging bones): one upload per frame instead of two
  const xb = head.extraBones ?? [], own = rig.list.length, shift = sk.skeleton.bones.length - own, all = new THREE.Skeleton([...sk.skeleton.bones, ...xb], [...sk.skeleton.boneInverses, ...xb.map(b => b.matrixWorld.clone().invert())]), done = new Set<unknown>();
  for (const m of head.meshes) { const a = m.geometry.getAttribute('skinIndex').array as Uint16Array; if (done.has(a)) continue; done.add(a); for (let i = 0; i < a.length; i++) if (a[i] >= own) a[i] += shift; }
  toTPose(rig); sk.drive(); rig.bones.root.updateMatrixWorld(true);
  const team = new THREE.Color(teamColor ?? def.color), clothMat = outfitMaterial(B.map, team), sphere = new THREE.Sphere(new THREE.Vector3(0, H * 0.55, 0), H * 1.35), I = new THREE.Matrix4();
  const add = (g: THREE.BufferGeometry, m: THREE.Material, name: string, s: THREE.Skeleton, cast = true) => { const o = new THREE.SkinnedMesh(g, m); o.name = name; o.bind(s, I); o.castShadow = cast; o.receiveShadow = true; o.boundingSphere = sphere; object.add(o); return o; };
  add(B.skin, B.skinMat, 'bodySkin', all); add(B.cloth, clothMat, 'outfit', all); let tris = B.stats.tris;
  for (const m of head.meshes) { add(m.geometry, m.material, m.name, all, m.castShadow ?? true); tris += (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3; }
  const springs = new Springs(object, rig, sk, B.hem, B.feel, B.jiggle, head.springs ?? []); const face: FaceControls = { blink: 0, smile: 0, mouth: 0, brow: 0, eyeX: 0, eyeY: 0 };
  return { id, outfit, rig, object, face, stats: { tris, bodyTris: B.stats.tris, geoMs: B.stats.geo, paintMs: B.stats.paint, bodyMs: B.stats.ms, headMs: Math.round(headMs) },
    update(dt) { sk.drive(); springs.update(dt); head.applyFace(face); },
    setTeam(c) { team.set(c); },
    dispose() { object.removeFromParent(); clothMat.dispose(); sk.skeleton.dispose(); all.dispose(); for (const m of head.meshes) m.geometry.dispose(); } };
}
export async function loadCharacter(id: CharId, outfit: OutfitId, opts: { teamColor?: string; quality?: Quality } = {}): Promise<CharacterModelX> { return assemble(id, outfit, opts.quality ?? 'high', opts.teamColor); }

/** Builds bodies ahead of time, yielding between characters so a loading bar can move. */
export async function preloadCharacters(ids: (CharId | { id: CharId; outfit: OutfitId })[], onProgress?: (p: number) => void, quality: Quality = 'high'): Promise<void> {
  warmFabric(); for (let i = 0; i < ids.length; i++) { const q = ids[i], id = typeof q === 'string' ? q : q.id, o = typeof q === 'string' ? 'signature' : q.outfit; buildBody(id, o, quality); onProgress?.((i + 1) / ids.length); await new Promise(r => setTimeout(r, 0)); }
}
