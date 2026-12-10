import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained .html file to text or email. No service worker in this build.
export default defineConfig({
  base: './',
  plugins: [preact(), viteSingleFile()],
  define: { 'import.meta.env.VITE_SINGLE_FILE': JSON.stringify('1') },
  build: { outDir: 'dist-single', emptyOutDir: true },
});
