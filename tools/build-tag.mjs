// Rebuilds any tagged version from git, without touching your working copy:  npm run build:tag -- v1.0.0
// The result is releases/daniels-hoops-v1.0.0.html (git-ignored). Without a version it lists the tags.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 }).trim(), root = git('rev-parse', '--show-toplevel'); let tag = process.argv[2];
if (!tag) { console.log(git('tag', '-n', '--sort=-v:refname', '-l', 'v*') || 'No versions tagged yet.'); process.exit(0); }
if (/^\d/.test(tag)) tag = 'v' + tag;
try { git('rev-parse', '-q', '--verify', `refs/tags/${tag}`); } catch { console.error(`There is no version ${tag}. Known: ${git('tag', '-l', 'v*').split('\n').join(', ') || 'none'}`); process.exit(1); }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daniels-hoops-')), run = (c, a) => execFileSync(c, a, { cwd: dir, stdio: 'inherit' });
try {
  const tar = path.join(dir, 'src.tar'); execFileSync('git', ['archive', '-o', tar, tag], { cwd: root }); run('tar', ['-xf', 'src.tar']); fs.unlinkSync(tar);
  // the same locked packages are installed here already? then use them, otherwise fetch the exact ones of that version
  const packages = f => { try { const l = JSON.parse(fs.readFileSync(f, 'utf8')).packages; delete l['']; return JSON.stringify(l); } catch { return null; } }, here = path.join(root, 'node_modules');
  if (fs.existsSync(here) && packages(path.join(root, 'package-lock.json')) === packages(path.join(dir, 'package-lock.json'))) fs.symlinkSync(here, path.join(dir, 'node_modules')); else run('npm', ['ci', '--no-audit', '--no-fund']);
  run('npx', ['vite', 'build']); const out = path.join(root, 'releases', `daniels-hoops-${tag}.html`); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.copyFileSync(path.join(dir, 'dist', 'index.html'), out); console.log(`\n${tag} is ready: ${path.relative(process.cwd(), out)}`);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
