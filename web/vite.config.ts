import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backendUrl = process.env.BACKEND_URL ?? env.BACKEND_URL ?? 'http://localhost:8080';
  return {
    plugins: [react()],
    server: {
      proxy: {
        '^/admin/reviews(?:[/?]|$)': backendUrl,
        '/auth': backendUrl,
        '/me': backendUrl,
        '/health': backendUrl,
        '/minors': backendUrl,
        '/reviews': backendUrl,
      },
    },
  };
});
