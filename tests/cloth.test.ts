// Clothes on real clips, without a browser: hems must ride over the legs, hang above the floor and come to rest at any frame rate.
import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CHAR_IDS, ROSTER, type CharId, type OutfitId } from '../src/data/roster';
import { MOVES, type ActionId } from '../src/data/moves';
import type { CharacterModel } from '../src/core/api';
import { createAnimator, type Anim } from '../src/anim';
import { Scene, type SceneOpts } from '../src/anim/mock';
import { createRig, toTPose } from '../src/characters/rig';
import { buildBody, type BodyBuild } from '../src/characters/body';
import { physique } from '../src/characters/body/physique';
import { makeSkeleton, type BodySkeleton } from '../src/characters/body/skeleton';
import { Springs } from '../src/characters/springs';

// the prints are painted on a canvas nobody looks at here
const ink: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : ink), set: () => true, apply: () => ink });
(globalThis as any).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ink }) };
const say = (s: string) => process.stdout.write(s + '\n');

interface Dressed extends CharacterModel { B: BodyBuild; sk: BodySkeleton; springs: Springs; hem: { i: number; w: Float32Array }[] }
/** A character without a head: skeleton, clothes and springs as the game assembles them. */
function dressed(id: CharId, outfit: OutfitId): Dressed {
  const B = buildBody(id, outfit, 'medium'), rig = createRig(ROSTER[id].body), object = new THREE.Group(); object.add(rig.bones.root); toTPose(rig);
  const sk = makeSkeleton(rig, B.hem, B.belly), springs = new Springs(object, rig, sk, B.hem, B.feel, B.jiggle, []);
  const first = sk.skeleton.bones.indexOf(sk.hem[0]), si = B.cloth.getAttribute('skinIndex').array, sw = B.cloth.getAttribute('skinWeight').array as Float32Array, hem: Dressed['hem'] = [];
  for (let i = 0; i < sw.length / 4; i++) { let w = 0; for (let k = 0; k < 4; k++) if (si[i * 4 + k] >= first && si[i * 4 + k] < first + 8) w += sw[i * 4 + k]; if (w > 0.5) hem.push({ i, w: sw.subarray(i * 4, i * 4 + 4) }); }
  return { id, outfit, rig, object, B, sk, springs, hem, face: { blink: 0, smile: 0, mouth: 0, brow: 0, eyeX: 0, eyeY: 0 }, update(dt) { sk.drive(); springs.update(dt); }, setTeam() {}, dispose() {} };
}
const M = new THREE.Matrix4(), v = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
/** Skinned world position of one cloth vertex. */
function at(m: Dressed, h: Dressed['hem'][number]): THREE.Vector3 {
  const g = m.B.cloth, si = g.getAttribute('skinIndex').array, pos = g.getAttribute('position').array, S = m.sk.skeleton; p.set(0, 0, 0);
  for (let k = 0; k < 4; k++) { if (!h.w[k]) continue; const b = si[h.i * 4 + k]; q.set(pos[h.i * 3], pos[h.i * 3 + 1], pos[h.i * 3 + 2]).applyMatrix4(S.boneInverses[b]).applyMatrix4(S.bones[b].matrixWorld); p.addScaledVector(q, h.w[k]); } return p;
}
/** Share of the hanging cloth that is inside a bare thigh, 0..1, and how far the lowest point is under the floor. */
function check(m: Dressed): { inside: number; under: number } {
  m.object.updateMatrixWorld(true); const ph = physique(m.id), inv = [m.rig.bones.thighL, m.rig.bones.thighR].map(b => M.copy(b.matrixWorld).invert().clone()); let bad = 0, under = 0;
  for (const h of m.hem) { const w = at(m, h); under = Math.max(under, -w.y); let d = 0; for (let k = 0; k < 2; k++) { v.copy(w).applyMatrix4(inv[k]); const s = -v.y / ph.thLen; if (s > 0.15 && s < 1) d = Math.max(d, ph.leg(s, Math.atan2(k ? -v.x : v.x, v.z)) - Math.hypot(v.x, v.z)); } if (d > 0.002 * ph.H) bad++; }
  return { inside: bad / Math.max(1, m.hem.length), under };
}
/** Plays an action and looks at the clothes at the given times. */
function film(m: Dressed, act: ActionId, o: SceneOpts, times: number[], dt = 1 / 60): { inside: number; under: number }[] {
  const a = createAnimator(m, ROSTER[m.id]) as Anim, s = new Scene(m.id, act, o), out: { inside: number; under: number }[] = []; m.springs.reset(); let i = 0;
  if (isFinite(MOVES[act].dur)) for (let t = 0; t < 0.6; t += dt) { s.step(dt); a.update(dt, s.p, s.ctx); } s.begin(act);
  for (let t = dt; i < times.length; t += dt) { s.step(dt); a.update(dt, s.p, s.ctx); if (t >= times[i] - 1e-6) { out.push(check(m)); i++; } } return out;
}

