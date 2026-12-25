import { fromDbDate, toDbDate } from '../../src/prisma/db-date.js';
import { addDays } from '../../src/sheep/seoul-date.js';
import { SheepService } from '../../src/sheep/sheep.service.js';
import { hashToken } from '../../src/sheep/token.js';
import { createTestPrisma, resetDatabase } from './test-database.js';

const today = '2027-01-03';
// 동시 요청은 순서가 매번 달라서 여러 번 되풀이한다
const ROUNDS = 30;

const prisma = createTestPrisma();
const service = new SheepService(prisma);

let serial = 0;

async function createRoom() {
  const room = await prisma.room.create({
    data: { code: `room-code-${serial++}`, name: '방' },
  });
  return room.id;
}

/** 밀린 날이 missedDays일인 양 */
async function createSheep(roomId: string, missedDays: number) {
  const n = serial++;
  const sheep = await prisma.sheep.create({
    data: {
      roomId,
      nickname: `양${n}`,
      goal: '운동',
      tokenHash: `hash-${n}`,
      cleanOn: toDbDate(today),
      dueOn: toDbDate(addDays(today, -missedDays)),
    },
  });
  return sheep.id;
}

async function dueOnOf(id: string) {
  const sheep = await prisma.sheep.findUniqueOrThrow({ where: { id } });
  return fromDbDate(sheep.dueOn);
}

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

describe('인증', () => {
  it('기록을 남기고 due_on을 내일로 바꾼다', async () => {
    const id = await createSheep(await createRoom(), 7);
    await service.checkin(id, today);
    expect(await dueOnOf(id)).toBe(addDays(today, 1));
    const [checkin] = await prisma.checkin.findMany();
    expect(checkin.sheepId).toBe(id);
    expect(fromDbDate(checkin.doneOn)).toBe(today);
  });

  it('같은 날 두 번 동시에 눌러도 기록은 하나다', async () => {
    const id = await createSheep(await createRoom(), 3);
    await Promise.all([service.checkin(id, today), service.checkin(id, today)]);
    await service.checkin(id, today);
    expect(await dueOnOf(id)).toBe(addDays(today, 1));
    expect(await prisma.checkin.count()).toBe(1);
  });

  it('다음 날 인증하면 기록이 새로 생긴다', async () => {
    const id = await createSheep(await createRoom(), 3);
    await service.checkin(id, today);
    await service.checkin(id, addDays(today, 1));
    expect(await dueOnOf(id)).toBe(addDays(today, 2));
    expect(await prisma.checkin.count()).toBe(2);
  });
});

describe('씻겨주기', () => {
  it('기록을 남기고 한 단계 깨끗해진다. 인증으로 치지 않는다', async () => {
    const roomId = await createRoom();
    const washerId = await createSheep(roomId, 0);
    const targetId = await createSheep(roomId, 7);

    const result = await service.wash({ washerId, targetId }, today);

    expect(result).toEqual({ ok: true, dueOn: addDays(today, -3) });
    expect(await dueOnOf(targetId)).toBe(addDays(today, -3));
    const [wash] = await prisma.wash.findMany();
    expect(wash).toMatchObject({ sheepId: targetId, washerId, seenAt: null });
    expect(fromDbDate(wash.washedOn)).toBe(today);
    expect(await prisma.checkin.count()).toBe(0);
  });

  it('씻겨서 뽀송해진 양은 "이미 씻었음"으로 알려준다', async () => {
    const roomId = await createRoom();
    const washerId = await createSheep(roomId, 0);
    const targetId = await createSheep(roomId, 1);

    await service.wash({ washerId, targetId }, today);

    expect(await dueOnOf(targetId)).toBe(today);
    expect(await service.wash({ washerId, targetId }, today)).toEqual({
      ok: false,
      reason: 'ALREADY_WASHED',
    });
  });

  it('주인이 인증할 때까지 다음 날에도, 다른 친구도 다시 씻길 수 없다', async () => {
    const roomId = await createRoom();
    const a = await createSheep(roomId, 0);
    const b = await createSheep(roomId, 0);
    const targetId = await createSheep(roomId, 7);
    await service.checkin(targetId, addDays(today, -10));
    await service.wash({ washerId: a, targetId }, today);

    for (const [washerId, days] of [
      [a, 1],
      [b, 1],
      [b, 30],
    ] as const) {
      expect(
        await service.wash({ washerId, targetId }, addDays(today, days)),
      ).toEqual({ ok: false, reason: 'ALREADY_WASHED' });
    }
    expect(await dueOnOf(targetId)).toBe(addDays(today, -3));
    expect(await prisma.wash.count()).toBe(1);
  });

  it.each([0, 1])(
    '씻긴 지 %i일 뒤에 주인이 인증하면 다시 더러워졌을 때 씻길 수 있다',
    async (days) => {
      const roomId = await createRoom();
      const washerId = await createSheep(roomId, 0);
      const targetId = await createSheep(roomId, 7);
      await service.wash({ washerId, targetId }, today);
      await service.checkin(targetId, addDays(today, days));

      const later = addDays(today, days + 8);
      expect(await service.wash({ washerId, targetId }, later)).toEqual({
        ok: true,
        dueOn: addDays(later, -3),
      });
    },
  );

  it('거절하면 아무것도 바꾸지 않는다', async () => {
    const roomId = await createRoom();
    const washerId = await createSheep(roomId, 3);
    const fluffyId = await createSheep(roomId, 0);
    const strangerId = await createSheep(await createRoom(), 3);
    const missingId = '00000000-0000-4000-8000-000000000000';

    const reasons = [];
    for (const targetId of [washerId, fluffyId, strangerId, missingId]) {
      const result = await service.wash({ washerId, targetId }, today);
      reasons.push(result.ok ? 'OK' : result.reason);
    }

    expect(reasons).toEqual([
      'OWN_SHEEP',
      'ALREADY_FLUFFY',
      'OTHER_ROOM',
      'SHEEP_NOT_FOUND',
    ]);
    expect(await prisma.wash.count()).toBe(0);
    expect(await dueOnOf(strangerId)).toBe(addDays(today, -3));
  });

  it('같은 양을 두 명이 동시에 씻기면 한 명만 성공한다', async () => {
    const roomId = await createRoom();
    const a = await createSheep(roomId, 0);
    const b = await createSheep(roomId, 0);
    for (let i = 0; i < ROUNDS; i++) {
      // 삐진 양은 한 번 씻겨도 뽀송해지지 않는다. 씻긴 기록이 두 번째를 막는다
      const targetId = await createSheep(roomId, 7);
      const results = await Promise.all([
        service.wash({ washerId: a, targetId }, today),
        service.wash({ washerId: b, targetId }, today),
      ]);
      expect(results).toContainEqual({ ok: true, dueOn: addDays(today, -3) });
      expect(results).toContainEqual({
        ok: false,
        reason: 'ALREADY_WASHED',
      });
      expect(await dueOnOf(targetId)).toBe(addDays(today, -3));
      expect(await prisma.wash.count({ where: { sheepId: targetId } })).toBe(1);
    }
  });

  it('씻기기와 인증이 동시에 들어와도 due_on은 내일이다', async () => {
    const roomId = await createRoom();
    const washerId = await createSheep(roomId, 0);
    for (let i = 0; i < ROUNDS; i++) {
      const targetId = await createSheep(roomId, 7);
      const wash = () => service.wash({ washerId, targetId }, today);
      const checkin = () => service.checkin(targetId, today);
      // 먼저 출발하는 쪽을 번갈아 바꾼다
      await Promise.all(i % 2 ? [wash(), checkin()] : [checkin(), wash()]);
      expect(await dueOnOf(targetId)).toBe(addDays(today, 1));
    }
  });

  it('서로 동시에 씻겨도 데드락 없이 둘 다 성공한다', async () => {
    const roomId = await createRoom();
    for (let i = 0; i < ROUNDS; i++) {
      const a = await createSheep(roomId, 7);
      const b = await createSheep(roomId, 7);
      const results = await Promise.all([
        service.wash({ washerId: a, targetId: b }, today),
        service.wash({ washerId: b, targetId: a }, today),
      ]);
      expect(results.map((result) => result.ok)).toEqual([true, true]);
      expect(await dueOnOf(a)).toBe(addDays(today, -3));
      expect(await dueOnOf(b)).toBe(addDays(today, -3));
    }
  });
});

