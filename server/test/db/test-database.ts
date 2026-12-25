import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../src/prisma/prisma.service.js';

/** 테스트가 데이터를 비우므로 이름이 _test로 끝나는 DB만 허락한다. */
export function assertTestDatabase(name: string) {
  if (!name.endsWith('_test')) {
    throw new Error(`테스트용 DB가 아니라서 멈춘다: ${name || '(이름 없음)'}`);
  }
}

export function getTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error('TEST_DATABASE_URL이 없다. .env.example을 .env로 복사한다');
  }
  assertTestDatabase(new URL(url).pathname.slice(1));
  return url;
}

export function createTestPrisma(): PrismaService {
  // ConfigService는 환경 변수를 먼저 읽는다
  process.env.DATABASE_URL = getTestDatabaseUrl();
  return new PrismaService(new ConfigService());
}

export async function resetDatabase(prisma: PrismaService) {
  // 주소가 아니라 실제로 연결된 DB의 이름을 본다
  const [{ name }] = await prisma.$queryRaw<
    { name: string }[]
  >`SELECT current_database()::text AS name`;
  assertTestDatabase(name);
  // 몇 줄 안 되는 표는 TRUNCATE보다 DELETE가 훨씬 빠르다
  await prisma.$transaction([
    prisma.play.deleteMany(),
    prisma.knit.deleteMany(),
    prisma.shear.deleteMany(),
    prisma.wash.deleteMany(),
    prisma.checkin.deleteMany(),
    prisma.sheep.deleteMany(),
    prisma.room.deleteMany(),
  ]);
}
