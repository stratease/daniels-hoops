// Head shots for the menus, rendered once from the real 3D models in a small throwaway WebGL context.
import * as THREE from 'three';
import type { CharId, OutfitId } from '../data/roster';
import { ROSTER } from '../data/roster';
import { loadCharacter } from '../characters';
import { createAnimator } from '../anim';

const SIZE = 320;
export class Portraits {
  private cache = new Map<string, Promise<string>>(); private chain: Promise<unknown> = Promise.resolve();
  private r: THREE.WebGLRenderer | null = null; private idle = 0;
  get(id: CharId, outfit: OutfitId = 'signature'): Promise<string> {
    const k = id + outfit; let p = this.cache.get(k);
    if (!p) { p = this.chain.then(() => new Promise<void>(r => setTimeout(r, 0))).then(() => this.shoot(id, outfit)); this.chain = p.catch(() => 0); this.cache.set(k, p); }
    return p;
  }
  private async shoot(id: CharId, outfit: OutfitId): Promise<string> {
    if (!this.r) { this.r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); this.r.debug.checkShaderErrors = false; this.r.setSize(SIZE, SIZE, false); this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 1.05; }
    const model = await loadCharacter(id, outfit), def = ROSTER[id], an = createAnimator(model, def);
    // hair keeps the canvas alpha untouched in the game; here the background is empty, so it has to write its own
    model.object.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m) && m.blending === THREE.CustomBlending) { m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneFactor; } });
    const s = new THREE.Scene(); s.add(model.object);
    s.add(new THREE.HemisphereLight(0xcfe0ff, 0x6b5140, 1.5));
    const key = new THREE.DirectionalLight(0xffe6cc, 3.1); key.position.set(-1.6, 2.6, 3); s.add(key);
    const rim = new THREE.DirectionalLight(0x9cc8ff, 2.2); rim.position.set(2.5, 2, -2.5); s.add(rim);
    an.play('showcase'); model.object.position.set(0, 0, 0); model.object.rotation.set(0, 0, 0);
    // settle into the pose, then wait for a moment when no hand covers the face
    const bones = model.rig.bones, a = new THREE.Vector3(), b = new THREE.Vector3(), clear = () => { model.object.updateMatrixWorld(true); bones.head.getWorldPosition(a); a.y += def.body.headH * 0.4; return Math.min(bones.handL.getWorldPosition(b).distanceTo(a), bones.handR.getWorldPosition(b).distanceTo(a)) > def.body.headH * 0.95; };
    for (let i = 0; i < 40 || (i < 240 && !clear()); i++) an.updateSolo(1 / 30);
    // turn the whole body until the face looks just past the lens
    model.object.updateMatrixWorld(true); const look = new THREE.Vector3(0, 0, 1).transformDirection(bones.head.matrixWorld); const side = clear() ? 0.24 : bones.handR.getWorldPosition(b).distanceTo(a) < bones.handL.getWorldPosition(b).distanceTo(a) ? -0.42 : 0.42;   // a hand still up: show the other cheek
    model.object.rotation.y = side - Math.atan2(look.x, look.z);
    // frame on the actual head bone, wherever the pose put it
    model.object.updateMatrixWorld(true);
    const h = model.rig.bones.head.getWorldPosition(new THREE.Vector3()), hh = def.body.headH;
    const cam = new THREE.PerspectiveCamera(22, 1, 0.05, 20); const cy = h.y + hh * 0.36;
    cam.position.set(h.x * 0.9, cy + 0.02, h.z + hh * 5.9); cam.lookAt(h.x, cy - hh * 0.1, h.z);
    this.r.render(s, cam);
    const url = this.r.domElement.toDataURL('image/webp', 0.9);
    s.remove(model.object); model.dispose();
    clearTimeout(this.idle); this.idle = window.setTimeout(() => { this.r?.dispose(); this.r?.forceContextLoss(); this.r = null; }, 4000);
    return url;
  }
}
