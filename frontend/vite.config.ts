import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

/**
 * Serves the separate admin entry for `/admin` and `/admin/*` during
 * `vite` and `vite preview`. Production parity comes from the Firebase
 * Hosting rewrites in `firebase.json`.
 */
function adminEntry(): Plugin {
  const rewrite = (url?: string) => {
    if (url === '/admin' || url?.startsWith('/admin/')) return '/admin.html';
    return url;
  };
  const install = (server: { middlewares: { use: (fn: (req: { url?: string }, res: unknown, next: () => void) => void) => void } }) => {
    server.middlewares.use((req, _res, next) => {
      req.url = rewrite(req.url);
      next();
    });
  };
  return {
    name: 'admin-entry',
    configureServer: install,
    configurePreviewServer: install,
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), adminEntry()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          admin: path.resolve(__dirname, 'admin.html'),
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      // Proxy /api/* requests to the Express backend during development
      proxy: {
        '/api': {
          target: process.env.API_PROXY_TARGET || 'http://localhost:3001',
          changeOrigin: true,
        },
      },
    },
  };
});
