import 'dotenv/config';
import { defineConfig } from 'vitest/config';

// 진짜 PostgreSQL(테스트용 DB)로 돌린다. 먼저 docker compose up -d --wait
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/db/**/*.db-spec.ts'],
    globalSetup: './test/db/global-setup.ts',
    // 모든 파일이 같은 DB를 비우고 쓴다
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
