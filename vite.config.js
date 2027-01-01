import { defineConfig } from 'vite';

const apiTarget = process.env.LMD_API_TARGET || 'http://localhost:3000';

export default defineConfig({
  server: {
    proxy: {
      '/api': apiTarget
    }
  },
  build: {
    rollupOptions: {
      input: {
        index: 'index.html',
        login: 'login.html',
        customer: 'customer.html',
        driver: 'driver.html',
        admin: 'admin.html'
      }
    }
  }
});
