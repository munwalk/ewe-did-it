import { fromDbDate, toDbDate } from '../../src/prisma/db-date.js';
import {
  assertTestDatabase,
  createTestPrisma,
  resetDatabase,
} from './test-database.js';

const prisma = createTestPrisma();

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

it.each(['2026-12-31', '2027-01-01', '2028-02-29'])(
  '%s를 저장했다 읽어도 하루 밀리지 않는다',
  async (date) => {
    const room = await prisma.room.create({
      data: { code: 'test-room-code', name: '방' },
    });
    const sheep = await prisma.sheep.create({
      data: {
        roomId: room.id,
        nickname: '양',
        goal: '운동',
        tokenHash: 'hash',
        cleanOn: toDbDate(date),
        dueOn: toDbDate(date),
      },
    });

    const [row] = await prisma.$queryRaw<
      { clean_on: string }[]
    >`SELECT clean_on::text FROM sheep`;
    expect(row.clean_on).toBe(date);

    const found = await prisma.sheep.findUniqueOrThrow({
      where: { id: sheep.id },
    });
    expect(fromDbDate(found.cleanOn)).toBe(date);
  },
);

it('이름이 _test로 끝나지 않는 DB는 거부한다', () => {
  expect(() => assertTestDatabase('ewe_dev')).toThrow();
  expect(() => assertTestDatabase('')).toThrow();
});