describe('입장', () => {
  it('뽀송한 양이 생기고, 토큰은 해시만 저장한다', async () => {
    const roomId = await createRoom();
    const result = await service.join(
      roomId,
      { nickname: '선장', goal: '운동' },
      today,
    );
    if (!result.ok) throw new Error(result.reason);

    const sheep = await prisma.sheep.findUniqueOrThrow({
      where: { id: result.sheepId },
    });
    expect(sheep).toMatchObject({ roomId, nickname: '선장', goal: '운동' });
    expect(fromDbDate(sheep.dueOn)).toBe(addDays(today, 1));
    expect(sheep.tokenHash).toBe(hashToken(result.token));
    expect(JSON.stringify(sheep)).not.toContain(result.token);
  });

  it('같은 방에서 닉네임이 겹치면 거절하고, 다른 방이면 받는다', async () => {
    const input = { nickname: '선장', goal: '운동' };
    const roomId = await createRoom();
    await service.join(roomId, input, today);
    expect(await service.join(roomId, input, today)).toEqual({
      ok: false,
      reason: 'NICKNAME_TAKEN',
    });
    expect((await service.join(await createRoom(), input, today)).ok).toBe(
      true,
    );
  });

  it('없는 방에는 들어갈 수 없다', async () => {
    const roomId = '00000000-0000-4000-8000-000000000000';
    expect(
      await service.join(roomId, { nickname: '선장', goal: '운동' }, today),
    ).toEqual({ ok: false, reason: 'ROOM_NOT_FOUND' });
  });

  it('기다렸다 들어와도 created_at이 입장한 순서와 같다', async () => {
    // 들판의 자리는 created_at 순서로 정한다. 기다리기 전 시각이 남으면
    // 먼저 들어온 양의 자리가 뒤늦게 밀린다
    const roomId = await createRoom();
    let waiting!: ReturnType<typeof service.join>;
    let released!: Date;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM rooms WHERE id = ${roomId}::uuid FOR NO KEY UPDATE`;
      waiting = service.join(roomId, { nickname: '늦게', goal: '운동' }, today);
      await new Promise((resolve) => setTimeout(resolve, 300));
      released = new Date();
    });
    expect((await waiting).ok).toBe(true);
    const { createdAt } = await prisma.sheep.findFirstOrThrow();
    expect(createdAt.getTime()).toBeGreaterThanOrEqual(released.getTime());
  });

  it('4명인 방에 두 명이 동시에 들어오면 한 명만 성공한다', async () => {
    for (let i = 0; i < ROUNDS; i++) {
      const roomId = await createRoom();
      for (let n = 0; n < 4; n++) await createSheep(roomId, 0);
      const results = await Promise.all(
        ['다섯째', '여섯째'].map((nickname) =>
          service.join(roomId, { nickname, goal: '운동' }, today),
        ),
      );
      expect(results.filter((result) => result.ok)).toHaveLength(1);
      expect(results).toContainEqual({ ok: false, reason: 'ROOM_FULL' });
      expect(await prisma.sheep.count({ where: { roomId } })).toBe(5);
    }
  });
});
