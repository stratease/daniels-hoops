// Head studio.  ?c=daddy&outfit=signature&yaw=0&pitch=0&roll=0&dist=0.9&smile=&mouth=&blink=&brow=&ex=&ey=&q=high&wire=1&bg=&views=1 (front, 3/4, profile)
//               ?all=1 line-up of the family    ?all=1&px=90 gameplay head size
import * as THREE from 'three';
import { CHAR_IDS, ROSTER, type CharId, type OutfitId } from '../src/data/roster';
import { createRig, poseForBinding } from '../src/characters/rig';
import { makeMaterial, neckRadius, RIM } from '../src/characters/materials';
import { buildHead } from '../src/characters/head';
import { FACES } from '../src/characters/head/people';
import type { Quality } from '../src/core/api';

let q = new URLSearchParams(location.search); const last = (k: string) => q.getAll(k).pop(), num = (k: string, d = 0) => (q.has(k) ? +last(k)! : d);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(devicePixelRatio); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; document.body.append(renderer.domElement);
const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight('#dfe8f5', '#8a7466', 1.25); scene.add(hemi);
const key = new THREE.DirectionalLight('#fff0dd', 2.7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.006; scene.add(key, key.target);
const fill = new THREE.DirectionalLight('#b9cdf0', 0.7); scene.add(fill, fill.target);

const SHIRT: Record<CharId, string> = { daddy: '#b9bcc2', mommy: '#2447c9', grandma: '#c3202f', jeremiah: '#e9e3d6', wealth: '#e8dcc6', frednard: '#7f9cc0', favour: '#e3ad22', bright: '#2660b8', nathan: '#14917a', robert: '#f0a020' };
function person(id: CharId, outfit: OutfitId, quality: Quality) {
  const g = new THREE.Group(), body = ROSTER[id].body, rig = createRig(body); poseForBinding(rig); g.add(rig.bones.root);
  const t0 = performance.now(), head = buildHead(id, outfit, rig, quality), ms = performance.now() - t0; let tris = 0; rig.bones.root.updateMatrixWorld(true);
  const sk = new THREE.Skeleton([...rig.list, ...(head.extraBones ?? [])]);
  for (const m of head.meshes) { const s = new THREE.SkinnedMesh(m.geometry, m.material); s.bind(sk, new THREE.Matrix4()); s.castShadow = m.castShadow ?? true; s.receiveShadow = true; s.frustumCulled = false; s.name = m.name; if (q.has('wire')) (m.material as any).wireframe = true; g.add(s); tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }
  head.applyFace({ smile: num('smile'), mouth: num('mouth'), blink: num('blink'), brow: num('brow'), eyeX: num('ex'), eyeY: num('ey') });
  // plain shirt cut like the real one: collar at the neck joint, sloping trapezius, shoulders
  const w = body.shoulderW * 0.5, r = neckRadius(body), ny = rig.joints.neck[1], hB = body.height, prof = ([[1.12, -0.17], [1.16, -0.1], [1.08, -0.065], [0.86, -0.04], [0.62, -0.02], [-1.5, -0.006], [-1.32, 0.004], [-1.2, -0.004]] as const).map(([k, y]) => new THREE.Vector2(k > 0 ? w * k : -k * r, ny + y * hB));
  const bust = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(24), 40), makeMaterial('cloth', { color: SHIRT[id], side: THREE.DoubleSide })); bust.scale.z = 0.62; bust.position.z = rig.joints.neck[2]; bust.castShadow = bust.receiveShadow = true; g.add(bust);
  const eyeY = body.height - body.headH * 0.5; return { g, head, rig, body, eyeY, ms, tris, by: head.meshes.map(m => m.name.replace('head', '') + ':' + m.geometry.index!.count / 3) };
}
const info: any[] = []; (window as any).info = info;
const cam = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 0.05, 50);
const PI = Math.PI; let shown: THREE.Object3D[] = [];
/** Renders the studio for a query string; also callable from tests to take many shots from one page load. */
function show(search: string) {
q = new URLSearchParams(search); info.length = 0; shown.forEach(o => scene.remove(o)); shown = [];
const id0 = (last('c') ?? 'daddy') as CharId, keep = { ...FACES[id0] }; for (const kv of last('f')?.split(',') ?? []) { const [k, v] = kv.split(':'); (FACES[id0] as any)[k] = +v; }   // live tuning: &f=jawW:0.3,eyeX:0.15
scene.background = new THREE.Color(q.get('bg') ? '#' + last('bg') : '#9aa0a6'); hemi.intensity = num('hemi', 1.25); key.intensity = num('key', 2.7); fill.intensity = num('fill', 0.7); RIM.strength.value = num('rim', 0.8); renderer.toneMappingExposure = num('exp', 1);
const outfit = (last('outfit') ?? 'signature') as OutfitId, quality = (last('q') ?? 'high') as Quality;
if (q.has('all')) {
  const ids = (last('ids')?.split(',') as CharId[]) ?? CHAR_IDS, cols = num('cols', 5), rows = Math.ceil(ids.length / cols); const px = num('px');
  const people = ids.map(id => { const p = person(id, outfit, quality); info.push({ id, ms: Math.round(p.ms), tris: p.tris, by: p.by.join(' ') }); return p; });
  renderer.setScissorTest(true); const W = innerWidth / cols, Hh = innerHeight / rows;
  people.forEach((p, i) => { scene.add(p.g); frame(p, num('yaw', 0)); const cw = px ? px * 2.2 : W, ch = px ? px * 2.2 : Hh; if (px) cam.position.multiplyScalar(1);
    const x = (i % cols) * W + (W - cw) / 2, y = innerHeight - (Math.floor(i / cols) + 1) * Hh + (Hh - ch) / 2; renderer.setViewport(x, y, cw, ch); renderer.setScissor(x, y, cw, ch); cam.aspect = cw / ch; cam.updateProjectionMatrix(); renderer.render(scene, cam); scene.remove(p.g); });
} else {
  const id = id0, p = person(id, outfit, quality); info.push({ id, ms: Math.round(p.ms), tris: p.tris, by: p.by.join(' ') }); scene.add(p.g); shown.push(p.g);
  const views = q.has('views') ? [0, 0.72, PI / 2] : [num('yaw') * PI / 180]; const W = innerWidth / views.length; renderer.setScissorTest(true);
  const draw = () => views.forEach((y, i) => { frame(p, y * 180 / PI); renderer.setViewport(i * W, 0, W, innerHeight); renderer.setScissor(i * W, 0, W, innerHeight); cam.aspect = W / innerHeight; cam.updateProjectionMatrix(); renderer.render(scene, cam); });
  draw(); (window as any).face = (f: any) => { p.head.applyFace({ smile: 0, mouth: 0, blink: 0, brow: 0, eyeX: 0, eyeY: 0, ...f }); draw(); };
  if (q.has('spin')) { let t = 0; const loop = () => { t += 0.016; p.head.applyFace({ smile: Math.sin(t), mouth: Math.max(0, Math.sin(t * 2.1)), blink: Math.max(0, Math.sin(t * 5) * 6 - 5), brow: Math.sin(t * 0.7), eyeX: Math.sin(t * 1.3), eyeY: Math.sin(t) * 0.5 }); draw(); requestAnimationFrame(loop); }; loop(); }
}
Object.assign(FACES[id0], keep); return JSON.stringify(info);
}
/** Puts the camera so the head (hair included) fills the frame. Yaw turns the camera around the head, so light stays relative to the person's view. */
function frame(p: ReturnType<typeof person>, yawDeg: number) {
  const hh = p.body.headH, dist = num('dist', 0.62) * hh / 0.25, size = num('zoom', 1), pitch = num('pitch') * PI / 180, yaw = yawDeg * PI / 180, c = new THREE.Vector3(0, p.eyeY + hh * num('cy', 0.02), hh * 0.05);
  const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); cam.fov = 2 * Math.atan((hh * 0.86 / size) / dist) * 180 / PI; cam.position.copy(c).addScaledVector(d, dist); cam.up.set(Math.sin(num('roll') * PI / 180) * Math.cos(yaw), Math.cos(num('roll') * PI / 180), -Math.sin(num('roll') * PI / 180) * Math.sin(yaw)); cam.lookAt(c);
  const lyaw = yaw + num('lx', -38) * PI / 180, le = num('ly', 34) * PI / 180; key.target.position.copy(c); key.position.copy(c).add(new THREE.Vector3(Math.sin(lyaw) * Math.cos(le), Math.sin(le), Math.cos(lyaw) * Math.cos(le)).multiplyScalar(3));
  const s = hh * 1.6; const sc = key.shadow.camera; sc.left = sc.bottom = -s; sc.right = sc.top = s; sc.near = 1; sc.far = 5; sc.updateProjectionMatrix(); fill.target.position.copy(c); fill.position.copy(c).add(new THREE.Vector3(Math.sin(yaw + 1.2), 0.2, Math.cos(yaw + 1.2)));
}
(window as any).show = show; show(location.search); (window as any).ready = true;