describe('clothes', () => {
  test('hems ride over a lifted thigh and lie on the floor, not in it', () => {
    let sum = 0, n = 0, worst = 0, who = '', deep = 0, low = ''; const outs: OutfitId[] = ['signature', 'jersey', 'special'];
    CHAR_IDS.forEach((c, k) => { for (const o of [outs[0], ...(k % 3 ? [] : [outs[1 + (k % 2)]])]) { const m = dressed(c, o); expect(m.B.stats.tris, `${c}/${o} triangles`).toBeLessThan(14200); expect(m.hem.length).toBeGreaterThan(20);
      for (const [act, so, ts] of [['move', { speed: 7.2, ball: false }, [0.9, 1, 1.1]], ['defend', { speed: 2.5, face: 0, heading: 1.57, ball: false }, [1]], ['layup', {}, [0.25, 0.42]], ['ankleBreak', { speed: 3 }, [0.8, 1.1]]] as [ActionId, SceneOpts, number[]][])
        for (const r of film(m, act, so, ts)) { sum += r.inside; n++; if (r.inside > worst) { worst = r.inside; who = `${c}/${o} ${act}`; } if (r.under / ROSTER[c].body.height > deep) { deep = r.under / ROSTER[c].body.height; low = `${c}/${o} ${act}`; } } } });
    say(`hanging cloth inside a leg: mean ${((100 * sum) / n).toFixed(1)}%  worst ${(100 * worst).toFixed(1)}% (${who})  under the floor ${(100 * deep).toFixed(1)}% of height (${low})`);
    expect(sum / n).toBeLessThan(0.05); expect(worst).toBeLessThan(0.25); expect(deep).toBeLessThan(0.05);
  }, 60000);

  test('cloth settles without jitter at 30, 60 and 144 frames per second', () => {
    for (const c of ['daddy', 'grandma', 'robert'] as CharId[]) { const m = dressed(c, 'signature'), rest: number[][] = [];
      for (const fps of [30, 60, 144]) { m.springs.reset(); m.rig.bones.hips.position.y = m.rig.joints.hips[1]; m.object.position.set(0, 0, 0); let last: number[] = [], move = 0, broken = 0;
        for (let i = 0; i < fps * 3; i++) { const t = i / fps, k = Math.min(1, t); m.object.position.x = 4 * k; m.rig.bones.thighL.quaternion.setFromAxisAngle(v.set(1, 0, 0), -1.3 * Math.sin(Math.PI * k)); m.update(1 / fps);
          const now = m.sk.hem.flatMap(b => [...b.quaternion.toArray(), ...b.position.toArray()]); if (!now.every(Number.isFinite)) broken++; if (t > 2.4) move = Math.max(move, ...now.map((x, j) => Math.abs(x - last[j]))); last = now; }
        expect(broken, `${c} not a number at ${fps}`).toBe(0); expect(move * fps, `${c} still moving at ${fps}`).toBeLessThan(0.02); rest.push(last); }
      for (const r of rest) r.forEach((x, j) => expect(Math.abs(x - rest[0][j]), c).toBeLessThan(0.01)); }
  }, 30000);
});
