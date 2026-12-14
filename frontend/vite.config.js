import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxy = { '/api': { target: env.ORBIT_API_UPSTREAM || 'http://127.0.0.1:3000', changeOrigin: false } };
  return {
    plugins: [react(), tailwindcss()],
    build: { assetsInlineLimit: 0 },
    server: { port: 5173, strictPort: true, proxy },
    preview: { proxy }
  };
});
