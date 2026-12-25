// Turns the parts of a court into the CourtView the game drives.
import * as THREE from 'three';
import { LAYER, plainDepth } from '../render/prepass';
import { flatMat } from './mat';
import type { GameEvent, MatchState } from '../core/types';
import type { CourtView } from '../core/api';
import { TEAM } from '../render/shared';
import type { BakedUniforms } from './build';
import type { Boombox, Scoreboard } from './common';
import type { Floor } from './floor';
import { Hoop, type HoopStyle } from './hoop';
import { sidelineSpots } from './common';

/** Everything that never moves casts its shadow through one mesh that only the shadow camera sees. Board and rim flex too little to notice. */
function mergeCasters(group: THREE.Group): THREE.BufferGeometry[] {
  const lists: THREE.Mesh[][] = [[], []], out: THREE.BufferGeometry[] = []; group.updateMatrixWorld(true); const back = group.matrixWorld.clone().invert(), M = new THREE.Matrix4();
  group.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || !m.castShadow || m.userData.moves) return; lists[(m.material as THREE.Material).shadowSide === THREE.DoubleSide ? 1 : 0].push(m); });
  lists.forEach((l, two) => {
    if (!l.length) return; const P: number[] = [], I: number[] = [], v = new THREE.Vector3();
    for (const m of l) { const at = P.length / 3, p = m.geometry.attributes.position, ix = m.geometry.index; M.multiplyMatrices(back, m.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); P.push(v.x, v.y, v.z); } for (let i = 0, n = ix ? ix.count : p.count; i < n; i++) I.push(at + (ix ? ix.getX(i) : i)); m.castShadow = false; if (two) m.removeFromParent(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const mat = flatMat('#000'); if (two) mat.shadowSide = THREE.DoubleSide;
    const c = new THREE.Mesh(g, mat); c.name = 'casters'; c.castShadow = true; c.customDepthMaterial = two ? new THREE.MeshDepthMaterial() : plainDepth; c.layers.set(LAYER.shadowOnly); c.matrixAutoUpdate = false; group.add(c); out.push(g);
    if (two) for (const m of l) out.push(m.geometry);
  });
  return out;
}

/** Fixes everything in place, so the renderer has no matrix work with it. What does move says so with `userData.moves`. */
function settle(group: THREE.Group) { group.updateMatrixWorld(true); group.traverse(o => { if (!o.userData.moves) o.matrixAutoUpdate = false; }); }

export interface Parts { group: THREE.Group; u: BakedUniforms; floor: Floor; hoops: HoopStyle; board: Scoreboard; box: Boombox; wind: number; sky?: Record<string, THREE.IUniform>; tick?(dt: number, time: number, hype: number, s: MatchState | null): void; event?(e: GameEvent, s: MatchState): void }
export function makeView(p: Parts): CourtView {
  const L = new Hoop(-1, p.hoops), R = new Hoop(1, p.hoops); p.group.add(L.group, R.group, p.board.mesh, p.box.group, p.floor.mesh); const casters = mergeCasters(p.group); settle(p.group); let time = 0, hype = 0, bump = 0;
  const near = (x: number) => (x > 0 ? R : L);
  return {
    group: p.group, sideline: sidelineSpots(),
    update(dt, s) {
      time += dt; bump = Math.max(0, bump - dt * 0.45); const want = s ? Math.min(1, Math.max(s.hype[0], s.hype[1]) * 0.8 + bump) : 0.2; hype += (want - hype) * Math.min(1, dt * 3);
      p.u.time.value = time; p.u.hype.value = bump; if (p.sky) p.sky.time.value = time; const ball = s ? s.ball : null; L.update(dt, ball, time, p.wind); R.update(dt, ball, time, p.wind); p.floor.update(time, hype); p.board.update(dt, s); p.box.update(dt, time, hype); p.tick?.(dt, time, hype, s);
    },
    onEvent(e, s) {
      if (e.type === 'bounce' && e.surface === 'rim') near(e.pos.x).hit(Math.min(2.6, 0.5 + e.speed * 0.32)); else if (e.type === 'bounce' && e.surface === 'board') near(e.pos.x).hit(Math.min(0.9, e.speed * 0.1));
      else if (e.type === 'dunk') { const h = near(s.ball.pos.x), t = s.players[e.idx]?.team ?? 0; h.dunk(e.signature); h.light(TEAM[t]); bump = 1; }
      else if (e.type === 'score') { const h = e.team === 0 ? R : L; h.light(TEAM[e.team]); if (e.how !== 'dunk') h.swish(); p.board.bump(); bump = Math.max(bump, e.pts === 3 || e.signature ? 1 : 0.7); }
      else if (e.type === 'block' || e.type === 'ankles' || e.type === 'steal') bump = Math.max(bump, 0.6); p.event?.(e, s);
    },
    dispose() { casters.forEach(g => g.dispose()); L.dispose(); R.dispose(); p.floor.dispose(); p.board.dispose(); p.box.dispose(); p.group.traverse(o => { if ((o as THREE.DirectionalLight).isDirectionalLight) (o as THREE.DirectionalLight).dispose(); const m = o as THREE.Mesh; if (!m.isMesh && !(o as any).isPoints) return; m.geometry.dispose(); const l = Array.isArray(m.material) ? m.material : [m.material]; for (const q of l) { const map = (q as any).uniforms?.map?.value ?? (q as any).map; if (map?.isCanvasTexture && map.userData?.own) map.dispose(); q.dispose(); } }); },
  };
}
export const own = (t: THREE.Texture) => { t.userData.own = true; return t; };
