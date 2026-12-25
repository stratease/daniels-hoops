// One atlas canvas with every picture the poses need: phone and tablet screens (a few frames each) and the art of the holograms.
// Drawn once behind the loading screen; animation only ever moves UVs. 1024 x 1024: phones 128 x 256, tablet 256 x 180, hologram art below.
import * as THREE from 'three';
import type { ScreenId } from '../data/poses';
import { FONT, canvas, fitText, memo, texOf, type Ctx } from '../courts/tex';
import { ballIcon, crownIcon, star } from '../courts/art';

const S = 1024, PW = 128, PH = 256, TW = 256, TH = 180, TY = 512, HY = 696;
/** Frames per screen: cells in the atlas (0-15 phone, 16-19 tablet) and how many pictures per second. */
export const SCREENS: Record<ScreenId, { f: number[]; fps: number; once?: boolean }> = {
  off: { f: [0], fps: 1 }, edit: { f: [1, 2], fps: 4 }, post: { f: [3, 4, 5, 5, 4, 5], fps: 5, once: true }, camera: { f: [6, 7], fps: 2 }, views: { f: [8, 9, 10], fps: 3.2, once: true }, dead: { f: [11, 12], fps: 2.2 }, chart: { f: [13, 14], fps: 1.6 }, call: { f: [15], fps: 1 }, cartoon: { f: [16, 17, 18, 19], fps: 5 },
};
/** Atlas rectangle of a cell: u0, v0 (bottom), u1, v1 (top), half a texel in. */
export function cellUV(i: number, out: Float32Array | number[]) {
  const t = i >= 16, x = t ? (i - 16) * TW : (i % 8) * PW, y = t ? TY : Math.floor(i / 8) * PH, w = t ? TW : PW, h = t ? TH : PH, e = 1;
  out[0] = (x + e) / S; out[1] = 1 - (y + h - e) / S; out[2] = (x + w - e) / S; out[3] = 1 - (y + e) / S; return out;
}
/** Hologram art, pixels in the atlas: x, y, w, h. Ten digits then + - . % $ in one row; the words; four clip pictures; crown; scissors; thumb. */
export const ART = { glyph: [0, HY, 960, 72], forex: [0, HY + 76, 300, 64], edit: [304, HY + 76, 300, 64], clips: [0, HY + 144, 640, 90], crown: [644, HY + 80, 200, 150], cut: [850, HY + 80, 90, 90] } as const;
const GLYPHS = '0123456789+-.%$';

