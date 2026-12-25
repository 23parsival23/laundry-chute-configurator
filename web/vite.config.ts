import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const hasWasm = existsSync(resolve(__dirname, 'src/wasm/laundry_chute_wasm.js'));
const optionalExternal = hasWasm
  ? ['@tauri-apps/plugin-updater']
  : ['@tauri-apps/plugin-updater', '../wasm/laundry_chute_wasm.js'];

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'singlefile' ? [viteSingleFile()] : [],
  worker: {
    format: 'es',
    rollupOptions: {
      external: optionalExternal,
    },
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsInlineLimit: 4096,
    rollupOptions: {
      external: optionalExternal,
    },
  },
}));
