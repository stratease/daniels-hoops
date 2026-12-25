// HDR scene target -> bloom mip chain -> one composite pass (tone map, grade, vignette, chroma, flash). 'low' draws straight to the canvas.
import * as THREE from 'three';
import { runPrepasses } from './prepass';
import type { GameRenderer, Quality } from '../core/api';
import { RIM } from '../characters/materials';
import { LOOKS, type Look, type LookId } from './looks';
import { FLASH, PUNCH, QUALITY } from './shared';

export interface GameRendererX extends GameRenderer {
  /** Internal resolution scale, 0.6..1. */
  scale: number;
  /** When on, scale follows the frame time (quality 'auto'). */
  dynamic: boolean;
  stats: { calls: number; triangles: number; gpu: number };
  dispose(): void;
}

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 1.0, 1.0 ); }';
const DOWN = `uniform sampler2D src; uniform vec2 px; uniform vec3 thr; uniform float first; varying vec2 vUv;
vec3 pre( vec3 c ) { c = min( max( c, 0.0 ), vec3( 24.0 ) ); if ( first < 0.5 ) return c;
  float b = max( c.r, max( c.g, c.b ) ); float s = clamp( b - thr.x + thr.y, 0.0, 2.0 * thr.y ); s = s * s / ( 4.0 * thr.y + 1e-4 );
  return c * max( s, b - thr.x ) / max( b, 1e-4 ); }
float w( vec3 c ) { return first < 0.5 ? 1.0 : 1.0 / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); }
void main() {
  vec3 a = pre( texture2D( src, vUv + px * vec2( -1.0, -1.0 ) ).rgb ), b = pre( texture2D( src, vUv + px * vec2( 1.0, -1.0 ) ).rgb );
  vec3 c = pre( texture2D( src, vUv + px * vec2( -1.0, 1.0 ) ).rgb ), d = pre( texture2D( src, vUv + px ).rgb ), e = pre( texture2D( src, vUv ).rgb );
  float wa = w( a ), wb = w( b ), wc = w( c ), wd = w( d ), we = w( e ) * 2.0;
  gl_FragColor = vec4( ( a * wa + b * wb + c * wc + d * wd + e * we ) / ( wa + wb + wc + wd + we ), 1.0 ); }`;
const UP = `uniform sampler2D src; uniform sampler2D add; uniform vec2 px; uniform float mixK; varying vec2 vUv;
void main() { vec3 s = texture2D( src, vUv ).rgb * 4.0;
  s += ( texture2D( src, vUv + px * vec2( 1.0, 0.0 ) ).rgb + texture2D( src, vUv - px * vec2( 1.0, 0.0 ) ).rgb + texture2D( src, vUv + px * vec2( 0.0, 1.0 ) ).rgb + texture2D( src, vUv - px * vec2( 0.0, 1.0 ) ).rgb ) * 2.0;
  s += texture2D( src, vUv + px ).rgb + texture2D( src, vUv - px ).rgb + texture2D( src, vUv + px * vec2( 1.0, -1.0 ) ).rgb + texture2D( src, vUv + px * vec2( -1.0, 1.0 ) ).rgb;
  gl_FragColor = vec4( texture2D( add, vUv ).rgb + s / 16.0 * mixK, 1.0 ); }`;
