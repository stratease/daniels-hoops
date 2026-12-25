import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The shipped game is ONE html file that runs from a double click (file://), so everything is inlined.
export default defineConfig(({ command }) => ({
  base: './',
  plugins: command === 'build' ? [viteSingleFile({ removeViteModuleLoader: true })] : [],
  server: { port: 5173, strictPort: true, hmr: false },
  build: { target: 'es2022', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 100_000 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
}) as any);
