import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { fromDbDate, toDbDate } from '../prisma/db-date.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  inTransaction,
  isUniqueError,
  lockRoom,
  lockSheep,
  type Tx,
} from '../prisma/transaction.js';
import { ACTIVE, MAX_SHEEP_PER_ROOM } from './active.js';
import type { DateString } from './seoul-date.js';
import { getSheepState } from './sheep-state.js';
import { createToken, hashToken } from './token.js';
import { canUndo } from './undo-rule.js';
import { checkWash, type WashRejection } from './wash-rule.js';

export type JoinResult =
  | { ok: true; sheepId: string; token: string }
  | { ok: false; reason: 'ROOM_NOT_FOUND' | 'ROOM_FULL' | 'NICKNAME_TAKEN' };

export type UpdateProfileResult =
  | { ok: true; nickname: string; goal: string }
  | { ok: false; reason: 'NICKNAME_TAKEN' };

export type WashSheepResult =
  | { ok: true; cleanOn: DateString }
  | {
      ok: false;
      reason: WashRejection | 'SHEEP_NOT_FOUND';
    };

/**
 * 이름과 목표 바꾸기 말고는 모두 행을 먼저 잠그고, 잠근 다음에 상태를 읽는다.
 */
@Injectable()
export class SheepService {
  constructor(private readonly prisma: PrismaService) {}

  /** 토큰 원문은 여기서 한 번만 돌려준다. */
  async join(
    roomId: string,
    { nickname, goal }: { nickname: string; goal: string },
    today: DateString,
    now = new Date(),
  ): Promise<JoinResult> {
    const token = createToken();
    return this.transaction(async (tx) => {
      if (!(await lockRoom(tx, roomId))) {
        return { ok: false, reason: 'ROOM_NOT_FOUND' };
      }
      const count = await tx.sheep.count({ where: { roomId, ...ACTIVE } });
      if (count >= MAX_SHEEP_PER_ROOM) {
        return { ok: false, reason: 'ROOM_FULL' };
      }
      const [sheep] = await tx.sheep.createManyAndReturn({
        data: {
          roomId,
          nickname,
          goal,
          tokenHash: hashToken(token),
          cleanOn: toDbDate(today),
          lastSeenAt: now,
        },
        select: { id: true },
        skipDuplicates: true,
      });
      if (!sheep) return { ok: false, reason: 'NICKNAME_TAKEN' };
      return { ok: true, sheepId: sheep.id, token };
    });
  }

  /**
   * 같은 날 다시 불러도 결과는 같다.
   * bath는 욕조에서 인증했다는 뜻이고, 정말 더러웠을 때만 남긴다.
   */
  async checkin(
    sheepId: string,
    today: DateString,
    bath = false,
    now = new Date(),
  ): Promise<{ lastShearedOn: DateString | null }> {
    return this.transaction(async (tx) => {
      await lockSheep(tx, sheepId);
      const { cleanOn, shears } = await tx.sheep.findUniqueOrThrow({
        where: { id: sheepId },
        select: {
          cleanOn: true,
          shears: { orderBy: { shearedOn: 'desc' }, take: 1 },
        },
      });
      const isDirty = getSheepState(fromDbDate(cleanOn), today) !== 'fluffy';
      await tx.checkin.createMany({
        data: {
          sheepId,
          doneOn: toDbDate(today),
          bathed: bath && isDirty,
          prevCleanOn: cleanOn,
          createdAt: now,
        },
        skipDuplicates: true,
      });
      await tx.sheep.update({
        where: { id: sheepId },
        data: { cleanOn: toDbDate(today) },
      });
      const shear = shears.at(0);
      return { lastShearedOn: shear ? fromDbDate(shear.shearedOn) : null };
    });
  }

