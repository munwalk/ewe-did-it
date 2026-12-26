import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/api-error.js';
import { fromDbDate, toDbDate } from '../prisma/db-date.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { DateString } from '../sheep/seoul-date.js';
import {
  daysInMonth,
  isMonth,
  monthOf,
  monthRange,
  type MonthString,
} from './month-rule.js';

/** 인증한 날에 찍히는 도장. 인증 기록을 읽기만 한다 */
@Injectable()
export class StampsService {
  constructor(private readonly prisma: PrismaService) {}

  /** 들어온 달부터 이번 달까지만 볼 수 있다 */
  async list(sheepId: string, month: MonthString, today: DateString) {
    const { createdAt } = await this.prisma.sheep.findUniqueOrThrow({
      where: { id: sheepId },
      select: { createdAt: true },
    });
    const firstMonth = monthOf(createdAt);
    if (!isMonth(month) || month < firstMonth || month > today.slice(0, 7)) {
      throw new ApiException('INVALID_INPUT');
    }
    const checkins = await this.prisma.checkin.findMany({
      where: this.inMonth(sheepId, month),
      orderBy: { doneOn: 'asc' },
      select: { doneOn: true },
    });
    return {
      month,
      firstMonth,
      days: daysInMonth(checkins.map(({ doneOn }) => fromDbDate(doneOn))),
    };
  }

  /** 이번 달 도장 수 */
  countThisMonth(sheepId: string, today: DateString) {
    return this.prisma.checkin.count({
      where: this.inMonth(sheepId, today.slice(0, 7)),
    });
  }

  private inMonth(sheepId: string, month: MonthString) {
    const [from, until] = monthRange(month);
    return { sheepId, doneOn: { gte: toDbDate(from), lt: toDbDate(until) } };
  }
}
