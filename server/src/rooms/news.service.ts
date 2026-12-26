import { Injectable } from '@nestjs/common';
import { fromDbDate } from '../prisma/db-date.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  type DateString,
  daysBetween,
  todayInSeoul,
} from '../sheep/seoul-date.js';

const NEWS_COUNT = 20;

/** 친구가 내 양을 씻겨준 것과 옷을 선물한 것 */
@Injectable()
export class NewsService {
  constructor(private readonly prisma: PrismaService) {}

  async countUnseen(sheepId: string): Promise<number> {
    const [washes, gifts] = await Promise.all([
      this.prisma.wash.count({ where: { sheepId, seenAt: null } }),
      this.prisma.knit.count({
        where: { ownerId: sheepId, giftedAt: { not: null }, seenAt: null },
      }),
    ]);
    return washes + gifts;
  }

  /** 최근 순으로 20개 */
  async list(sheepId: string, today: DateString) {
    const from = { select: { id: true, nickname: true } };
    const [washes, gifts] = await Promise.all([
      this.prisma.wash.findMany({
        where: { sheepId },
        orderBy: { washedOn: 'desc' },
        take: NEWS_COUNT,
        include: { washer: from },
      }),
      this.prisma.knit.findMany({
        where: { ownerId: sheepId, giftedAt: { not: null } },
        orderBy: { giftedAt: 'desc' },
        take: NEWS_COUNT,
        include: { maker: from },
      }),
    ]);
    const news = [
      ...washes.map(({ id, washer, washedOn, createdAt, seenAt }) => ({
        on: fromDbDate(washedOn),
        at: createdAt,
        item: { id, from: washer, seen: seenAt !== null, knit: null },
      })),
      ...gifts.map(({ id, maker, giftedAt, seenAt, ...knit }) => ({
        on: todayInSeoul(giftedAt!),
        at: giftedAt!,
        item: {
          id,
          from: maker,
          seen: seenAt !== null,
          knit: {
            kind: knit.kind,
            color: knit.color,
            pattern: knit.pattern,
            accent: knit.accent,
            worn: knit.worn,
          },
        },
      })),
    ];
    return news
      .sort(
        (a, b) => b.on.localeCompare(a.on) || b.at.getTime() - a.at.getTime(),
      )
      .slice(0, NEWS_COUNT)
      .map(({ on, item }) => ({ ...item, daysAgo: daysBetween(on, today) }));
  }

  /** 내 소식만 바뀐다 */
  async markSeen(sheepId: string, ids: string[], now: Date) {
    const where = { id: { in: ids }, seenAt: null };
    const data = { seenAt: now };
    await this.prisma.$transaction([
      this.prisma.wash.updateMany({ where: { ...where, sheepId }, data }),
      this.prisma.knit.updateMany({
        where: { ...where, ownerId: sheepId, giftedAt: { not: null } },
        data,
      }),
    ]);
  }
}