// Soft shoulder on diffuse light: white cloth rolls off below the bloom threshold with its folds intact and saturated colours keep their hue,
// so the cast can be lit for dark skin. Court surfaces opt out with the SET define.
THREE.ShaderChunk.lights_fragment_end += `
#ifndef SET
  { vec3 dl = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse; float pk = max( dl.r, max( dl.g, dl.b ) );
    if ( pk > 0.45 ) { float sk = ( 0.45 + 0.33 * ( 1.0 - exp( ( 0.45 - pk ) / 0.33 ) ) ) / pk; reflectedLight.directDiffuse *= sk; reflectedLight.indirectDiffuse *= sk; } }
#endif
`;
const COMP = `uniform sampler2D src; uniform sampler2D bloom; uniform float bloomK; uniform vec4 g0; uniform vec3 shadows; uniform vec3 highs; uniform vec3 gain; uniform vec4 vig; uniform vec4 flash;
uniform float chroma; uniform float time; uniform vec2 px; uniform float sharp; uniform float aspect; varying vec2 vUv;
#include <common>
#include <tonemapping_pars_fragment>
float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
void main() {
  vec2 d = vUv - 0.5; vec3 c;
  if ( chroma > 0.002 ) { vec2 o = d * dot( d, d ) * chroma * 0.09 + d * chroma * 0.006; c = vec3( texture2D( src, vUv + o ).r, texture2D( src, vUv ).g, texture2D( src, vUv - o ).b ); }
  else c = texture2D( src, vUv ).rgb;
  if ( sharp > 0.0 ) { vec3 n = texture2D( src, vUv + vec2( px.x, 0.0 ) ).rgb + texture2D( src, vUv - vec2( px.x, 0.0 ) ).rgb + texture2D( src, vUv + vec2( 0.0, px.y ) ).rgb + texture2D( src, vUv - vec2( 0.0, px.y ) ).rgb;
    vec3 s = c + ( c - n * 0.25 ) * sharp; c = clamp( s, min( c, n * 0.25 ) * 0.8, max( c, n * 0.25 ) * 1.25 ); }
  c = max( c, 0.0 ) + texture2D( bloom, vUv ).rgb * bloomK;
  c = NeutralToneMapping( c ); c = saturate( c );
  c = mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c = mix( vec3( l ), c, g0.x );
  c = ( c - g0.z ) * g0.y + g0.z;
  c += shadows * ( 1.0 - smoothstep( 0.0, 0.5, l ) ) + highs * smoothstep( 0.35, 1.0, l );
  c *= gain;
  vec2 v = d * vec2( min( aspect, 1.9 ) * 0.62, 1.0 ); float f = smoothstep( 0.32, 1.02, length( v ) * 1.25 ) * vig.w;
  c = mix( c, c * vig.rgb, saturate( f ) );
  c = mix( c, flash.rgb, flash.a );
  c += ( hash( gl_FragCoord.xy + fract( time ) * 311.0 ) - 0.5 ) * ( g0.w * ( 1.0 - l * 0.6 ) + 1.0 / 255.0 );
  gl_FragColor = vec4( c, 1.0 ); }`;

// three.js rebuilds and uploads every skeleton once per render() call. Bones cannot move between the mirror and the picture, so once per draw() is enough,
// and a character that did not move since the last upload (the sideline is animated in turns) needs none.
let pass = 0, passes = 0; const posed = new WeakMap<THREE.Skeleton, number>(), bone = new THREE.Matrix4();
THREE.Skeleton.prototype.update = function () {
  if (pass) { if (posed.get(this) === pass) return; posed.set(this, pass); }
  const { bones, boneInverses } = this, d = this.boneMatrices!, e = bone.elements, n = bones.length; let moved = false;
  for (let i = 0, o = 0; i < n; i++, o += 16) { bone.multiplyMatrices(bones[i].matrixWorld, boneInverses[i]); for (let k = 0; k < 16; k++) { const v = Math.fround(e[k]); if (d[o + k] !== v) { d[o + k] = v; moved = true; } } }
  if (moved && this.boneTexture) this.boneTexture.needsUpdate = true;
};

/** Names of a character's meshes (characters/index.ts, characters/head), in drawing order. */
const PARTS = new Map(['bodySkin', 'headSkin', 'headWet', 'hair', 'headwear', 'outfit'].map((n, i) => [n, i]));
const shader = (frag: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });

