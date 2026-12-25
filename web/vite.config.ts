import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    // 배포하면 화면과 API가 같은 도메인이다. 개발할 때도 그렇게 보이게 한다
    proxy: {
      '/api': process.env.API_URL ?? 'http://127.0.0.1:3000',
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
