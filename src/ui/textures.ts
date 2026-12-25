// Street textures made once at boot on small canvases and handed to CSS as custom properties.
export const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };

/** Dry brush swipe: bristles that start and stop raggedly. Used as an alpha mask. */
function brush(seed: number, w = 900, h = 170) {
  const r = rng(seed), [c, g] = canvas(w, h); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round';
  const pad = 14, n = 74;
  for (let i = 0; i < n; i++) {
    const v = i / (n - 1), y = pad + v * (h - pad * 2), edge = Math.pow(Math.abs(v - 0.5) * 2, 3);
    const x0 = 6 + r() * 26 + edge * r() * 70, x1 = w - 8 - r() * 46 - edge * r() * 130 - (r() < 0.2 ? r() * 90 : 0);
    g.lineWidth = 2 + r() * 2.6; g.globalAlpha = 0.86 + r() * 0.14; const wob = (r() - 0.5) * 7;
    g.beginPath(); g.moveTo(x0, y); g.quadraticCurveTo((x0 + x1) / 2, y + wob, x1, y + (r() - 0.5) * 4); g.stroke();
  }
  g.globalCompositeOperation = 'destination-out';           // paint runs dry towards the end of the swipe
  for (let i = 0; i < 90; i++) { const x = w * (0.45 + 0.55 * Math.sqrt(r())), y = pad + r() * (h - pad * 2), l = 20 + r() * 150; g.globalAlpha = 0.25 + r() * 0.6; g.lineWidth = 0.7 + r() * 1.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (r() - 0.5) * 3); g.stroke(); }
  return c.toDataURL();
}

/** Spray can burst: soft core, speckle ring, a few drips. Alpha mask. */
function splat(seed: number, s = 420, drips = 4) {
  const r = rng(seed), [c, g] = canvas(s, s); const cx = s / 2, cy = s * 0.44, R = s * 0.3;
  const grad = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.25); grad.addColorStop(0, 'rgba(255,255,255,.96)'); grad.addColorStop(0.62, 'rgba(255,255,255,.88)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.beginPath(); g.ellipse(cx, cy, R * 1.3, R * 1.12, 0, 0, 7); g.fill(); g.fillStyle = '#fff';
  for (let i = 0; i < 1500; i++) { const a = r() * 6.283, d = R * (0.75 + Math.pow(r(), 2.2) * 0.95), q = 0.5 + r() * r() * 2.6; g.globalAlpha = 0.35 + r() * 0.65; g.beginPath(); g.arc(cx + Math.cos(a) * d * 1.1, cy + Math.sin(a) * d, q, 0, 7); g.fill(); }
  g.globalAlpha = 0.92; g.strokeStyle = '#fff'; g.lineCap = 'round';
  for (let i = 0; i < drips; i++) { const x = cx + (r() - 0.5) * R * 1.5, y = cy + R * (0.45 + r() * 0.3), l = s * (0.1 + r() * 0.25); g.lineWidth = 3 + r() * 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, Math.min(s - 6, y + l)); g.stroke(); g.beginPath(); g.arc(x, Math.min(s - 6, y + l), g.lineWidth * 0.72, 0, 7); g.fill(); }
  return c.toDataURL();
}

/** Wheat-pasted paper: fibres, creases, damp stains. */
function paper(seed: number, s = 420) {
  const r = rng(seed), [c, g] = canvas(s, s); g.fillStyle = '#ece4d2'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 26; i++) { const x = r() * s, y = r() * s, q = 30 + r() * 110, gr = g.createRadialGradient(x, y, 0, x, y, q), d = r() < 0.5; gr.addColorStop(0, d ? 'rgba(120,96,60,.10)' : 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); }
  for (let i = 0; i < 13; i++) { // creases: a light edge beside a dark edge
    let x = r() * s, y = r() * s; const a = r() * 6.283, pts: [number, number][] = [[x, y]]; let b = a; for (let k = 0; k < 9; k++) { b += (r() - 0.5) * 0.7; x += Math.cos(b) * 26; y += Math.sin(b) * 26; pts.push([x, y]); }
    for (const [o, col] of [[0, 'rgba(70,52,30,.20)'], [1.6, 'rgba(255,255,255,.55)']] as const) { g.strokeStyle = col; g.lineWidth = 1.3; g.beginPath(); pts.forEach((p, k) => (k ? g.lineTo(p[0] + o, p[1] + o) : g.moveTo(p[0] + o, p[1] + o))); g.stroke(); }
  }
  const im = g.getImageData(0, 0, s, s), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 17; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0);
  return c.toDataURL('image/jpeg', 0.82);
}

