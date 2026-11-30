import { build } from 'esbuild';
import { unlinkSync } from 'fs';
import { resolve } from 'path';

const tempFile = resolve('tests', '.card-test-bundle.mjs');

await build({
  entryPoints: ['tests/visiting-card.test.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  external: ['react', 'react-dom/server', 'lucide-react'],
  alias: {
    qrcode: './node_modules/qrcode/lib/browser.js',
  },
  outfile: tempFile,
});

try {
  await import(`file://${tempFile}`);
} finally {
  try {
    unlinkSync(tempFile);
  } catch (e) {}
}