  /**
   * 방금 한 인증을 없던 일로 한다. 취소할 수 없으면 null이다.
   * 그사이 자정이 지났을 수 있어서 날짜가 아니라 마지막 기록을 본다.
   */
  async undoCheckin(
    sheepId: string,
    now: Date,
  ): Promise<{
    cleanOn: DateString;
    lastShearedOn: DateString | null;
  } | null> {
    return this.transaction(async (tx) => {
      await lockSheep(tx, sheepId);
      const {
        checkins: [checkin],
        shears: [shear],
      } = await tx.sheep.findUniqueOrThrow({
        where: { id: sheepId },
        select: {
          checkins: { orderBy: { doneOn: 'desc' }, take: 1 },
          shears: { orderBy: { shearedOn: 'desc' }, take: 1 },
        },
      });
      if (!checkin?.prevCleanOn) return null;
      const cleanOn = fromDbDate(checkin.prevCleanOn);
      const undoable = canUndo(
        {
          doneAt: checkin.createdAt,
          bathed: checkin.bathed,
          prevCleanOn: cleanOn,
          lastShearedAt: shear?.createdAt ?? null,
        },
        now,
      );
      if (!undoable) return null;
      await tx.checkin.delete({ where: { id: checkin.id } });
      await tx.sheep.update({
        where: { id: sheepId },
        data: { cleanOn: checkin.prevCleanOn },
      });
      return {
        cleanOn,
        lastShearedOn: shear ? fromDbDate(shear.shearedOn) : null,
      };
    });
  }

  /** 보낸 것만 바꾼다. 인증 기록은 양에 달려 있어서 그대로 남는다. */
  async updateProfile(
    sheepId: string,
    { nickname, goal }: { nickname?: string; goal?: string },
  ): Promise<UpdateProfileResult> {
    try {
      const sheep = await this.prisma.sheep.update({
        where: { id: sheepId },
        data: { nickname, goal },
        select: { nickname: true, goal: true },
      });
      return { ok: true, ...sheep };
    } catch (error) {
      // 이름은 방 안에서 겹칠 수 없다. (room_id, nickname) 유니크 제약이 막는다
      if (isUniqueError(error)) return { ok: false, reason: 'NICKNAME_TAKEN' };
      throw error;
    }
  }

  async wash(
    { washerId, targetId }: { washerId: string; targetId: string },
    today: DateString,
  ): Promise<WashSheepResult> {
    const washedOn = toDbDate(today);
    return this.transaction(async (tx) => {
      await lockSheep(tx, targetId);
      const washer = await tx.sheep.findUnique({
        where: { id: washerId, ...ACTIVE },
      });
      const target = await tx.sheep.findUnique({
        where: { id: targetId, ...ACTIVE },
        select: { id: true, roomId: true, ...washFactsSelect },
      });
      if (!washer || !target) return { ok: false, reason: 'SHEEP_NOT_FOUND' };

      const result = checkWash({
        washer,
        target: { id: target.id, roomId: target.roomId, ...washFacts(target) },
        today,
      });
      if (!result.ok) return result;

      // 하루 한 번은 (sheep_id, washed_on) 유니크 제약이 막는다
      const { count } = await tx.wash.createMany({
        data: { sheepId: targetId, washerId, washedOn },
        skipDuplicates: true,
      });
      if (count === 0) return { ok: false, reason: 'ALREADY_WASHED' };

      await tx.sheep.update({
        where: { id: targetId },
        data: { cleanOn: toDbDate(result.cleanOn) },
      });
      return result;
    });
  }

  /** 친구가 먼저 씻겼을 때 누가 씻겼는지와 지금 clean_on */
  async lastWash(sheepId: string) {
    const sheep = await this.prisma.sheep.findUnique({
      where: { id: sheepId },
      select: {
        cleanOn: true,
        washes: {
          orderBy: { washedOn: 'desc' },
          take: 1,
          select: { washer: { select: { id: true, nickname: true } } },
        },
      },
    });
    const wash = sheep?.washes.at(0);
    return wash
      ? { washedBy: wash.washer, cleanOn: fromDbDate(sheep!.cleanOn) }
      : null;
  }

  private transaction<T>(run: (tx: Tx) => Promise<T>) {
    return inTransaction(this.prisma, run);
  }
}

/** 씻길 수 있는지 볼 때 필요한 것. 마지막 인증과 마지막 씻김만 읽는다. */
export const washFactsSelect = {
  cleanOn: true,
  checkins: {
    orderBy: { doneOn: 'desc' },
    take: 1,
    select: { doneOn: true },
  },
  washes: {
    orderBy: { washedOn: 'desc' },
    take: 1,
    select: { washedOn: true },
  },
} as const satisfies Prisma.SheepSelect;

export function washFacts({
  cleanOn,
  checkins: [checkin],
  washes: [wash],
}: Prisma.SheepGetPayload<{ select: typeof washFactsSelect }>) {
  return {
    cleanOn: fromDbDate(cleanOn),
    lastCheckinOn: checkin ? fromDbDate(checkin.doneOn) : null,
    lastWashedOn: wash ? fromDbDate(wash.washedOn) : null,
  };
}
