import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

function copyStaticDirectoriesPlugin() {
  return {
    name: 'copy-static-directories',
    closeBundle() {
      const assetsSrc = resolve(__dirname, 'Assets');
      const assetsDest = resolve(__dirname, 'dist/Assets');
      if (existsSync(assetsSrc)) {
        cpSync(assetsSrc, assetsDest, { recursive: true });
      }

      const sectionsSrc = resolve(__dirname, 'Sections');
      const sectionsDest = resolve(__dirname, 'dist/Sections');
      if (existsSync(sectionsSrc)) {
        cpSync(sectionsSrc, sectionsDest, { recursive: true });
      }
    },
  };
}

export default defineConfig({
  base: '/',
  appType: 'spa',
  build: {
    outDir: 'dist',
    assetsDir: '_bundled',
    emptyOutDir: true,
  },
  plugins: [copyStaticDirectoriesPlugin()],
});
