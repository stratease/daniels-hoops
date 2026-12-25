// Pose lab: contact sheets of the personality poses with their props and effects, through the real director.
//  ?p=dadRocket,momClock     one row per pose, &n=12 frames, &view=front|34|side|back|left, &from= &to= seconds, &zoom=1.4 (1 = head to toe), &cy= height of the middle
//  ?c=daddy                  all poses of one person   &outfit=  &sit=1 on the bench   &walk=2.5 walking at m/s   &live=1&p=x loops it in real time
import * as THREE from 'three';
import type { Audio, UI } from '../src/core/api';
import { createAnimator, type Anim } from '../src/anim';
import { loadCharacter } from '../src/characters';
import { POSES_OF, pose, type PoseId } from '../src/data/poses';
import { ROSTER, type CharId, type OutfitId } from '../src/data/roster';
import { PoseDirector } from '../src/game/poses';
import { createFx } from '../src/render/fx';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d), ids = (q.has('c') ? (q.get('c')!.split(',') as CharId[]).flatMap(c => POSES_OF[c]) : (q.get('p') ?? 'dadRocket').split(',')) as PoseId[];
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); document.body.prepend(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#4c5663'); scene.add(new THREE.HemisphereLight('#dfe9ff', '#7a6a58', 1.3)); const sun = new THREE.DirectionalLight('#fff1dc', 2.8); sun.position.set(2, 6, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -1, near: 0.5, far: 14 }); sun.shadow.normalBias = 0.02; scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#66707b', roughness: 1 })); floor.receiveShadow = true; scene.add(floor);
const fx = createFx('high'); scene.add(fx.object); let words = ''; const ui = { bubble(_s: number, t: string | null) { words = t ?? ''; }, bubbleAt() {} } as unknown as UI, audio = { cue() {} } as unknown as Audio;
const D = new PoseDirector(scene, fx, audio, ui), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 60), label = document.createElement('div'); label.style.cssText = 'position:fixed;inset:0;pointer-events:none'; document.body.append(label);
const flat = () => ({ x: 0, y: 0, behind: false }), stroll = { x: 0, z: 0, yaw: 0 };

async function main() {
  const live = q.has('live'), n = live ? 1 : num('n', 10), W = innerWidth / n, H = innerHeight / ids.length; r.autoClear = false; r.setScissorTest(true); r.clear();
  for (let row = 0; row < ids.length; row++) {
    const id = ids[row], d = pose(id), model = await loadCharacter(d.char, (q.get('outfit') ?? 'signature') as OutfitId, { quality: 'high' }), an = createAnimator(model, ROSTER[d.char]) as Anim, b = ROSTER[d.char].body, who = { id: d.char, model, anim: an, sit: q.has('sit') }, o = model.object, v = num('walk', 0);
    scene.add(o); fx.clear(); const tall = b.height * num('zoom', 1.4), cy = num('cy', tall * 0.44), a = { front: 0, '34': -0.7, left: 1.57, side: -1.57, back: Math.PI }[q.get('view') ?? 'front'] ?? 0, dist = tall / 2 / Math.tan(10 * Math.PI / 180);
    const step = (dt: number) => { D.walk(who, stroll); if (v) o.position.z += v * dt; else { o.position.set(stroll.x, 0, stroll.z); o.rotation.y = stroll.yaw; } an.updateSolo(dt); scene.updateMatrixWorld(); fx.update(dt, null); D.update(dt, flat); };
    const draw = (k: number) => { const z = v ? o.position.z : 0; cam.aspect = W / H; cam.position.set(Math.sin(a) * dist, cy + dist * 0.06, z + Math.cos(a) * dist); cam.lookAt(0, cy, z); cam.updateProjectionMatrix(); r.setViewport(k * W, innerHeight - (row + 1) * H, W, H); r.setScissor(k * W, innerHeight - (row + 1) * H, W, H); r.clear(); r.render(scene, cam); };
    an.play('showcase', q.has('sit') ? 10 : 0); if (q.has('sit')) o.position.y = 0; for (let i = 0; i < 45; i++) step(1 / 60); D.start(who, id, 'stage', 1);
    if (live) { let last = performance.now(); const tick = () => { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; if (an.poseT < 0) D.start(who, id, 'stage', 1); step(dt); draw(0); document.getElementById('hud')!.textContent = `${id} ${an.poseT.toFixed(2)} ${words}`; requestAnimationFrame(tick); }; tick(); return; }
    const from = num('from', 0.1), to = num('to', d.dur + 0.15); let t = 0, k = 0;
    while (k < n) { step(1 / 60); t += 1 / 60; if (t < from + (k * (to - from)) / Math.max(1, n - 1) - 1e-6) continue; draw(k); const e = document.createElement('div'); e.style.cssText = `position:absolute;left:${k * W + 4}px;top:${row * H + 2}px;font-size:11px;max-width:${W - 8}px`; e.textContent = `${k ? '' : id + ' '}${t.toFixed(2)} ${words}`; label.append(e); k++; }
    D.stop(who); scene.remove(o); model.dispose();
  }
}
main().then(() => { (window as any).ready = true; }, e => { console.error(e); document.getElementById('hud')!.textContent = String(e.stack ?? e); });
