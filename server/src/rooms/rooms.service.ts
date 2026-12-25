import { Injectable } from '@nestjs/common';
import { BadgesService } from '../badges/badges.service.js';
import { ApiException } from '../common/api-error.js';
import { fromDbDate } from '../prisma/db-date.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { DateString } from '../sheep/seoul-date.js';
import { getFur } from '../sheep/shear-rule.js';
import { getSheepLook } from '../sheep/sheep-state.js';
import { washFacts, washFactsSelect } from '../sheep/sheep.service.js';
import { checkWash } from '../sheep/wash-rule.js';
import type { Member } from './member.service.js';
import { NewsService } from './news.service.js';
import { createRoomCode, isRoomCode } from './room-code.js';

export interface Room {
  id: string;
  code: string;
  name: string;
}

@Injectable()
export class RoomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly news: NewsService,
    private readonly badges: BadgesService,
  ) {}

  async create(name: string) {
    return this.prisma.room.create({
      data: { code: createRoomCode(), name },
      select: { code: true, name: true },
    });
  }

  async find(code: string): Promise<Room> {
    const room = isRoomCode(code)
      ? await this.prisma.room.findUnique({
          where: { code },
          select: { id: true, code: true, name: true },
        })
      : null;
    if (!room) throw new ApiException('ROOM_NOT_FOUND');
    return room;
  }

  /** 들판 화면. viewer는 보는 사람의 양이고, 입장하지 않았으면 null이다. */
  async view(room: Room, viewer: Member | null, today: DateString) {
    const flock = await this.prisma.sheep.findMany({
      where: { roomId: room.id },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        roomId: true,
        nickname: true,
        goal: true,
        ...washFactsSelect,
        shears: {
          orderBy: { shearedOn: 'desc' },
          take: 1,
          select: { shearedOn: true },
        },
        knits: { where: { worn: true }, select: { kind: true, color: true } },
      },
    });

    const sheep = flock.map(({ id, roomId, nickname, goal, ...rest }) => {
      const facts = washFacts(rest);
      const canWash =
        viewer !== null &&
        checkWash({ washer: viewer, target: { id, roomId, ...facts }, today })
          .ok;
      const shear = rest.shears.at(0);
      const state = getSheepLook(
        facts.cleanOn,
        shear ? fromDbDate(shear.shearedOn) : null,
        today,
      );
      // 입장한 날도 clean_on이 오늘이라서 인증 기록으로 본다
      const checkedInToday = facts.lastCheckinOn === today;
      return {
        id,
        nickname,
        goal,
        state,
        canWash,
        checkedInToday,
        wearing: rest.knits,
      };
    });

    return {
      room: { code: room.code, name: room.name },
      sheep,
      me:
        viewer &&
        (await this.viewMe(
          viewer.id,
          sheep.some(({ id, checkedInToday }) => {
            return id === viewer.id && checkedInToday;
          }),
        )),
    };
  }

  private async viewMe(sheepId: string, checkedInToday: boolean) {
    const [checkins, shears, unseenNews, medals] = await Promise.all([
      this.prisma.checkin.count({ where: { sheepId } }),
      this.prisma.shear.count({ where: { sheepId } }),
      this.news.countUnseen(sheepId),
      this.badges.summary(sheepId),
    ]);
    return {
      sheepId,
      checkedInToday,
      fur: getFur(checkins, shears),
      unseenNews,
      ...medals,
    };
  }
}
