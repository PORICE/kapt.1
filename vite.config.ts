import {developerTools} from './scripts/developer-tools'
import {quickLogin} from './scripts/quick-login'
import {localPreview} from './scripts/local-preview'
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const scanAssets = [
  '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
  'tesseract.js/dist/worker.min.js',
  'tesseract.js-core/tesseract-core-lstm.wasm.js',
].map(asset => ({
  fileName: 'ocr/' + path.basename(asset),
  source: path.resolve(__dirname, 'node_modules', asset),
}))

export default defineConfig(() => {
  return {
    plugins: [
      developerTools(),
      localPreview(),
      quickLogin(),
      react(),
      tailwindcss(),
      // Tesseract requests the exact filename on demand. Keep scans on this device.
      {
        name: 'sales-card-language',
        configureServer(server) {
          for (const {fileName,source} of scanAssets) server.middlewares.use('/'+fileName, (_req, res) => {
            res.setHeader('Content-Type', fileName.endsWith('.js') ? 'application/javascript' : 'application/octet-stream')
            fs.createReadStream(source).pipe(res)
          })
        },
        generateBundle() {
          for (const {fileName,source} of scanAssets) this.emitFile({type:'asset', fileName, source:fs.readFileSync(source)})
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    server: {
      fs: {deny: ['.env','.env.*','*.{crt,pem}','**/.git/**','**/.secret.local']},
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
