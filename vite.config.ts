import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync } from 'node:fs';

/** One place for the version: package.json. It is shown in front of the game's name and must match the git tag of the build. */
const VERSION = 'v' + JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;

// The shipped game is ONE html file that runs from a double click (file://), so everything is inlined.
export default defineConfig(({ command }) => ({
  base: './',
  define: { __VERSION__: JSON.stringify(VERSION) },
  plugins: [{ name: 'title-version', transformIndexHtml: (h: string) => h.replace('<title>', `<title>${VERSION} `) }, ...(command === 'build' ? [viteSingleFile({ removeViteModuleLoader: true })] : [])],
  server: { port: 5173, strictPort: true, hmr: false },
  build: { target: 'es2022', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 100_000 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
}) as any);
