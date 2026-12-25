// Off screen views (the floor mirrors) that run before the main picture, never inside it. A render nested in onBeforeRender gets
// its own light state, and three.js then rebuilds the program lookup of every lit material twice per frame.
import * as THREE from 'three';

/** Layer 0: everything. Layer 1: bystanders, seen by the game camera only. Layer 2: shapes that exist only for the shadow pass. */
export const LAYER = { side: 1, shadowOnly: 2 };
/** Depth material for unskinned casters. three.js shares one between all casters and rebuilds it at each switch between skinned and plain ones. */
export const plainDepth = new THREE.MeshDepthMaterial();

export interface Prepass { mesh: THREE.Mesh; draw(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void; every(): number; /** Fit the last picture to the camera on a skipped frame; false if it is too old for that. */ reuse(camera: THREE.PerspectiveCamera): boolean; drawn?: boolean }
const list = new Set<Prepass>(), frustum = new THREE.Frustum(), vp = new THREE.Matrix4();
let frame = 0;
export const addPrepass = (p: Prepass) => { list.add(p); return () => { list.delete(p); }; };

const shown = (o: THREE.Object3D, scene: THREE.Scene) => { let p: THREE.Object3D | null = o; while (p && p !== scene) { if (!p.visible) return false; p = p.parent; } return p === scene; };
/** World matrices must be up to date. `force` draws even what is off screen or skipping a frame. */
export function runPrepasses(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, force = false) {
  frame++; if (!list.size) return; frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const p of list) { if (!shown(p.mesh, scene) || (!force && !frustum.intersectsObject(p.mesh))) { p.drawn = false; continue; } if (!force && p.drawn && frame % p.every() && p.reuse(camera)) continue; p.draw(r, scene, camera); p.drawn = true; }
}
