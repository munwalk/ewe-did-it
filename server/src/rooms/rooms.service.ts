import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/api-error.js';
import { fromDbDate, toDbDate } from '../prisma/db-date.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { DateString } from '../sheep/seoul-date.js';
import { checkinsUntilShear } from '../sheep/shear-rule.js';
import { getSheepState } from '../sheep/sheep-state.js';
import { washFacts, washFactsSelect } from '../sheep/sheep.service.js';
import { checkWash } from '../sheep/wash-rule.js';
import type { Member } from './member.service.js';
import { createRoomCode, isRoomCode } from './room-code.js';

export interface Room {
  id: string;
  code: string;
  name: string;
}

@Injectable()
export class RoomsService {
  constructor(private readonly prisma: PrismaService) {}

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
      },
    });

    return {
      room: { code: room.code, name: room.name },
      sheep: flock.map(({ id, roomId, nickname, goal, ...sheep }) => {
        const facts = washFacts(sheep);
        const canWash =
          viewer !== null &&
          checkWash({ washer: viewer, target: { id, roomId, ...facts }, today })
            .ok;
        const state = getSheepState(facts.cleanOn, today);
        return { id, nickname, goal, state, canWash };
      }),
      me: viewer && {
        sheepId: viewer.id,
        checkedInToday: await this.hasCheckedIn(viewer.id, today),
        // 털 깎기는 아직 없어서 깎은 수가 0이다. 만들면 shears를 센다
        checkinsUntilShear: checkinsUntilShear(
          await this.prisma.checkin.count({ where: { sheepId: viewer.id } }),
          0,
        ),
      },
    };
  }

  async unseenWashes(sheepId: string) {
    const washes = await this.prisma.wash.findMany({
      where: { sheepId, seenAt: null },
      orderBy: { washedOn: 'asc' },
      select: {
        id: true,
        washedOn: true,
        washer: { select: { nickname: true } },
      },
    });
    return washes.map(({ id, washedOn, washer }) => ({
      id,
      washerNickname: washer.nickname,
      washedOn: fromDbDate(washedOn),
    }));
  }

  async markWashesSeen(sheepId: string, ids: string[]) {
    await this.prisma.wash.updateMany({
      where: { id: { in: ids }, sheepId, seenAt: null },
      data: { seenAt: new Date() },
    });
  }

  /** 입장한 날도 clean_on이 오늘이라서 인증 기록으로 본다. */
  private async hasCheckedIn(sheepId: string, today: DateString) {
    const checkin = await this.prisma.checkin.findUnique({
      where: { sheepId_doneOn: { sheepId, doneOn: toDbDate(today) } },
      select: { id: true },
    });
    return checkin !== null;
  }
}
