import * as THREE from 'three';
import { createGameRenderer } from '../src/render/renderer';
import { BALL_SKINS, createBall } from '../src/render/ball';
const gr = createGameRenderer(document.getElementById('c') as HTMLCanvasElement, 'high'), s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 0.1, 50); gr.resize(innerWidth, innerHeight); gr.setLook('menu'); s.background = new THREE.Color('#2a3038');
const k = new THREE.DirectionalLight('#ffe6c8', 3); k.position.set(-2, 3, 3); s.add(k, new THREE.HemisphereLight('#bcd0ff', '#6b5140', 1)); const r = new THREE.DirectionalLight('#9cc8ff', 2); r.position.set(2, 1, -2); s.add(r);
const balls = [...BALL_SKINS, 'classic'].map((n, i) => { const b = createBall(n); s.add(b.object); return { b, x: ((i % 3) - 1) * 0.3, y: i < 3 ? 0.15 : -0.15, fire: i === 5 }; }); cam.position.set(0, 0, 1.75);
const st = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, spin: { x: 0.8, y: 0.5, z: 0.1 }, holder: -1, mode: 'loose' as const, fire: false }; let l = performance.now();
const f = (n: number) => { requestAnimationFrame(f); const dt = Math.min(0.05, (n - l) / 1000); l = n; for (const q of balls) { st.pos.x = q.x; st.pos.y = q.y; st.fire = q.fire; q.b.update(st, dt); } gr.render(s, cam, dt); }; requestAnimationFrame(f); setTimeout(() => ((window as any).ready = true), 900);
