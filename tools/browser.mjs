// Browser for visual tests. Prefers an already running headless browser on CDP port 9333 (Windows Edge on the real
// GPU, see tools/README.md); otherwise launches Playwright's Chromium, which is software rendered under WSL.
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const root = path.join(os.homedir(), '.cache/ms-playwright');
  const dirs = fs.readdirSync(root).filter(d => /^chromium-\d+$/.test(d)).sort((a, b) => +b.split('-')[1] - +a.split('-')[1]);
  for (const d of dirs) for (const s of ['chrome-linux64/chrome', 'chrome-linux/chrome']) { const p = path.join(root, d, s); if (fs.existsSync(p)) return p; }
  throw new Error('no chromium found');
}
const CDP = process.env.CDP ?? 'http://127.0.0.1:9333', SLOTS = 3;
const lockName = i => path.join(os.tmpdir(), `daniels-hoops-browser-${i}.lock`);
const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
/** At most SLOTS test pages at once: more than that starves the GPU and makes every run slower. */
async function acquire() {
  for (const t0 = Date.now(); ; await new Promise(r => setTimeout(r, 150 + Math.random() * 200))) {
    for (let i = process.env.LEAD ? SLOTS : 0; i < (process.env.LEAD ? SLOTS + 2 : SLOTS); i++) {   // LEAD=1: one reserved slot for final validation
      const f = lockName(i);
      try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); const free = () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) fs.unlinkSync(f); } catch {} }; process.once('exit', free); return free; }
      catch { try { if (!alive(+fs.readFileSync(f, 'utf8'))) fs.unlinkSync(f); } catch {} }
    }
    if (Date.now() - t0 > 90000) throw new Error('no free browser slot after 90 s');
  }
}
for (const sig of ['SIGTERM', 'SIGINT']) process.once(sig, () => process.exit(143));
const listening = () => fetch(CDP + '/json/version', { signal: AbortSignal.timeout(8000) }).then(r => r.ok, () => false);

/** Returns { page, errors, close }. Always call close(). */
export async function open({ width = 1280, height = 720, dpr = 1 } = {}) {
  const free = await acquire(); let browser, launched = false;
  if (await listening()) browser = await chromium.connectOverCDP(CDP, { timeout: 30000 });
  else if (process.env.SOFTWARE === '1') { launched = true; browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] }); }
  else { free(); throw new Error('No GPU browser on ' + CDP + ' (see tools/README.md). Set SOFTWARE=1 to accept slow software rendering.'); }
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => { errors.push(String(e.stack || e)); console.error('[pageerror]', e.stack || e.message); });
  page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.location()?.url ?? '')) { errors.push(m.text()); console.error('[console]', m.text()); } });
  return { page, ctx, errors, software: launched, close: async () => { await ctx.close().catch(() => {}); await browser.close().catch(() => {}); free(); } };
}
export const BASE = process.env.BASE ?? 'http://localhost:5173/';
