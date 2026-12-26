import { Injectable } from '@nestjs/common';
import { BadgesService } from '../badges/badges.service.js';
import { ApiException } from '../common/api-error.js';
import { fromDbDate } from '../prisma/db-date.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AlbumService } from '../records/album.service.js';
import { StampsService } from '../records/stamps.service.js';
import { ACTIVE } from '../sheep/active.js';
import { canRest, daysAway } from '../sheep/away-rule.js';
import { COLOR_MEDALS, ITEM_SELECT } from '../sheep/knit-rule.js';
import { isRestingToday } from '../sheep/schedule-rule.js';
import { type DateString, msUntilTomorrow } from '../sheep/seoul-date.js';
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

/** 주인이 왔는데 바로 돌아오지 못한 양 */
interface StillResting {
  sheepId: string;
  reason: 'ROOM_FULL' | 'NICKNAME_TAKEN';
}

@Injectable()
export class RoomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly news: NewsService,
    private readonly badges: BadgesService,
    private readonly stamps: StampsService,
    private readonly album: AlbumService,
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

  /** 들판 화면. viewer는 들판에 있는 보는 사람의 양이고, 없으면 null이다. */
  async view(
    room: Room,
    viewer: Member | null,
    today: DateString,
    now: Date,
    resting?: StillResting,
  ) {
    const flock = await this.prisma.sheep.findMany({
      where: { roomId: room.id, ...ACTIVE },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        roomId: true,
        nickname: true,
        goal: true,
        lastSeenAt: true,
        ...washFactsSelect,
        shears: {
          orderBy: { shearedOn: 'desc' },
          take: 1,
          select: { shearedOn: true },
        },
        knits: { where: { worn: true }, select: ITEM_SELECT },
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
        facts.dueOn,
        shear ? fromDbDate(shear.shearedOn) : null,
        today,
      );
      // 입장한 날도 due_on이 뒤에 있어서 인증 기록으로 본다
      const checkedInToday = facts.lastCheckinOn === today;
      return {
        id,
        nickname,
        goal,
        state,
        canWash,
        checkedInToday,
        days: facts.days,
        restingToday: isRestingToday({ ...facts, checkedInToday }, today),
        wearing: rest.knits,
      };
    });

    const awayFriends = flock
      .filter(
        ({ id, lastSeenAt }) => id !== viewer?.id && canRest(lastSeenAt, today),
      )
      .map(({ id, lastSeenAt }) => ({
        sheepId: id,
        days: daysAway(lastSeenAt, today),
      }));

    return {
      room: { code: room.code, name: room.name },
      today,
      /** 자정까지 남은 시간(ms). 화면은 폰 시계를 믿지 않는다 */
      untilTomorrow: msUntilTomorrow(now),
      sheep,
      resting: resting ? await this.viewResting(resting) : null,
      me:
        viewer &&
        (await this.viewMe(
          viewer.id,
          sheep.some(({ id, checkedInToday }) => {
            return id === viewer.id && checkedInToday;
          }),
          awayFriends,
          today,
        )),
    };
  }

  private async viewResting({ sheepId, reason }: StillResting) {
    const { nickname } = await this.prisma.sheep.findUniqueOrThrow({
      where: { id: sheepId },
      select: { nickname: true },
    });
    return { nickname, reason };
  }

  private async viewMe(
    sheepId: string,
    checkedInToday: boolean,
    awayFriends: { sheepId: string; days: number }[],
    today: DateString,
  ) {
    const [checkins, shears, unseenNews, medals, monthStamps, album] =
      await Promise.all([
        this.prisma.checkin.count({ where: { sheepId } }),
        this.prisma.shear.count({ where: { sheepId } }),
        this.news.countUnseen(sheepId),
        this.badges.summary(sheepId),
        this.stamps.countThisMonth(sheepId, today),
        this.album.available(sheepId, today),
      ]);
    return {
      sheepId,
      checkedInToday,
      fur: getFur(checkins, shears),
      unseenNews,
      ...medals,
      monthStamps,
      /** 지금 볼 수 있는 앨범의 해. 없으면 null */
      album,
      /** 색마다 필요한 메달 수. 메달을 받아 새 색이 열렸는지 볼 때 쓴다 */
      colorMedals: COLOR_MEDALS,
      /** 방을 안 연 지 7일이 넘어서 쉬게 할 수 있는 친구 */
      awayFriends,
    };
  }
}
