import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  clearScreen: false,
  plugins: [
    react(),
    {
      name: 'bluebook-local-url',
      configureServer(server) {
        server.httpServer?.once('listening', () => {
          const address = server.httpServer?.address();
          if (address && typeof address !== 'string' && server.config.server.host === '127.0.0.1') {
            server.config.logger.info(`  ➜  BlueBook: http://localhost:${address.port}/`);
          }
        });
      },
    },
  ],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: true } },
  },
});
