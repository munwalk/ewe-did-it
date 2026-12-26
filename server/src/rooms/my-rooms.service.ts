import { Injectable } from '@nestjs/common';
import { fromDbDate, toDbDate } from '../prisma/db-date.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ITEM_SELECT } from '../sheep/knit-rule.js';
import { isRestingToday } from '../sheep/schedule-rule.js';
import type { DateString } from '../sheep/seoul-date.js';
import { getMissedDays, getSheepLook } from '../sheep/sheep-state.js';
import { hashToken } from '../sheep/token.js';

/** 첫 화면에서 보여줄, 이 기기에 내 양이 있는 방 */
@Injectable()
export class MyRoomsService {
  constructor(private readonly prisma: PrismaService) {}

  /** 최근에 들어간 순서. 나간 방은 빼고, 쉬는 양은 돌아올 수 있으니 넣는다. */
  async list(cookies: Map<string, string>, today: DateString) {
    const codes = new Map(
      [...cookies].map(([code, token]) => [hashToken(token), code]),
    );
    const mine = await this.prisma.sheep.findMany({
      where: { tokenHash: { in: [...codes.keys()] }, leftAt: null },
      orderBy: [{ lastSeenAt: 'desc' }, { createdAt: 'desc' }],
      select: {
        tokenHash: true,
        nickname: true,
        dueOn: true,
        days: true,
        room: { select: { code: true, name: true } },
        checkins: { where: { doneOn: toDbDate(today) }, select: { id: true } },
        shears: { orderBy: { shearedOn: 'desc' }, take: 1 },
        knits: { where: { worn: true }, select: ITEM_SELECT },
      },
    });
    return mine
      .filter(({ tokenHash, room }) => codes.get(tokenHash) === room.code)
      .map(({ nickname, room, checkins, shears: [shear], knits, ...sheep }) => {
        const dueOn = fromDbDate(sheep.dueOn);
        const checkedInToday = checkins.length > 0;
        return {
          ...room,
          nickname,
          state: getSheepLook(
            dueOn,
            shear ? fromDbDate(shear.shearedOn) : null,
            today,
          ),
          wearing: knits,
          checkedInToday,
          restingToday: isRestingToday(
            { dueOn, days: sheep.days, checkedInToday },
            today,
          ),
          missedDays: getMissedDays(dueOn, today),
        };
      });
  }
}
