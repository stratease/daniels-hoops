// Renders every character's menu portrait from the current 3D models into src/game/portraits.baked.ts.
// Run with the dev server up, after any change to heads, outfits or the showcase poses:  node tools/bake-portraits.mjs
import { open, BASE } from './browser.mjs'; import fs from 'node:fs';
const F = 'src/game/portraits.baked.ts', head = "// Written by tools/bake-portraits.mjs. Head shots of the 3D models so the menus never wait for them. Empty = render at run time.\n";
const { page, close } = await open({ width: 640, height: 360 });
try {
  await page.goto(BASE + '#lab', { waitUntil: 'commit' }); await page.waitForFunction('window.ready', null, { timeout: 90000 });
  const all = await page.evaluate(async () => { const g = window.game, out = {}; const ids = ['daddy', 'mommy', 'grandma', 'jeremiah', 'wealth', 'frednard', 'favour', 'bright', 'nathan', 'robert']; for (const o of ['signature', 'jersey', 'special']) for (const c of ids) out[c + '-' + o] = await g.portraits.get(c, o); return out; });
  fs.writeFileSync(F, head + 'export const BAKED: Record<string, string> = ' + JSON.stringify(all, null, 1) + ';\n'); console.log(Object.keys(all).length, 'portraits,', (JSON.stringify(all).length / 1024) | 0, 'KB');
} finally { await close(); }