const poly = (g: Ctx, p: number[]) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); };
const rr = (g: Ctx, x: number, y: number, w: number, h: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const disc = (g: Ctx, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const heart = (g: Ctx, x: number, y: number, k: number, c: string) => { g.save(); g.translate(x, y); g.scale(k / 50, k / 50); g.fillStyle = c; g.beginPath(); g.moveTo(0, 46); g.bezierCurveTo(-86, -10, -44, -64, 0, -26); g.bezierCurveTo(44, -64, 86, -10, 0, 46); g.fill(); g.restore(); };
const text = (g: Ctx, s: string, x: number, y: number, w: number, h: number, c: string, f = FONT.black) => { g.fillStyle = c; fitText(g, s, x, y, w, h, f); };
/** Four little scenes: ball and hoop, a star, a crown, a rocket cup. Used as clips in the editor on the phone and in the hologram. */
function clip(g: Ctx, i: number, x: number, y: number, w: number, h: number) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const c = [['#ff7a2f', '#ffce54'], ['#7a3cff', '#ff5fb0'], ['#0fb5a6', '#a6f0c6'], ['#1f7cff', '#8fe0ff']][i], q = g.createLinearGradient(x, y, x + w * 0.4, y + h); q.addColorStop(0, c[0]); q.addColorStop(1, c[1]); g.fillStyle = q; g.fillRect(x, y, w, h);
  g.translate(x + w / 2, y + h / 2); const k = Math.min(w, h) / 100; g.scale(k, k);
  if (i === 0) { g.save(); g.scale(0.5, 0.5); g.translate(-18, -10); ballIcon(g, '#ff9a4a', '#e8742a', '#4a1c06', 8); g.restore(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.ellipse(26, 26, 24, 8, 0, 0, 7); g.stroke(); }
  else if (i === 1) { g.fillStyle = '#fff'; star(g, 0, 4, 36); } else if (i === 2) { g.translate(0, 30); g.scale(0.36, 0.36); crownIcon(g, '#ffd24a', '#e59f22', '#ff3b5c', '#6a3a08'); }
  else { g.fillStyle = '#fff'; poly(g, [-20, -20, 28, 4, -20, 28]); g.fill(); }
  g.restore();
}
function phone(i: number, g: Ctx, f: (g: Ctx) => void, bg: [string, string]) {
  g.save(); g.translate((i % 8) * PW, Math.floor(i / 8) * PH); g.beginPath(); g.rect(0, 0, PW, PH); g.clip(); const q = g.createLinearGradient(0, 0, 0, PH); q.addColorStop(0, bg[0]); q.addColorStop(1, bg[1]); g.fillStyle = q; g.fillRect(0, 0, PW, PH); f(g); g.restore();
}
/** The toddlers' show, our own: Mango Tango, a mango that sings with its star friends. */
function mango(i: number, g: Ctx) {
  g.save(); g.translate(i * TW, TY); g.beginPath(); g.rect(0, 0, TW, TH); g.clip(); const q = g.createLinearGradient(0, 0, 0, TH); q.addColorStop(0, '#3fb9ff'); q.addColorStop(1, '#c4f2ff'); g.fillStyle = q; g.fillRect(0, 0, TW, TH);
  g.save(); g.translate(128, 104); for (let k = 0; k < 12; k++) { g.rotate(Math.PI / 6); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 190, -0.12 + (i & 1) * 0.13, 0.13 + (i & 1) * 0.13); g.fill(); } g.restore();
  disc(g, 40, 230, 92, '#58c95a'); disc(g, 210, 236, 100, '#46b84e');
  const hop = [0, -13, 0, -13][i], tilt = [-0.13, 0, 0.13, 0][i], open = [0.35, 1, 0.55, 1][i];
  g.save(); g.translate(128, 100 + hop); g.rotate(tilt); g.lineCap = 'round'; g.strokeStyle = '#e07b16'; g.lineWidth = 9;       // arms up, dancing
  const up = i & 1 ? 1 : -1; g.beginPath(); g.moveTo(-46, 8); g.quadraticCurveTo(-70, 4, -78, -14 * up - 8); g.moveTo(46, 8); g.quadraticCurveTo(70, 4, 78, 14 * up - 8); g.stroke();
  g.fillStyle = '#ff9d1e'; g.beginPath(); g.ellipse(0, 6, 54, 60, 0.22, 0, 7); g.fill(); g.fillStyle = '#ffc93a'; g.beginPath(); g.ellipse(-7, 0, 44, 50, 0.22, 0, 7); g.fill(); g.fillStyle = 'rgba(255,90,60,.32)'; g.beginPath(); g.ellipse(26, 30, 24, 28, 0.4, 0, 7); g.fill();
  g.strokeStyle = '#7a4a1c'; g.lineWidth = 7; g.beginPath(); g.moveTo(4, -52); g.lineTo(10, -68); g.stroke(); g.fillStyle = '#35b34a'; g.beginPath(); g.ellipse(32, -68, 24, 10, -0.3, 0, 7); g.fill();
  for (const x of [-19, 19]) { disc(g, x, -10, 13, '#fff'); disc(g, x + 2, -8, 8, '#2a1608'); disc(g, x + 5, -12, 3, '#fff'); disc(g, x * 1.75, 12, 8, 'rgba(255,90,110,.55)'); }
  g.save(); g.translate(0, 11); g.scale(1, 0.55 + 0.6 * open); g.fillStyle = '#8c1f2c'; g.beginPath(); g.moveTo(-22, 0); g.quadraticCurveTo(0, 7, 22, 0); g.quadraticCurveTo(17, 28, 0, 28); g.quadraticCurveTo(-17, 28, -22, 0); g.fill(); g.fillStyle = '#ff7d8c'; g.beginPath(); g.ellipse(0, 22, 10, 6, 0, 0, 7); g.fill(); g.restore(); g.restore();
  for (const [x, y, r, c, k] of [[30, 38, 20, '#fff04a', 0], [226, 44, 22, '#ff8fd0', 1], [212, 142, 16, '#fff04a', 1], [36, 138, 17, '#b48cff', 0]] as const) { g.fillStyle = '#fff'; star(g, x, y, r + 4, (i + k) & 1 ? 0.25 : -0.2); g.fillStyle = c; star(g, x, y, r, (i + k) & 1 ? 0.25 : -0.2); disc(g, x - r * 0.24, y, 2, '#3a2410'); disc(g, x + r * 0.24, y, 2, '#3a2410'); }
  g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 4; for (const [x, y] of [[66, 24 + (i % 2) * 8], [188, 22 - (i % 2) * 8]]) { g.beginPath(); g.ellipse(x, y + 12, 7, 5, -0.4, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + 6, y + 11); g.lineTo(x + 6, y - 9); g.lineTo(x + 15, y - 5); g.stroke(); } g.restore();
}
/** Closing prices of the little phone chart, 0..1. */
const TREND = [0.2, 0.32, 0.26, 0.42, 0.36, 0.5, 0.62, 0.55, 0.74, 0.86];

export const poseAtlas = () => memo('pose-atlas', () => {
  const [c, g] = canvas(S, S); g.fillStyle = '#05070c'; g.fillRect(0, 0, S, HY); g.lineCap = g.lineJoin = 'round';
  phone(0, g, g => { g.save(); g.translate(64, 128); g.scale(0.4, 0.4); g.globalAlpha = 0.5; ballIcon(g, '#30384a', '#262d3c', '#11151e', 7); g.restore(); }, ['#141a26', '#070a10']);
  for (const i of [0, 1]) phone(1 + i, g, g => {                          // video editor: preview, tracks, a cut that opens
    clip(g, i, 6, 10, 116, 104); rr(g, 14, 18, 30, 14, 5, '#ff2e4d'); text(g, 'EDIT', 29, 25, 24, 9, '#fff'); rr(g, 6, 124, 116, 3, 1, '#4b5570'); const s = i * 10;
    clip(g, 0, 6, 136, 40 - s, 34); clip(g, 1, 48 + s * 0.4, 136, 38, 34); clip(g, 3, 88 + s * 0.8, 136, 40, 34); for (let k = 0; k < 19; k++) { const h = 6 + 20 * Math.abs(Math.sin(k * 1.7 + i)); rr(g, 7 + k * 6, 192 - h / 2, 4, h, 2, '#37e0a0'); }
    rr(g, 20, 212, 60, 14, 5, '#ffb52e'); rr(g, 86, 212, 34, 14, 5, '#a468ff'); g.fillStyle = '#fff'; g.fillRect(45 + i * 22, 122, 4, 112); poly(g, [38 + i * 22, 118, 56 + i * 22, 118, 47 + i * 22, 132]); g.fill(); }, ['#232a3d', '#10141f']);
  for (const i of [0, 1, 2]) phone(3 + i, g, g => {                       // POSTED: the tick lands, hearts and counters jump
    const k = [0.55, 1.12, 1][i]; if (i) for (const [x, y, r] of [[22, 60, 9], [108, 40, 12], [104, 132, 8], [18, 140, 11]]) heart(g, x, y, r, 'rgba(255,255,255,.7)'); disc(g, 64, 86, 46 * k, '#fff'); g.strokeStyle = '#12b45a'; g.lineWidth = 14 * k; g.beginPath(); g.moveTo(64 - 22 * k, 88); g.lineTo(64 - 6 * k, 88 + 17 * k); g.lineTo(64 + 24 * k, 88 - 18 * k); g.stroke();
    text(g, 'POSTED', 64, 158, 112, 26, '#fff'); heart(g, 28, 206, 15, '#ff2e5f'); text(g, ['12', '4.8K', '96K'][i], 82, 206, 70, 28, '#fff'); }, ['#1fd673', '#0a8f6a']);
  for (const i of [0, 1]) phone(6 + i, g, g => {                          // viewfinder: a happy ball in the frame, REC blinking
    g.save(); g.translate(64, 118); g.scale(0.62, 0.62); ballIcon(g, '#ff9a4a', '#e8742a', '#4a1c06', 6); g.restore(); for (const x of [-13, 13]) { disc(g, 64 + x, 110, 8, '#fff'); disc(g, 64 + x, 111, 4.5, '#20120a'); } g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(64, 120, 14, 0.35, 2.79); g.stroke();
    g.lineWidth = 5; for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.beginPath(); g.moveTo(64 - x * 52, 118 - y * 56); g.lineTo(64 - x * 52, 118 - y * 74); g.lineTo(64 - x * 34, 118 - y * 74); g.stroke(); }
    if (i) disc(g, 28, 22, 10, '#ff2338'); text(g, 'REC', 74, 22, 58, 20, '#fff'); disc(g, 64, 230, 20, '#fff'); disc(g, 64, 230, 14, '#ff2338'); }, ['#59c0ff', '#ffd9a8']);
  for (const i of [0, 1, 2]) phone(8 + i, g, g => {                       // views going up
    rr(g, 34, 26, 60, 42, 10, '#fff'); g.fillStyle = '#ff3d6e'; poly(g, [54, 34, 78, 47, 54, 60]); g.fill(); text(g, ['98K', '540K', '1M'][i], 64, 108, [84, 104, 100][i], [38, 40, 54][i], '#fff', FONT.impact); text(g, 'VIEWS', 64, 154, 88, 20, '#ffe7a6');
    for (let k = 0; k < 6; k++) { const h = (12 + k * k * 2.2) * [0.45, 0.75, 1.1][i]; rr(g, 12 + k * 18, 242 - h, 14, h, 3, k === 5 ? '#ffd23e' : 'rgba(255,255,255,.6)'); } }, ['#8a35ff', '#ff3d8a']);
  for (const i of [0, 1]) phone(11 + i, g, g => {                         // nothing left
    g.strokeStyle = i ? '#ff2b34' : '#7a1218'; g.lineWidth = 9; g.beginPath(); g.roundRect(18, 94, 82, 48, 10); g.stroke(); rr(g, 104, 108, 9, 20, 4, i ? '#ff2b34' : '#7a1218'); rr(g, 27, 103, 11, 30, 3, i ? '#ff2b34' : '#3a090c'); if (i) text(g, '0%', 64, 184, 56, 30, '#ff2b34'); }, ['#040404', '#000000']);
  for (const i of [0, 1]) phone(13 + i, g, g => {                         // candlesticks
    text(g, 'FOREX', 50, 22, 82, 20, '#fff'); g.strokeStyle = 'rgba(140,190,255,.2)'; g.lineWidth = 2; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(0, 56 + k * 34); g.lineTo(128, 56 + k * 34); g.stroke(); }
    const Y = (v: number) => 200 - v * 140; for (let k = 1; k < 10; k++) { const a = TREND[k - 1], b = k === 9 ? TREND[k] - (i ? 0 : 0.1) : TREND[k], up = b > a, x = 4 + (k - 1) * 13.4, col = up ? '#1ef08a' : '#ff3b52'; g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + 5, Y(Math.max(a, b) + 0.07)); g.lineTo(x + 5, Y(Math.min(a, b) - 0.07)); g.stroke(); rr(g, x, Y(Math.max(a, b)), 10.5, Math.max(4, Math.abs(Y(a) - Y(b))), 2, col); }
    rr(g, 6, 216, 56, 30, 7, '#12b45a'); text(g, 'BUY', 34, 231, 40, 15, '#fff'); rr(g, 66, 216, 56, 30, 7, i ? '#c51f36' : '#8f1628'); text(g, 'SELL', 94, 231, 42, 15, '#fff'); }, ['#0c1830', '#060b18']);
  phone(15, g, g => { disc(g, 64, 84, 40, 'rgba(255,255,255,.22)'); disc(g, 64, 72, 17, '#fff'); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(64, 114, 28, 17, 0, Math.PI, 0); g.fill(); text(g, 'BROKER', 64, 148, 96, 17, '#fff'); text(g, '00:42', 64, 172, 54, 14, '#bff5d8'); disc(g, 64, 218, 23, '#ff2b45'); g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(64, 230, 17, -2.5, -0.64); g.stroke(); }, ['#15756a', '#0a3340']);
  for (let i = 0; i < 4; i++) mango(i, g);
  // hologram art: white on nothing, tinted by the shader
  const cell = ART.glyph[2] / GLYPHS.length; [...GLYPHS].forEach((s, i) => { g.fillStyle = '#fff'; g.save(); g.font = `68px ${FONT.black}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(s).width, k = Math.min(1, (cell - 8) / w); g.translate((i + 0.5) * cell, HY + 38); g.scale(k, 1); g.fillText(s, 0, 0); g.restore(); });
  const mid = (r: readonly number[]) => [r[0] + r[2] / 2, r[1] + r[3] / 2] as const; { const [x, y] = mid(ART.forex); text(g, 'FOREX', x, y, 280, 50, '#fff'); } { const [x, y] = mid(ART.edit); text(g, 'EDIT', x, y, 280, 50, '#fff'); }
  for (let i = 0; i < 4; i++) clip(g, i, ART.clips[0] + i * 160, ART.clips[1], 160, 90);
  { const [x, y] = mid(ART.crown); g.save(); g.translate(x, y + 49); g.scale(0.75, 0.75); crownIcon(g, '#ffe07a', '#ffb52e', '#ff5f7e', '#fff3c4'); g.restore(); }
  { const [x, y] = mid(ART.cut); g.save(); g.translate(x, y); g.strokeStyle = '#fff'; g.lineWidth = 8; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-s * 14, -36); g.lineTo(s * 16, 16); g.stroke(); g.beginPath(); g.arc(s * 22, 27, 11, 0, 7); g.stroke(); } g.restore(); }
  const t = texOf(c, { aniso: 8 }); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
});
