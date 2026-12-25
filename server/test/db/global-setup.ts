import { execSync } from 'node:child_process';
import { getTestDatabaseUrl } from './test-database.js';

export default function setup() {
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: getTestDatabaseUrl() },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}
