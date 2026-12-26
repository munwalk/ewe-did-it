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
  workers: 2,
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
      // 켜 둔 개발 서버와 부딪히지 않게 빌드 폴더를 따로 쓴다
      command:
        'npx prisma migrate deploy && npx tsc -p tsconfig.build.json --incremental false --outDir dist-e2e && node dist-e2e/main',
      cwd: '../server',
      env: { DATABASE_URL: TEST_DATABASE_URL, PORT: String(API_PORT) },
      port: API_PORT,
      // 빌드가 느린 날에는 1분이 넘는다
      timeout: 180_000,
    },
    {
      command: `npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      env: { API_URL: `http://127.0.0.1:${API_PORT}` },
      port: WEB_PORT,
      timeout: 180_000,
    },
  ],
});
