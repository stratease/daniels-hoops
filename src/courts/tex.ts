// Canvas and noise helpers. Tiling textures are cached for the session: they are shared by all courts.
import * as THREE from 'three';

export type Ctx = CanvasRenderingContext2D;
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; }

/** Tileable fractal value noise, normalised to 0..1. */
export function fbm(size: number, period: number, oct: number, seed: number, gain = 0.5): Float32Array {
  const out = new Float32Array(size * size); let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++) {
    const p = period << o; if (p > size) break; const r = rng(seed + o * 131), g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = r();
    const st = p / size, ix0 = new Int32Array(size), ix1 = new Int32Array(size), fx = new Float32Array(size);
    for (let x = 0; x < size; x++) { const f = x * st, i = Math.floor(f), t = f - i; ix0[x] = i % p; ix1[x] = (i + 1) % p; fx[x] = t * t * (3 - 2 * t); }
    for (let y = 0; y < size; y++) { const a = ix0[y] * p, b = ix1[y] * p, ty = fx[y]; let k = y * size;
      for (let x = 0; x < size; x++, k++) { const i = ix0[x], j = ix1[x], t = fx[x], u = g[a + i] + (g[a + j] - g[a + i]) * t, v = g[b + i] + (g[b + j] - g[b + i]) * t; out[k] += (u + (v - u) * ty) * amp; } }
    sum += amp; amp *= gain;
  }
  let lo = 1e9, hi = -1e9; for (let i = 0; i < out.length; i++) { if (out[i] < lo) lo = out[i]; if (out[i] > hi) hi = out[i]; }
  const s = 1 / (hi - lo); for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) * s;
  return out;
}

const cache = new Map<string, any>();
export const memo = <T>(k: string, f: () => T): T => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
export const N = {
  a: () => memo('nA', () => fbm(512, 8, 6, 11, 0.55)),       // broad to fine
  b: () => memo('nB', () => fbm(512, 32, 5, 47, 0.7)),       // fine, gritty
  c: () => memo('nC', () => fbm(256, 4, 5, 91, 0.5)),        // cloudy
};

