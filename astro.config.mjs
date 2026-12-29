import { defineConfig } from 'astro/config';

export default defineConfig({
  trailingSlash: 'never',
  devToolbar: { enabled: false },
  vite: {
    // The project has no symlinks; avoid Vite's Windows `net use` probe.
    resolve: { preserveSymlinks: true },
    build: { chunkSizeWarningLimit: 1000 },
  },
});
