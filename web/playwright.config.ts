import { defineConfig } from '@playwright/test';

const API_PORT = 3987;
const WEB_PORT = 5987;

// 진짜 서버와 테스트용 DB로 돌린다. 먼저 docker compose up -d --wait
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://ewe:ewe@127.0.0.1:5433/ewe_test';
if (!new URL(TEST_DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error('테스트용 DB가 아니라서 멈춘다');
}

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    channel: 'chrome',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    permissions: ['clipboard-read', 'clipboard-write'],
  },
  webServer: [
    {
      command: 'npx prisma migrate deploy && npm run build && node dist/main',
      cwd: '../server',
      env: { DATABASE_URL: TEST_DATABASE_URL, PORT: String(API_PORT) },
      port: API_PORT,
    },
    {
      command: `npx vite --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      env: { API_URL: `http://127.0.0.1:${API_PORT}` },
      port: WEB_PORT,
    },
  ],
});
