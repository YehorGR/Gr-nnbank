import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The development server forwards API requests to Express on port 4000.
// The browser only talks to one local address, which avoids CORS problems.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:4000'
    }
  }
});
