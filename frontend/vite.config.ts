import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const projectDir = fileURLToPath(new URL('.', import.meta.url));

// Bakes the API origin into dist/_redirects at build time so no deployment
// hostname is committed, and keeps same-origin builds free of proxy rules.
function redirectsPlugin(): Plugin {
  return {
    name: 'qrstudio-redirects',
    apply: 'build',
    closeBundle() {
      const origin = (process.env.VITE_API_BASE || '').trim().replace(/\/+$/, '');
      const templatePath = path.resolve(projectDir, 'public/_redirects');
      if (!fs.existsSync(templatePath)) return;
      const output = fs
        .readFileSync(templatePath, 'utf8')
        .split('\n')
        .filter((line) => line.trim() !== '' && !line.trim().startsWith('#'))
        .filter((line) => !(line.includes('__API_ORIGIN__') && !origin))
        .map((line) => line.replaceAll('__API_ORIGIN__', origin))
        .join('\n');
      fs.writeFileSync(path.resolve(projectDir, 'dist/_redirects'), output + '\n');
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), redirectsPlugin()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/q': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
});
