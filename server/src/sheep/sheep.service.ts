import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { fromDbDate, toDbDate } from '../prisma/db-date.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { DateString } from './seoul-date.js';
import { createToken, hashToken } from './token.js';
import { checkWash, type WashRejection } from './wash-rule.js';

const MAX_SHEEP_PER_ROOM = 10;

export type JoinResult =
  | { ok: true; sheepId: string; token: string }
  | { ok: false; reason: 'ROOM_NOT_FOUND' | 'ROOM_FULL' | 'NICKNAME_TAKEN' };

export type WashSheepResult =
  | { ok: true; cleanOn: DateString }
  | {
      ok: false;
      reason: WashRejection | 'SHEEP_NOT_FOUND' | 'ALREADY_WASHED_TODAY';
    };

/**
 * 모두 행을 먼저 잠그고, 잠근 다음에 상태를 읽는다.
 * READ COMMITTED라서 잠금을 기다린 뒤의 조회는 앞 요청이 커밋한 값을 본다.
 *
 * FOR UPDATE를 쓰면 안 된다. washes에 기록을 넣을 때 washer_id 외래 키가
 * 씻겨주는 양에 FOR KEY SHARE를 걸어서, 서로 동시에 씻기면 데드락이 난다.
 * FOR NO KEY UPDATE는 FOR KEY SHARE와 부딪히지 않는다.
 */
@Injectable()
export class SheepService {
  constructor(private readonly prisma: PrismaService) {}

  /** 토큰 원문은 여기서 한 번만 돌려준다. */
  async join(
    roomId: string,
    { nickname, goal }: { nickname: string; goal: string },
    today: DateString,
  ): Promise<JoinResult> {
    const token = createToken();
    return this.transaction(async (tx) => {
      const locked = await tx.$queryRaw<
        unknown[]
      >`SELECT id FROM rooms WHERE id = ${roomId}::uuid FOR NO KEY UPDATE`;
      if (locked.length === 0) return { ok: false, reason: 'ROOM_NOT_FOUND' };

      if ((await tx.sheep.count({ where: { roomId } })) >= MAX_SHEEP_PER_ROOM) {
        return { ok: false, reason: 'ROOM_FULL' };
      }
      const [sheep] = await tx.sheep.createManyAndReturn({
        data: {
          roomId,
          nickname,
          goal,
          tokenHash: hashToken(token),
          cleanOn: toDbDate(today),
        },
        select: { id: true },
        skipDuplicates: true,
      });
      if (!sheep) return { ok: false, reason: 'NICKNAME_TAKEN' };
      return { ok: true, sheepId: sheep.id, token };
    });
  }

  /** 같은 날 다시 불러도 결과는 같다. */
  async checkin(sheepId: string, today: DateString): Promise<void> {
    await this.transaction(async (tx) => {
      await lockSheep(tx, sheepId);
      await tx.checkin.createMany({
        data: { sheepId, doneOn: toDbDate(today) },
        skipDuplicates: true,
      });
      await tx.sheep.update({
        where: { id: sheepId },
        data: { cleanOn: toDbDate(today) },
      });
    });
  }

  async wash(
    { washerId, targetId }: { washerId: string; targetId: string },
    today: DateString,
  ): Promise<WashSheepResult> {
    const washedOn = toDbDate(today);
    return this.transaction(async (tx) => {
      await lockSheep(tx, targetId);
      const washer = await tx.sheep.findUnique({ where: { id: washerId } });
      const target = await tx.sheep.findUnique({ where: { id: targetId } });
      if (!washer || !target) return { ok: false, reason: 'SHEEP_NOT_FOUND' };

      const result = checkWash({
        washer,
        target: { ...target, cleanOn: fromDbDate(target.cleanOn) },
        today,
      });
      if (!result.ok) {
        // 씻겨서 뽀송해진 양이면 뽀송하다는 말보다 이미 씻었다고 알려준다
        if (result.reason === 'ALREADY_FLUFFY') {
          const washed = await tx.wash.findUnique({
            where: { sheepId_washedOn: { sheepId: targetId, washedOn } },
          });
          if (washed) return { ok: false, reason: 'ALREADY_WASHED_TODAY' };
        }
        return result;
      }

      // 하루 한 번은 (sheep_id, washed_on) 유니크 제약이 막는다
      const { count } = await tx.wash.createMany({
        data: { sheepId: targetId, washerId, washedOn },
        skipDuplicates: true,
      });
      if (count === 0) return { ok: false, reason: 'ALREADY_WASHED_TODAY' };

      await tx.sheep.update({
        where: { id: targetId },
        data: { cleanOn: toDbDate(result.cleanOn) },
      });
      return result;
    });
  }

  private transaction<T>(run: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(run, { isolationLevel: 'ReadCommitted' });
  }
}

async function lockSheep(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT id FROM sheep WHERE id = ${id}::uuid FOR NO KEY UPDATE`;
}
