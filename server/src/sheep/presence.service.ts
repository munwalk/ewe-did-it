import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  inTransaction,
  isUniqueError,
  lockRoom,
  lockSheep,
} from '../prisma/transaction.js';
import { ACTIVE, MAX_SHEEP_PER_ROOM } from './active.js';
import { canRest } from './away-rule.js';
import type { DateString } from './seoul-date.js';

export type ComeBackResult =
  | { ok: true }
  | { ok: false; reason: 'ROOM_FULL' | 'NICKNAME_TAKEN' | 'NOT_JOINED' };

export type RestResult =
  { ok: true } | { ok: false; reason: 'SHEEP_NOT_FOUND' | 'NOT_AWAY' };

interface Target {
  id: string;
  roomId: string;
}

/**
 * 방에서 나가기, 친구 양 쉬게 하기, 쉬던 양이 돌아오기.
 * 자리 수가 바뀌는 일은 방 먼저, 양 나중 순서로 잠근다.
 */
@Injectable()
export class PresenceService {
  constructor(private readonly prisma: PrismaService) {}

  /** 주인이 방을 열었다. 한국 날짜로 하루 한 번만 고친다. */
  async seen(sheepId: string, today: DateString, now: Date) {
    await this.prisma.sheep.updateMany({
      where: { id: sheepId, lastSeenAt: { lt: startOfDay(today) } },
      data: { lastSeenAt: now },
    });
  }

  /** 기록은 지우지 않는다. 친구에게 떠준 옷과 지난 소식이 남아야 한다. */
  async leave(sheepId: string, now: Date) {
    await this.prisma.sheep.updateMany({
      where: { id: sheepId, leftAt: null },
      data: { leftAt: now },
    });
  }

  /** 이미 쉬고 있으면 그냥 성공이다. 두 친구가 동시에 누를 수 있다. */
  async rest(
    { id, roomId }: Target,
    today: DateString,
    now: Date,
  ): Promise<RestResult> {
    return inTransaction(this.prisma, async (tx) => {
      await lockSheep(tx, id);
      const sheep = await tx.sheep.findUnique({
        where: { id, roomId, leftAt: null },
        select: { restingAt: true, lastSeenAt: true },
      });
      if (!sheep) return { ok: false, reason: 'SHEEP_NOT_FOUND' };
      if (sheep.restingAt) return { ok: true };
      if (!canRest(sheep.lastSeenAt, today)) {
        return { ok: false, reason: 'NOT_AWAY' };
      }
      await tx.sheep.update({ where: { id }, data: { restingAt: now } });
      return { ok: true };
    });
  }

  /** 쉬던 양이 들판에 다시 선다. 그사이 같은 이름이 생겼으면 nickname을 받는다. */
  async comeBack(
    { id, roomId }: Target,
    now: Date,
    nickname?: string,
  ): Promise<ComeBackResult> {
    try {
      return await inTransaction(this.prisma, async (tx) => {
        await lockRoom(tx, roomId);
        await lockSheep(tx, id);
        const sheep = await tx.sheep.findUnique({
          where: { id, roomId, leftAt: null },
          select: { restingAt: true },
        });
        if (!sheep) return { ok: false, reason: 'NOT_JOINED' };
        if (!sheep.restingAt) return { ok: true };
        const count = await tx.sheep.count({ where: { roomId, ...ACTIVE } });
        if (count >= MAX_SHEEP_PER_ROOM) {
          return { ok: false, reason: 'ROOM_FULL' };
        }
        await tx.sheep.update({
          where: { id },
          data: { restingAt: null, lastSeenAt: now, nickname },
        });
        return { ok: true };
      });
    } catch (error) {
      if (isUniqueError(error)) return { ok: false, reason: 'NICKNAME_TAKEN' };
      throw error;
    }
  }
}

const startOfDay = (day: DateString) => new Date(`${day}T00:00:00+09:00`);