export function texOf(c: HTMLCanvasElement, o: { repeat?: boolean; srgb?: boolean; aniso?: number; premul?: boolean } = {}): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = o.aniso ?? 8;
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.premultiplyAlpha = !!o.premul; return t;
}
/** Builds an RGBA texture from a per pixel function writing into out[0..3], 0..255. */
export function pixels(size: number, f: (x: number, y: number, i: number, out: number[]) => void, o: { repeat?: boolean; srgb?: boolean; aniso?: number } = {}): THREE.DataTexture {
  const d = new Uint8Array(size * size * 4), p = [0, 0, 0, 255];
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { p[3] = 255; f(x, y, i, p); const k = i * 4; d[k] = p[0] < 0 ? 0 : p[0] > 255 ? 255 : p[0]; d[k + 1] = p[1] < 0 ? 0 : p[1] > 255 ? 255 : p[1]; d[k + 2] = p[2] < 0 ? 0 : p[2] > 255 ? 255 : p[2]; d[k + 3] = p[3] < 0 ? 0 : p[3] > 255 ? 255 : p[3]; }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat); t.colorSpace = o.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = o.aniso ?? 8; if (o.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

/** Tiling, mostly neutral textures: tinted by vertex colour. All session cached. */
export const TILE = {
  white: () => memo('tWhite', () => pixels(4, (_x, _y, _i, p) => { p[0] = p[1] = p[2] = 255; })),
  plaster: () => memo('tPlaster', () => { const a = N.a(), b = N.b(); return pixels(512, (x, y, i, p) => { const s = a[i], g = b[i], st = a[(y >> 3) * 512 + ((x * 1) & 511)]; let v = 234 + (g - 0.5) * 24 - smooth(0.52, 0.85, s) * 24 - smooth(0.6, 0.9, st) * 14; const chip = smooth(0.8, 0.84, b[((y + 200) & 511) * 512 + x] * 0.5 + s * 0.6); v = lerp(v, 176, chip * 0.6); p[0] = v; p[1] = v - chip * 6; p[2] = v - chip * 14; }); }),
  concrete: () => memo('tConcrete', () => { const a = N.a(), b = N.b(); return pixels(512, (x, y, i, p) => { const v = 214 + (b[i] - 0.5) * 62 - smooth(0.5, 0.9, a[i]) * 40 + smooth(0.62, 0.8, b[((y * 2) & 511) * 512 + ((x * 2) & 511)]) * 16; p[0] = v; p[1] = v - 1; p[2] = v - 4; }); }),
  brick: () => memo('tBrick', () => { const a = N.a(), b = N.b(), r = rng(5), tint = Array.from({ length: 128 }, () => r()); return pixels(512, (x, y, i, p) => {
    const row = y >> 5, ox = (x + (row & 1) * 32) & 511, col = ox >> 6, bx = ox & 63, by = y & 31, wob = (b[i] - 0.5) * 3; const m = Math.min(smooth(1, 4, bx + wob), smooth(1, 4, 63 - bx + wob), smooth(1, 4, by + wob), smooth(1, 4, 31 - by + wob));
    const t = tint[(row * 8 + col) & 127], bev = by > 26 ? 18 : by < 4 ? -22 : 0; let v = 150 + t * 74 + (b[i] - 0.5) * 60 - smooth(0.55, 0.9, a[i]) * 30 + bev; p[0] = lerp(170, v + 6, m); p[1] = lerp(165, v - t * 12, m); p[2] = lerp(158, v - 6 - t * 18, m); }); }),
  corrugated: () => memo('tCorr', () => { const a = N.a(), b = N.b(); return pixels(256, (x, y, _i, p) => { const i = y * 2 * 512 + x * 2, s = Math.sin((x / 256) * Math.PI * 2 * 8), rust = smooth(0.42, 0.72, a[i] * 0.8 + b[((y >> 2) * 512 + x * 2)] * 0.3); let v = 176 + s * 62 + (b[i] - 0.5) * 24; if (y < 5 || (y > 126 && y < 131)) v *= 0.7; p[0] = lerp(v, 122 + s * 36, rust); p[1] = lerp(v + 2, 66 + s * 22, rust); p[2] = lerp(v + 6, 38 + s * 14, rust); }); }),
  shutter: () => memo('tShut', () => { const b = N.b(), a = N.a(); return pixels(128, (x, y, _i, p) => { const f = (y & 15) / 15, i = y * 4 * 512 + x * 4, v = 150 + Math.sin(f * Math.PI) * 78 - (f < 0.08 ? 60 : 0) + (b[i] - 0.5) * 26 - smooth(0.5, 0.9, a[i]) * 34; p[0] = p[1] = p[2] = v; }); }),
  wood: () => memo('tWood', () => { const a = N.a(), b = N.b(), r = rng(9), t = Array.from({ length: 8 }, () => r()); return pixels(256, (x, y, _i, p) => { const pl = x >> 5, bx = x & 31, i = (((y * 2 + pl * 97) & 511) >> 2) * 512 + ((x * 6) & 511), g = b[i], v = (172 + t[pl] * 54 + (g - 0.5) * 78 - smooth(0.6, 0.9, a[((y * 2) & 511) * 512 + x * 2]) * 26) * (bx < 1 || bx > 30 ? 0.5 : bx < 3 ? 1.08 : 1); p[0] = v; p[1] = v * 0.985; p[2] = v * 0.96; }); }),
  asphalt: () => memo('tAsph', () => { const a = N.a(), b = N.b(), r = rng(31); return pixels(512, (_x, _y, i, p) => { const v = 176 + (b[i] - 0.5) * 80 + (r() - 0.5) * 34 - smooth(0.45, 0.85, a[i]) * 48; p[0] = v; p[1] = v; p[2] = v; }); }),
  dirt: () => memo('tDirt', () => { const a = N.a(), b = N.b(), r = rng(33); return pixels(512, (_x, _y, i, p) => { const v = 186 + (a[i] - 0.5) * 80 + (b[i] - 0.5) * 60 + (r() > 0.985 ? 36 : 0); p[0] = v; p[1] = v * 0.98; p[2] = v * 0.95; }); }),
  snow: () => memo('tSnow', () => { const a = N.a(), b = N.b(), r = rng(35); return pixels(512, (_x, _y, i, p) => { const v = 232 + (a[i] - 0.5) * 34 + (b[i] - 0.5) * 16, sp = r() > 0.993 ? 60 : 0; p[0] = v - 3 + sp; p[1] = v + sp; p[2] = v + 4 + sp; }); }),
  /** Surface detail for floors. R grain, G wear noise, B cracks, A height. */
  detail: () => memo('tDetail', () => { const a = N.a(), b = N.b(), r = rng(77); const C = 5, cs = 512 / C, px = new Float32Array(C * C), py = new Float32Array(C * C), cf = new Float32Array(256 * 256); for (let k = 0; k < C * C; k++) { px[k] = r(); py[k] = r(); }
    for (let y = 0, q = 0; y < 256; y++) for (let x = 0; x < 256; x++, q++) { const X = x * 2, Y = y * 2, i = Y * 512 + X, wx = X + (a[i] - 0.5) * 60 + (b[i] - 0.5) * 9 + 512, wy = Y + (a[((Y + 256) & 511) * 512 + X] - 0.5) * 60 + (b[((Y + 99) & 511) * 512 + X] - 0.5) * 9 + 512, gx = Math.floor(wx / cs), gy = Math.floor(wy / cs); let d1 = 1e9, d2 = 1e9;
      for (let v = gy - 1; v <= gy + 1; v++) for (let u = gx - 1; u <= gx + 1; u++) { const k = (v % C) * C + (u % C), dx = wx - (u + px[k]) * cs, dy = wy - (v + py[k]) * cs, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } cf[q] = 1 - smooth(0, 3.4, Math.sqrt(d2) - Math.sqrt(d1)); }
    return pixels(512, (x, y, i, p) => { const q = (y >> 1) * 256 + (x >> 1), qx = (y >> 1) * 256 + (((x >> 1) + (x & 1)) & 255), cr = (cf[q] + cf[qx]) * 0.5; p[0] = 128 + (b[i] - 0.5) * 190 + (r() - 0.5) * 70; p[1] = (a[((y + 77) & 511) * 512 + ((x + 31) & 511)] * 0.55 + b[((y + 177) & 511) * 512 + ((x + 131) & 511)] * 0.45) * 255; p[2] = cr * 255 * smooth(0.35, 0.6, a[((y + 300) & 511) * 512 + x]); p[3] = b[i] * 255; }, { srgb: false }); }),
  detailN: () => memo('tDetailN', () => { const b = N.b(), a = N.a(), r = rng(3), g = new Float32Array(512 * 512); for (let i = 0; i < g.length; i++) g[i] = b[i] * 2.2 + a[i] * 1.2 + r() * 0.55; return pixels(512, (x, y, _i, p) => { const h = (u: number, v: number) => g[((y + v) & 511) * 512 + ((x + u) & 511)]; p[0] = 128 + (h(-1, 0) - h(1, 0)) * 96; p[1] = 128 + (h(0, -1) - h(0, 1)) * 96; p[2] = 255; p[3] = a[y * 512 + x] * 255; }, { srgb: false }); }),
  /** Chain link: one repeat holds 2x2 diamonds. */
  chain: () => memo('tChain', () => { const S = 256, [c, g] = canvas(S, S); g.lineCap = 'round';
    const wire = (dx: number, dy: number) => { for (let k = -1; k < 4; k++) { const o = k * (S / 2); const line = (w: number, st: string, off = 0) => { g.strokeStyle = st; g.lineWidth = w; g.beginPath(); if (dx > 0) { g.moveTo(o - 20 + off, -20); g.lineTo(o + S + 20 + off, S + 20); g.moveTo(o - S - 20 + off, -20); g.lineTo(o + 20 + off, S + 20); } else { g.moveTo(o + 20 + off, -20); g.lineTo(o - S - 20 + off, S + 20); } g.stroke(); }; line(9, 'rgba(70,72,80,1)'); line(6.4, 'rgba(176,180,186,1)'); line(2.6, 'rgba(250,252,255,1)', -1); } void dy; };
    wire(1, 1); wire(-1, 1); const t = texOf(c, { repeat: true, aniso: 16 }); return t; }),
};

/** Shelf packer that draws signs, windows, posters and so on into one canvas. uv = [u0, v0, u1, v1] with v up. */
export type UV = [number, number, number, number];
export class Atlas {
  c: HTMLCanvasElement; g: Ctx; private x = 2; private y = 2; private row = 0; private named = new Map<string, UV>();
  constructor(readonly w = 2048, readonly h = 2048) { [this.c, this.g] = canvas(w, h); }
  add(name: string, w: number, h: number, draw: (g: Ctx, w: number, h: number) => void): UV {
    const had = this.named.get(name); if (had) return had;
    if (this.x + w + 2 > this.w) { this.x = 2; this.y += this.row + 4; this.row = 0; } if (this.y + h + 2 > this.h) console.warn('atlas full at', name);
    const g = this.g; g.save(); g.translate(this.x, this.y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore();
    const e = 0.75, uv: UV = [(this.x + e) / this.w, 1 - (this.y + h - e) / this.h, (this.x + w - e) / this.w, 1 - (this.y + e) / this.h];
    this.x += w + 4; this.row = Math.max(this.row, h); this.named.set(name, uv); return uv;
  }
  get(name: string): UV { const u = this.named.get(name); if (!u) throw new Error('no atlas entry ' + name); return u; }
  get used() { return (this.y + this.row) / this.h; }
  texture() { return texOf(this.c, { aniso: 8 }); }
}

export const FONT = { impact: 'Impact, "Arial Narrow Bold", "Arial Black", sans-serif', black: '"Arial Black", Impact, sans-serif', script: '"Segoe Script", "Brush Script MT", "Comic Sans MS", cursive', round: '"Arial Rounded MT Bold", "Trebuchet MS", "Segoe UI", sans-serif' };
/** Fills text scaled to fit a box, centred. */
export function fitText(g: Ctx, s: string, x: number, y: number, w: number, h: number, font: string, stroke?: { c: string; w: number }, style = '') {
  g.save(); g.font = `${style} 100px ${font}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = g.measureText(s), th = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, tw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const k = Math.min(w / tw, h / th); g.translate(x, y); g.scale(k, k); const ox = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, oy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  if (stroke) { g.lineJoin = 'round'; g.strokeStyle = stroke.c; g.lineWidth = stroke.w / k; g.strokeText(s, ox, oy); } g.fillText(s, ox, oy); g.restore();
}
/** Text on an arc. a0 = centre angle (radians, 0 = right, canvas down positive); inside = letters read from inside the ring. */
export function arcText(g: Ctx, s: string, cx: number, cy: number, r: number, a0: number, size: number, font: string, spacing = 1, bottom = false) {
  g.save(); g.font = `${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const ws = [...s].map(c => g.measureText(c).width * spacing), tot = ws.reduce((a, b) => a + b, 0); let a = a0 + (bottom ? 1 : -1) * (tot / r / 2);
  [...s].forEach((c, i) => { const h = ws[i] / r / 2; a += bottom ? -h : h; g.save(); g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.rotate(a + (bottom ? -Math.PI / 2 : Math.PI / 2)); g.fillText(c, 0, 0); g.restore(); a += bottom ? -h : h; }); g.restore();
}
