// Shared 2D art: the family crest, basketballs, pattern bands and small icons for murals, signs and walls.
import { FONT, arcText, fitText, type Ctx } from './tex';

export interface CrestPal { disc: string; disc2: string; ring: string; ring2: string; line: string; ball: string; ballDark: string; seam: string; crown: string; crownDark: string; gem: string; ribbon: string; ribbonDark: string; text: string; outline: string; arc: string }
const at = (g: Ctx, x: number, y: number, r: number, s: number, f: () => void) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); f(); g.restore(); };

/** Basketball of radius 100 at the origin. */
export function ballIcon(g: Ctx, base: string, dark: string, seam: string, lw = 6) {
  g.save(); g.beginPath(); g.arc(0, 0, 100, 0, 7); g.clip(); g.fillStyle = base; g.fillRect(-100, -100, 200, 200); g.fillStyle = dark; g.beginPath(); g.arc(-26, -30, 118, 0, 7); g.rect(110, -110, -220, 220); g.fill('evenodd');
  g.strokeStyle = seam; g.lineWidth = lw; g.beginPath(); g.moveTo(-100, 0); g.lineTo(100, 0); g.moveTo(0, -100); g.lineTo(0, 100); g.stroke(); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 118, 0, 78, 104, 0, 0, 7); g.stroke(); } g.restore();
  g.strokeStyle = seam; g.lineWidth = lw; g.beginPath(); g.arc(0, 0, 100 - lw / 2, 0, 7); g.stroke();
}
/** Crown about 200 wide, base on y = 0. */
export function crownIcon(g: Ctx, c: string, dark: string, gem: string, outline: string) {
  const p = () => { g.beginPath(); g.moveTo(-88, 0); g.lineTo(-104, -86); g.lineTo(-54, -44); g.lineTo(0, -122); g.lineTo(54, -44); g.lineTo(104, -86); g.lineTo(88, 0); g.quadraticCurveTo(0, 20, -88, 0); g.closePath(); };
  g.lineJoin = 'round'; g.strokeStyle = outline; g.lineWidth = 18; p(); g.stroke(); g.fillStyle = c; p(); g.fill(); g.save(); p(); g.clip(); g.fillStyle = dark; g.beginPath(); g.moveTo(0, -122); g.lineTo(54, -44); g.lineTo(104, -86); g.lineTo(88, 30); g.lineTo(0, 30); g.fill(); g.fillStyle = c; g.globalAlpha = 0.55; g.fillRect(0, -30, 110, 60); g.globalAlpha = 1; g.fillStyle = outline; g.globalAlpha = 0.35; g.fillRect(-120, -30, 240, 6); g.globalAlpha = 1; g.restore();
  for (const [x, y, r] of [[-104, -92, 13], [0, -130, 15], [104, -92, 13]]) { g.fillStyle = outline; g.beginPath(); g.arc(x, y, r + 7, 0, 7); g.fill(); g.fillStyle = gem; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillStyle = gem; for (const x of [-52, 0, 52]) { g.beginPath(); g.ellipse(x, -10, x ? 9 : 13, x ? 9 : 11, 0, 0, 7); g.fill(); }
}
export function star(g: Ctx, x: number, y: number, r: number, rot = 0, n = 5, k = 0.45) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot - Math.PI / 2 + (i * Math.PI) / n, q = i & 1 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }

/** The Daniels crest, radius R metres, reads from +Z. */
export function crest(g: Ctx, x: number, y: number, R: number, p: CrestPal, o: { top?: string; bottom?: string; band?: 'triangles' | 'none' } = {}) {
  at(g, x, y, 0, R / 200, () => {
    const disc = (r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
    disc(200, p.line); disc(193, p.ring); if (o.band !== 'none') { const n = 40; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, h = Math.PI / n; g.fillStyle = p.ring2; g.beginPath(); g.moveTo(Math.cos(a - h) * 193, Math.sin(a - h) * 193); g.lineTo(Math.cos(a) * 171, Math.sin(a) * 171); g.lineTo(Math.cos(a + h) * 193, Math.sin(a + h) * 193); g.closePath(); g.fill(); } }
    disc(170, p.line); disc(164, p.disc); g.save(); g.beginPath(); g.arc(0, 0, 164, 0, 7); g.clip(); g.fillStyle = p.disc2; for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; g.beginPath(); g.moveTo(0, -6); g.arc(0, -6, 190, a, a + Math.PI / 20); g.closePath(); g.fill(); } g.restore();
    g.fillStyle = p.arc; const tw = (o.top ?? 'FAMILY|FIRST').split('|'); if (tw.length > 1) { arcText(g, tw[0], 0, 0, 138, -Math.PI / 2 - 0.98, 32, FONT.impact, 1.1); arcText(g, tw[1], 0, 0, 138, -Math.PI / 2 + 0.98, 32, FONT.impact, 1.1); } else arcText(g, tw[0], 0, 0, 139, -Math.PI / 2, 34, FONT.impact, 1.12); arcText(g, o.bottom ?? 'ONE CREW', 0, 0, 139, Math.PI / 2, 29, FONT.impact, 1.14, true);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const a = Math.PI / 2 + s * (0.72 + i * 0.17), r = 139; star(g, Math.cos(a) * r, Math.sin(a) * r, 8.5, a - Math.PI / 2); }   // ten stars, one each
    at(g, 0, -10, -0.12, 0.86, () => { g.fillStyle = p.outline; g.beginPath(); g.arc(0, 0, 108, 0, 7); g.fill(); ballIcon(g, p.ball, p.ballDark, p.seam, 6); });
    at(g, -5, -76, -0.1, 0.64, () => crownIcon(g, p.crown, p.crownDark, p.gem, p.outline));
    // ribbon
    const y0 = 34, h = 58; g.lineJoin = 'round'; for (const s of [-1, 1]) { g.fillStyle = p.outline; g.beginPath(); g.moveTo(s * 128, y0 + 10); g.lineTo(s * 226, y0 + 16); g.lineTo(s * 204, y0 + 48); g.lineTo(s * 226, y0 + 82); g.lineTo(s * 128, y0 + 74); g.closePath(); g.lineWidth = 10; g.strokeStyle = p.outline; g.stroke(); g.fillStyle = p.ribbonDark; g.fill(); }
    const rib = () => { g.beginPath(); g.moveTo(-172, y0 - 2); g.quadraticCurveTo(0, y0 - 18, 172, y0 - 2); g.lineTo(172, y0 + h + 4); g.quadraticCurveTo(0, y0 + h - 12, -172, y0 + h + 4); g.closePath(); }; rib(); g.strokeStyle = p.outline; g.lineWidth = 11; g.stroke(); g.fillStyle = p.ribbon; g.fill();
    g.fillStyle = p.text; fitText(g, 'DANIELS', 0, y0 + h / 2 - 7, 306, 45, FONT.impact, { c: p.outline, w: 7 });
  });
}
/** Diamond and zigzag border inspired by woven cloth. x0..x1 along x, centred on y. */
export function clothBand(g: Ctx, x0: number, x1: number, y: number, h: number, cols: string[], unit = 0.62) {
  const n = Math.round((x1 - x0) / unit), u = (x1 - x0) / n; g.fillStyle = cols[0]; g.fillRect(x0, y - h / 2, x1 - x0, h);
  for (let i = 0; i < n; i++) { const cx = x0 + (i + 0.5) * u; const dia = (k: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx - (u / 2) * k, y); g.lineTo(cx, y - (h / 2) * k); g.lineTo(cx + (u / 2) * k, y); g.lineTo(cx, y + (h / 2) * k); g.closePath(); g.fill(); }; dia(0.98, cols[1 + (i % 2)]); dia(0.62, cols[0]); dia(0.34, cols[3 % cols.length]); }
}
export function flameIcon(g: Ctx, a: string, b: string) { const f = (s: number, c: string) => { g.save(); g.scale(s, s); g.fillStyle = c; g.beginPath(); g.moveTo(0, 60); g.bezierCurveTo(-52, 58, -58, 8, -30, -18); g.bezierCurveTo(-28, 4, -14, 6, -12, -6); g.bezierCurveTo(-16, -40, 0, -52, 10, -72); g.bezierCurveTo(12, -42, 50, -26, 46, 14); g.bezierCurveTo(44, 46, 24, 60, 0, 60); g.fill(); g.restore(); }; f(1, a); g.translate(0, 18); f(0.62, b); }
