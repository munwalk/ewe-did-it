import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/api-error.js';
import { fromDbDate, toDbDate } from '../prisma/db-date.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ACTIVE } from '../sheep/active.js';
import { ITEM_SELECT } from '../sheep/knit-rule.js';
import { type DateString, todayInSeoul } from '../sheep/seoul-date.js';
import {
  albumYear,
  bestMonth,
  countTogetherDays,
  MIN_CHECKINS,
  topWasher,
  yearRange,
} from './album-rule.js';

/** 앨범에 그릴 옷은 최근 것부터 이만큼만 준다 */
const MAX_KNITS = 12;

/** 한 해를 돌아보는 앨범. 있는 기록을 읽기만 한다 */
@Injectable()
export class AlbumService {
  constructor(private readonly prisma: PrismaService) {}

  /** 지금 볼 수 있는 앨범의 해. 없으면 null */
  async available(sheepId: string, today: DateString): Promise<number | null> {
    const year = albumYear(today);
    if (year === null) return null;
    const count = await this.prisma.checkin.count({
      where: { sheepId, doneOn: inYear(year) },
    });
    return count >= MIN_CHECKINS ? year : null;
  }

  async view(
    { id, roomId }: { id: string; roomId: string },
    year: number,
    today: DateString,
  ) {
    if ((await this.available(id, today)) !== year) {
      throw new ApiException('NO_ALBUM');
    }
    const [flock, checkins, washes, knits, total, gifted] = await Promise.all([
      this.prisma.sheep.findMany({
        where: { roomId },
        select: {
          id: true,
          nickname: true,
          createdAt: true,
          leftAt: true,
          restingAt: true,
        },
      }),
      this.prisma.checkin.findMany({
        where: { sheep: { roomId }, doneOn: inYear(year) },
        select: { sheepId: true, doneOn: true },
      }),
      this.prisma.wash.findMany({
        where: { sheepId: id, washedOn: inYear(year) },
        select: { washerId: true, createdAt: true },
      }),
      this.prisma.knit.findMany({
        where: { makerId: id, createdAt: duringYear(year) },
        orderBy: { createdAt: 'desc' },
        take: MAX_KNITS,
        select: ITEM_SELECT,
      }),
      this.prisma.knit.count({
        where: { makerId: id, createdAt: duringYear(year) },
      }),
      this.prisma.knit.count({
        where: {
          makerId: id,
          createdAt: duringYear(year),
          giftedAt: { not: null },
        },
      }),
    ]);
    const all = checkins.map(({ sheepId, doneOn }) => ({
      sheepId,
      doneOn: fromDbDate(doneOn),
    }));
    const mine = all
      .filter(({ sheepId }) => sheepId === id)
      .map(({ doneOn }) => doneOn);
    const best = topWasher(washes);
    // 나갔거나 쉬는 친구는 들판에 없어서 그릴 수 없다
    const washer = flock.find(
      (one) =>
        one.id === best?.washerId &&
        one.leftAt === ACTIVE.leftAt &&
        one.restingAt === ACTIVE.restingAt,
    );
    return {
      year,
      checkins: mine.length,
      bestMonth: bestMonth(mine),
      washer:
        best && washer
          ? { sheepId: washer.id, nickname: washer.nickname, count: best.count }
          : null,
      knits: { total, gifted, items: knits },
      togetherDays: countTogetherDays(
        id,
        flock.map(({ id: sheepId, createdAt, leftAt, restingAt }) => {
          const gone = leftAt ?? restingAt;
          return {
            id: sheepId,
            joinedOn: todayInSeoul(createdAt),
            goneOn: gone && todayInSeoul(gone),
          };
        }),
        all,
        yearRange(year),
      ),
    };
  }
}

function inYear(year: number) {
  const [first, last] = yearRange(year);
  return { gte: toDbDate(first), lte: toDbDate(last) };
}

/** 한국 시각으로 그 해 */
const duringYear = (year: number) => ({
  gte: new Date(`${year}-01-01T00:00:00+09:00`),
  lt: new Date(`${year + 1}-01-01T00:00:00+09:00`),
});