/** Prefiltered environment for a look: gradient dome plus a few light cards. */
function buildEnv(p: THREE.PMREMGenerator, look: Look): THREE.WebGLRenderTarget {
  const e = look.env, s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 24), n = Math.max(1, e.cards.length);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false,
    uniforms: { top: { value: e.top }, mid: { value: e.mid }, low: { value: e.low }, gnd: { value: e.ground }, cd: { value: e.cards.map(c => new THREE.Vector4(...new THREE.Vector3(...c.d).normalize().toArray(), Math.cos(c.size))) }, cc: { value: e.cards.map(c => new THREE.Vector3(...c.c)) } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, gnd; uniform vec4 cd[${n}]; uniform vec3 cc[${n}];
      void main(){ vec3 n = normalize( d ); vec3 c = mix( low, mid, smoothstep( 0.0, 0.16, n.y ) ); c = mix( c, top, smoothstep( 0.1, 0.7, n.y ) ); c = mix( gnd, c, smoothstep( -0.06, 0.02, n.y ) );
      for ( int i = 0; i < ${n}; i++ ) c += cc[i] * smoothstep( cd[i].w - 0.03, cd[i].w + 0.01, dot( n, cd[i].xyz ) ); gl_FragColor = vec4( c, 1.0 ); }` });
  s.add(new THREE.Mesh(g, m));
  const rt = p.fromScene(s, 0.015, 0.1, 50, { size: 128 }); g.dispose(); m.dispose();
  return rt;
}

export function createGameRenderer(canvas: HTMLCanvasElement, quality: Quality): GameRendererX {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === 'low', alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
  renderer.setClearColor(0x0b0e16, 1); renderer.setPixelRatio(1);
  // People first, all skins together, then all hair and so on: every change of program sends the camera and all lights again, and the floor behind people is not shaded for nothing.
  // The parts of one person stay in the order they are created in: along a seam, where two parts touch, the last one drawn wins. Everything else keeps the order of three.js.
  const rank = (o: THREE.Object3D) => PARTS.get(o.name) ?? PARTS.size;
  renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || rank(a.object) - rank(b.object) || a.material.id - b.material.id || a.materialVariant - b.materialVariant || a.z - b.z || a.id - b.id);
  // Fetching shader logs blocks for seconds on ANGLE. Add ?gldebug to the address to get them back.
  renderer.debug.checkShaderErrors = /gldebug/.test(location.search);
  const gl = renderer.getContext() as WebGL2RenderingContext;

  let q = quality, look: Look = LOOKS.menu, lookId: LookId = 'menu', cssW = 1280, cssH = 720, outW = 0, outH = 0, scale = 1, time = 0;
  let main: THREE.WebGLRenderTarget | null = null; let mips: THREE.WebGLRenderTarget[] = [], ups: THREE.WebGLRenderTarget[] = [];
  const envs = new Map<LookId, THREE.WebGLRenderTarget>(); let pmrem: THREE.PMREMGenerator | null = null;

  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const quad = new THREE.Mesh(tri); quad.frustumCulled = false; const qScene = new THREE.Scene(); qScene.add(quad); qScene.matrixWorldAutoUpdate = false; const qCam = new THREE.Camera();
  const down = shader(DOWN, { src: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: new THREE.Vector3() }, first: { value: 1 } });
  const up = shader(UP, { src: { value: null }, add: { value: null }, px: { value: new THREE.Vector2() }, mixK: { value: 1 } });
  const comp = shader(COMP, { src: { value: null }, bloom: { value: null }, bloomK: { value: 0.5 }, g0: { value: new THREE.Vector4() }, shadows: { value: new THREE.Vector3() }, highs: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3() },
    vig: { value: new THREE.Vector4() }, flash: { value: new THREE.Vector4() }, chroma: { value: 0 }, time: { value: 0 }, px: { value: new THREE.Vector2() }, sharp: { value: 0 }, aspect: { value: 1.78 }, toneMappingExposure: { value: 1 } });
  const blit = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qScene, qCam); };

  const freeTargets = () => { main?.dispose(); mips.forEach(t => t.dispose()); ups.forEach(t => t.dispose()); main = null; mips = []; ups = []; };
  const maxPixels = () => (q === 'high' ? 2560 * 1440 : q === 'medium' ? 1920 * 1080 : 1600 * 900);
  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2); let w = Math.max(2, cssW * dpr), h = Math.max(2, cssH * dpr);
    const over = Math.sqrt((w * h) / maxPixels()); if (over > 1) { w /= over; h /= over; }
    if (q === 'low') { w *= scale; h *= scale; }
    w = Math.round(w); h = Math.round(h);
    if (w !== outW || h !== outH) { renderer.setSize(w, h, false); outW = w; outH = h; }
    freeTargets(); if (q === 'low') return;
    const iw = Math.round(w * scale), ih = Math.round(h * scale), hdr = q === 'high';
    main = new THREE.WebGLRenderTarget(iw, ih, { samples: 4, type: hdr ? THREE.HalfFloatType : THREE.UnsignedInt101111Type, format: hdr ? THREE.RGBAFormat : THREE.RGBFormat, depthBuffer: true, resolveDepthBuffer: false, generateMipmaps: false });   // nobody reads the depth afterwards, so only the colour is resolved
    const n = hdr ? 6 : 5; let mw = iw, mh = ih;
    for (let i = 0; i < n; i++) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); const o = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, depthBuffer: false } as const;
      mips.push(new THREE.WebGLRenderTarget(mw, mh, o)); if (i < n - 1) ups.push(new THREE.WebGLRenderTarget(mw, mh, o)); }
  }
  function applyLook() {
    renderer.toneMappingExposure = look.exposure; RIM.color.value.set(look.rim.color); RIM.strength.value = look.rim.strength;
    const u = comp.uniforms, g = look.grade; u.toneMappingExposure.value = look.exposure; u.g0.value.set(g.sat, g.contrast, g.pivot, g.grain); u.shadows.value.set(...g.shadows); u.highs.value.set(...g.highs); u.gain.value.set(...g.gain);
    if (q !== 'low' && !envs.has(lookId)) envs.set(lookId, buildEnv((pmrem ??= new THREE.PMREMGenerator(renderer)), look));
  }

  // GPU time, where the browser allows it
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as any; const pend: WebGLQuery[] = []; let live: WebGLQuery | null = null;
  const stats = { calls: 0, triangles: 0, gpu: -1 };
  const timerBegin = () => { if (!ext || pend.length > 4) return; live = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, live!); };
  const timerEnd = () => {
    if (live) { gl.endQuery(ext.TIME_ELAPSED_EXT); pend.push(live); live = null; }
    while (pend.length && gl.getQueryParameter(pend[0], gl.QUERY_RESULT_AVAILABLE)) { const p = pend.shift()!; if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(p, gl.QUERY_RESULT) / 1e6; stats.gpu = stats.gpu < 0 ? ms : stats.gpu + (ms - stats.gpu) * 0.1; } gl.deleteQuery(p); }
  };

  let slow = 0, fast = 0, wall = performance.now();
  const tune = (dt: number) => {
    const ms = stats.gpu > 0 ? stats.gpu : dt * 1000, hi = stats.gpu > 0 ? 14 : 20, lo = stats.gpu > 0 ? 8.5 : 0;
    slow = ms > hi ? slow + dt : Math.max(0, slow - dt * 2); fast = ms < lo ? fast + dt : 0;
    if (slow > 1.2 && scale > 0.61) { scale = Math.max(0.6, scale - 0.15); slow = 0; layout(); } else if (fast > 6 && scale < 0.99) { scale = Math.min(1, scale + 0.15); fast = -20; layout(); }
  };

  const useEnv = (scene: THREE.Scene) => { const env = envs.get(lookId); if (env && q !== 'low') { if (scene.environment !== env.texture) scene.environment = env.texture; scene.environmentIntensity = look.env.intensity; } else if (scene.environment) scene.environment = null; };
  /** Runs f with everything that can turn up mid match switched on. Hidden lights stay out: the light count is baked into every program. */
  const reveal = (scene: THREE.Scene, f: () => void) => {
    const lit = new Set<THREE.Object3D>(); scene.traverseVisible(o => { if ((o as THREE.Light).isLight) lit.add(o); });
    const vis: THREE.Object3D[] = [], off: THREE.Object3D[] = [], cull: THREE.Object3D[] = [];
    scene.traverse(o => { if ((o as THREE.Light).isLight && !lit.has(o)) { if (o.visible) { o.visible = false; off.push(o); } return; } if (!o.visible) { o.visible = true; vis.push(o); } if (o.frustumCulled) { o.frustumCulled = false; cull.push(o); } });
    try { f(); } finally { for (const o of vis) o.visible = false; for (const o of off) o.visible = true; for (const o of cull) o.frustumCulled = true; }
  };
  /** Mirrors first, then the picture. One matrix update serves both; hidden actors and still scenery (matrixAutoUpdate off) cost nothing. The scene itself never moves.
   *  Whoever is not animated every frame sets `userData.still = false` after moving: it then costs nothing until it moves again. */
  const draw = (scene: THREE.Scene, camera: THREE.PerspectiveCamera, to: THREE.WebGLRenderTarget | null, force = false) => {
    const auto = scene.matrixWorldAutoUpdate; if (auto) for (const c of scene.children) if (c.visible && !c.userData.still) { c.updateMatrixWorld(); if (c.userData.still === false) c.userData.still = true; } if (!camera.parent) camera.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; pass = ++passes;
    try { runPrepasses(renderer, scene, camera, force); renderer.setRenderTarget(to); renderer.render(scene, camera); } finally { scene.matrixWorldAutoUpdate = auto; pass = 0; }
  };
  /** Builds every program the scene, its shadows and the post chain need, in parallel, without freezing the page. */
  async function compile(scene: THREE.Scene, camera: THREE.PerspectiveCamera): Promise<void> {
    // Programs are keyed by render target, output colour space, tone mapping and environment, so bind what render() binds.
    const was = renderer.getRenderTarget(); useEnv(scene); scene.updateMatrixWorld(); renderer.setRenderTarget(main); renderer.compile(scene, camera);
    if (main) { for (const [m, to] of [[down, mips[0]], [up, ups[0]], [comp, null]] as const) { quad.material = m; renderer.setRenderTarget(to); renderer.compile(qScene, qCam); } }
    renderer.setRenderTarget(was);
    const t0 = performance.now(); while (performance.now() - t0 < 60000 && !(renderer.info.programs as unknown as { isReady(): boolean }[]).every(p => p.isReady())) await new Promise(r => setTimeout(r, 8));
    // Shadow variants (skinned, instanced, mapped) only exist once drawn, and from the second frame on they are keyed with light counts: draw two frames nobody sees.
    // This also uploads textures and buffers, so the first dunk does not pay for them.
    if (main) for (let i = 0; i < 2; i++) { reveal(scene, () => { const w = renderer.getRenderTarget(); draw(scene, camera, main, true); renderer.setRenderTarget(w); }); await new Promise(r => setTimeout(r, 0)); }
    else { const v = renderer.getViewport(new THREE.Vector4()); renderer.setViewport(0, 0, 1, 1); for (let i = 0; i < 2; i++) reveal(scene, () => draw(scene, camera, null, true)); renderer.setViewport(v); }
  }

  const api: GameRendererX = {
    renderer, canvas, punch: PUNCH, stats, dynamic: false, compile,
    get scale() { return scale; }, set scale(v: number) { const s = THREE.MathUtils.clamp(v, 0.5, 1); if (s !== scale) { scale = s; layout(); } },
    render(scene, camera, dt) {
      time += dt; renderer.info.reset(); if (api.dynamic) tune(dt);
      useEnv(scene);
      timerBegin();
      if (!main) draw(scene, camera, null);
      else {
        draw(scene, camera, main);
        const n = mips.length, du = down.uniforms, uu = up.uniforms;
        du.thr.value.set(look.bloom.threshold, look.bloom.knee, 0);
        for (let i = 0; i < n; i++) { const s: THREE.WebGLRenderTarget = i ? mips[i - 1] : main; du.src.value = s.texture; du.px.value.set(1 / s.width, 1 / s.height); du.first.value = i ? 0 : 1; blit(down, mips[i]); }
        for (let i = n - 2; i >= 0; i--) { const s = i === n - 2 ? mips[n - 1] : ups[i + 1]; uu.src.value = s.texture; uu.add.value = mips[i].texture; uu.px.value.set(1 / s.width, 1 / s.height); uu.mixK.value = 0.86; blit(up, ups[i]); }
        const u = comp.uniforms, g = look.grade; u.src.value = main.texture; u.bloom.value = ups[0].texture; u.bloomK.value = look.bloom.strength / n * 1.6; u.time.value = time % 10; u.px.value.set(1 / main.width, 1 / main.height);
        u.sharp.value = scale < 0.99 ? 0.45 : 0.16; u.aspect.value = outW / outH; u.chroma.value = PUNCH.chroma * PUNCH.chroma * 0.8; const vk = g.vignette + PUNCH.vignette * 0.9; u.vig.value.set(g.vigTint[0], g.vigTint[1], g.vigTint[2], vk);
        u.flash.value.set(FLASH.r, FLASH.g, FLASH.b, Math.min(0.85, PUNCH.flash * 0.8)); blit(comp, null);
      }
      timerEnd(); stats.calls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles;
      // real time, so hit stop and slow motion cannot stretch a punch
      const now = performance.now(), w = Math.min(0.1, (now - wall) / 1000); wall = now; PUNCH.flash = PUNCH.flash < 0.004 ? 0 : PUNCH.flash * Math.exp(-w * 14); PUNCH.chroma = PUNCH.chroma < 0.01 ? 0 : PUNCH.chroma * Math.exp(-w * 16); PUNCH.vignette = PUNCH.vignette < 0.004 ? 0 : PUNCH.vignette * Math.exp(-w * 3.2);
    },
    setLook(id) { lookId = id; look = LOOKS[id]; applyLook(); },
    setQuality(v) { q = v; QUALITY.value = v; applyLook(); layout(); },
    resize(w, h) { cssW = w; cssH = h; canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; layout(); },
    dispose() { freeTargets(); envs.forEach(e => e.dispose()); pmrem?.dispose(); renderer.dispose(); },
  };
  QUALITY.value = q; applyLook(); layout();
  return api;
}
