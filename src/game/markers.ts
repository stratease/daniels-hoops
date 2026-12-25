// Ground rings: team colour under everyone, a brighter spinning ring with a facing chevron under the two humans.
import * as THREE from 'three';
import { TEAM_COLORS } from './teams';
import type { MatchState } from '../core/types';

const TEAM = TEAM_COLORS.map(c => new THREE.Color(c));
const frag = `uniform vec3 col; uniform float human; uniform float t; uniform float fade; varying vec2 vUv;
void main(){ vec2 p = vUv*2.0-1.0; float r = length(p); float a = atan(p.x, p.y);
 float ring = smoothstep(0.62,0.66,r)*(1.0-smoothstep(0.72,0.76,r));
 float dash = mix(1.0, step(0.32, fract((a+t*1.4)*1.9099)), human);
 float outer = human*smoothstep(0.84,0.87,r)*(1.0-smoothstep(0.92,0.95,r))*dash;
 float glow = (1.0-smoothstep(0.0,0.75,r))*0.2*(0.5+human);
 float chev = human*step(abs(p.x)*1.1 + (p.y-0.98)*1.0, 0.0)*step(0.78,p.y)*step(-0.12, -abs(p.x));
 float al = max(max(ring*(0.5+0.5*human), outer), max(glow, chev*0.0));
 gl_FragColor = vec4(col*(1.0+0.5*human), al*fade); }`;
export class Markers {
  object = new THREE.Group(); private meshes: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  constructor() {
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: frag,
        uniforms: { col: { value: new THREE.Color() }, human: { value: 0 }, t: { value: 0 }, fade: { value: 1 } } }));
      m.renderOrder = 2; m.visible = false; this.meshes.push(m); this.object.add(m);
    }
  }
  update(s: MatchState | null, time: number, sizes: number[]) {
    for (let i = 0; i < this.meshes.length; i++) {
      const m = this.meshes[i], p = s?.players[i]; m.visible = !!p; if (!p) continue;
      const u = m.material.uniforms, h = p.human !== null ? 1 : 0;
      u.col.value.copy(TEAM[p.team]); u.human.value = h; u.t.value = time; u.fade.value = 0.95 / (1 + p.pos.y * 1.2);
      m.position.set(p.pos.x, 0.012, p.pos.z); m.scale.setScalar(sizes[i] * (h ? 1.25 : 1)); m.rotation.y = p.yaw;
    }
  }
}
