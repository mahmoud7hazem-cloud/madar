import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const BUILD_STAMP = Date.now().toString(36);

const PROD_CSP =
  "default-src 'self'; script-src 'self'; object-src 'none'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; base-uri 'self'; form-action 'self' https://github.com;";

function madarProductionHardening(): Plugin {
  return {
    name: 'madar-production-hardening',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta name="color-scheme" content="light dark" />',
        `<meta name="color-scheme" content="light dark" />\n    <meta http-equiv="Content-Security-Policy" content="${PROD_CSP}" />`,
      );
    },
    closeBundle() {
      const swPath = path.resolve(process.cwd(), 'dist', 'sw.js');
      if (fs.existsSync(swPath)) {
        const src = fs.readFileSync(swPath, 'utf8');
        fs.writeFileSync(swPath, src.replace('__MADAR_CACHE_VERSION__', `madar-guide-${BUILD_STAMP}`), 'utf8');
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), madarProductionHardening()],
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          leaflet: ['leaflet'],
          icons: ['lucide-react'],
        },
      },
    },
  },
});
