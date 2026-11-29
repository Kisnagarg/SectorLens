import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'copy-manifest',
      async closeBundle() {
        const fs = await import('node:fs');
        const path = await import('node:path');
        fs.copyFileSync(
          path.resolve(__dirname, 'manifest.json'),
          path.resolve(__dirname, 'dist/manifest.json')
        );
        const iconsDir = path.resolve(__dirname, 'icons');
        const distIcons = path.resolve(__dirname, 'dist/icons');
        if (fs.existsSync(iconsDir)) {
          if (!fs.existsSync(distIcons)) fs.mkdirSync(distIcons, { recursive: true });
          fs.readdirSync(iconsDir).forEach((f: string) => {
            fs.copyFileSync(path.join(iconsDir, f), path.join(distIcons, f));
          });
        }
      },
    },
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'popup.html'),
        watchlists: resolve(__dirname, 'watchlists.html'),
        background: resolve(__dirname, 'src/background.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: '[name].js',
        assetFileNames: '[name].[ext]',
      },
    },
  },
});