/** Dark grime with scratches and specks, transparent elsewhere: tiled over flat colour so nothing looks like plain CSS. */
function grime(seed: number, s = 360) {
  const r = rng(seed), [c, g] = canvas(s, s);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.34})`; const q = r() * 1.7; g.fillRect(r() * s, r() * s, q, q); }
  for (let i = 0; i < 34; i++) { g.strokeStyle = r() < 0.5 ? `rgba(0,0,0,${0.08 + r() * 0.2})` : `rgba(255,255,255,${0.05 + r() * 0.13})`; g.lineWidth = 0.4 + r() * 1.1; const x = r() * s, y = r() * s, a = -0.3 + r() * 0.6, l = 14 + r() * 80; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  return c.toDataURL();
}

let made = false;
export function makeTextures() {
  if (made) return; made = true; const set = (k: string, v: string) => document.documentElement.style.setProperty(k, `url("${v}")`);
  set('--tx-brush', brush(7)); set('--tx-brush2', brush(31)); set('--tx-splat', splat(5)); set('--tx-splat2', splat(23, 420, 2)); set('--tx-paper', paper(11)); set('--tx-grime', grime(3));
}

/** Jagged clip-path for torn posters. `amp` in percent of the box. */
export function torn(seed: number, ampX = 0.9, ampY = 1.1, steps = 26): string {
  const r = rng(seed), p: string[] = [], a = (v: number) => v.toFixed(2) + '%';
  for (let i = 0; i <= steps; i++) p.push(`${a((i / steps) * 100)} ${a(r() * ampY)}`);
  for (let i = 1; i <= steps; i++) p.push(`${a(100 - r() * ampX)} ${a((i / steps) * 100)}`);
  for (let i = steps - 1; i >= 0; i--) p.push(`${a((i / steps) * 100)} ${a(100 - r() * ampY)}`);
  for (let i = steps - 1; i >= 1; i--) p.push(`${a(r() * ampX)} ${a((i / steps) * 100)}`);
  return `polygon(${p.join(',')})`;
}

// ---------- basketballs ----------
type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
function albedo(skin: string, x: number, y: number, z: number): { c: RGB; shine: number; seam: RGB; glow?: number } {
  const lon = Math.atan2(z, x), lat = Math.asin(Math.max(-1, Math.min(1, y)));
  if (skin === 'gold') { const n = noise(lon * 9, lat * 9); return { c: mix([232, 172, 44], [255, 214, 104], n), shine: 1.5, seam: [92, 56, 8] }; }
  if (skin === 'candy') { const s = Math.sin(lon * 5 + lat * 5.5); return { c: s > 0.28 ? [255, 88, 142] : s < -0.42 ? [128, 236, 214] : [255, 244, 246], shine: 1.15, seam: [180, 30, 84] }; }
  if (skin === 'galaxy') { const n = noise(lon * 2.2 + 4, lat * 2.6) * 0.6 + noise(lon * 5, lat * 5 + 9) * 0.4, st = hash(Math.floor(lon * 26), Math.floor(lat * 26)); const c = n > 0.5 ? mix([86, 34, 168], [236, 86, 196], (n - 0.5) * 2.6) : mix([12, 12, 48], [44, 40, 150], n * 2); return st > 0.968 ? { c: [255, 255, 255], shine: 0.8, seam: [150, 232, 255], glow: 0.7 } : { c, shine: 0.8, seam: [150, 232, 255], glow: 0.18 }; }
  if (skin === 'ankara') { const u = (lon / Math.PI) * 4, v = (lat / Math.PI) * 8, fu = u - Math.floor(u) - 0.5, fv = v - Math.floor(v) - 0.5, d = Math.hypot(fu, fv), a = Math.atan2(fv, fu), petal = 0.33 + 0.1 * Math.cos(a * 8);
    const c: RGB = d < 0.09 ? [255, 206, 40] : d < 0.16 ? [150, 20, 40] : d < petal ? (Math.cos(a * 8) > 0.1 ? [255, 128, 26] : [255, 206, 40]) : d < petal + 0.06 ? [250, 244, 226] : ((Math.floor(u) + Math.floor(v)) & 1 ? [16, 60, 140] : [10, 112, 122]); return { c, shine: 0.7, seam: [18, 14, 30] }; }
  const n = noise(lon * 30, lat * 30); return { c: mix([206, 88, 30], [232, 112, 44], n), shine: 0.55, seam: [38, 20, 14] };
}
/** Ray-cast ball on a canvas. Cheap enough to spin one at ~160 px in the closet. */
export function drawBall(c: HTMLCanvasElement, skin: string, rot = 0.6, tilt = 0.45) {
  const g = c.getContext('2d')!, S = c.width, im = g.createImageData(S, S), d = im.data, R = S / 2 - 1, cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
  const lx = -0.48, ly = 0.66, lz = 0.58;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = (i + 0.5 - S / 2) / R, y = (S / 2 - j - 0.5) / R, rr = x * x + y * y; if (rr > 1.03) continue;
    const z = Math.sqrt(Math.max(0, 1 - rr)), y1 = y * ct - z * st, z1 = y * st + z * ct, X = x * cr + z1 * sr, Z = -x * sr + z1 * cr, Y = y1;
    const a = albedo(skin, X, Y, Z), side = Math.abs(Math.acos(Math.min(1, Math.abs(X))) - 0.86);
    const seam = Math.min(Math.abs(Y), Math.abs(Z), side * 0.9), k = Math.min(1, Math.max(0, (seam - 0.018) / (2.2 / R))), col = mix(a.seam, a.c, k);
    const dif = Math.max(0, x * lx + y * ly + z * lz), hz = 2 * dif * z - lz, spec = Math.pow(Math.max(0, hz), 26) * a.shine, rim = Math.pow(1 - z, 3) * Math.max(0, x * 0.7 - y * 0.2 + 0.25), amb = 0.34 + 0.14 * y + (a.glow ?? 0), l = amb + dif * 0.86, q = (j * S + i) * 4;
    d[q] = col[0] * l + spec * 150 + rim * 70; d[q + 1] = col[1] * l + spec * 140 + rim * 120; d[q + 2] = col[2] * l + spec * 120 + rim * 190; d[q + 3] = 255 * Math.min(1, Math.max(0, (1 - Math.sqrt(rr)) * R + 0.5));
  }
  g.putImageData(im, 0, 0);
}
const ballCache = new Map<string, string>();
export function ballImage(skin: string, size = 160): string { const k = skin + size; let u = ballCache.get(k); if (!u) { const [c] = canvas(size, size); drawBall(c, skin); u = c.toDataURL(); ballCache.set(k, u); } return u; }
