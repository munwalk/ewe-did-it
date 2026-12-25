import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/api-error.js';
import { fromDbDate, toDbDate } from '../prisma/db-date.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { inTransaction, lockSheep, type Tx } from '../prisma/transaction.js';
import { ACTIVE } from '../sheep/active.js';
import {
  getWool,
  type KnitColor,
  type KnitKind,
  WOOL_COST,
} from '../sheep/knit-rule.js';
import type { DateString } from '../sheep/seoul-date.js';
import { checkShear, getFur } from '../sheep/shear-rule.js';

interface Owner {
  id: string;
  roomId: string;
}

/**
 * 털 깎기, 뜨기, 선물하기, 입기.
 * 잠그는 순서는 늘 양 먼저, 옷 나중이다.
 */
@Injectable()
export class KnitsService {
  constructor(private readonly prisma: PrismaService) {}

  async shear(sheepId: string, today: DateString, now: Date) {
    return inTransaction(this.prisma, async (tx) => {
      await lockSheep(tx, sheepId);
      const sheep = await tx.sheep.findUniqueOrThrow({
        where: { id: sheepId },
        select: {
          cleanOn: true,
          shears: { orderBy: { shearedOn: 'desc' }, take: 1 },
          _count: { select: { checkins: true, shears: true } },
        },
      });
      const last = sheep.shears.at(0);
      const result = checkShear({
        cleanOn: fromDbDate(sheep.cleanOn),
        lastShearedOn: last ? fromDbDate(last.shearedOn) : null,
        fur: getFur(sheep._count.checkins, sheep._count.shears),
        today,
      });
      if (!result.ok) throw new ApiException(result.reason);
      await tx.shear.create({
        data: { sheepId, shearedOn: toDbDate(today), createdAt: now },
      });
      return this.readCloset(tx, sheepId);
    });
  }

  closet(sheepId: string) {
    return this.readCloset(this.prisma, sheepId);
  }

  /** 뜬 옷은 옷장에 들어간다. 입을지 선물할지는 그다음에 고른다. */
  async knit(
    sheepId: string,
    { kind, color }: { kind: KnitKind; color: KnitColor },
  ) {
    return inTransaction(this.prisma, async (tx) => {
      await lockSheep(tx, sheepId);
      if ((await this.readWool(tx, sheepId)).wool < WOOL_COST[kind]) {
        throw new ApiException('NOT_ENOUGH_WOOL');
      }
      const { id } = await tx.knit.create({
        data: { makerId: sheepId, ownerId: sheepId, kind, color },
        select: { id: true },
      });
      return { id, closet: await this.readCloset(tx, sheepId) };
    });
  }

  async gift(me: Owner, knitId: string, receiverId: string, now: Date) {
    return inTransaction(this.prisma, async (tx) => {
      // 같은 사람에게 동시에 선물해도 한 벌만 입게 받는 양부터 잠근다
      await lockSheep(tx, receiverId);
      const receiver = await tx.sheep.findUnique({
        where: { id: receiverId, roomId: me.roomId, ...ACTIVE },
        select: { id: true },
      });
      if (!receiver || receiver.id === me.id) {
        throw new ApiException('SHEEP_NOT_FOUND');
      }
      const knit = await this.lockKnit(tx, knitId, me.id);
      if (knit.makerId !== me.id || knit.giftedAt) {
        throw new ApiException('CANNOT_GIFT');
      }
      const wearing = await tx.knit.count({
        where: { ownerId: receiver.id, kind: knit.kind, worn: true },
      });
      await tx.knit.update({
        where: { id: knit.id },
        data: { ownerId: receiver.id, worn: wearing === 0, giftedAt: now },
      });
      return this.readCloset(tx, me.id);
    });
  }

  /** 같은 종류를 입고 있었으면 바꿔 입는다. */
  async setWorn(sheepId: string, knitId: string, worn: boolean) {
    return inTransaction(this.prisma, async (tx) => {
      await lockSheep(tx, sheepId);
      const { id, kind } = await this.lockKnit(tx, knitId, sheepId);
      if (worn) {
        await tx.knit.updateMany({
          where: { ownerId: sheepId, kind, worn: true, id: { not: id } },
          data: { worn: false },
        });
      }
      await tx.knit.update({ where: { id }, data: { worn } });
      return this.readCloset(tx, sheepId);
    });
  }

  private async lockKnit(tx: Tx, id: string, ownerId: string) {
    await tx.$queryRaw`SELECT id FROM knits WHERE id = ${id}::uuid FOR NO KEY UPDATE`;
    const knit = await tx.knit.findUnique({ where: { id, ownerId } });
    if (!knit) throw new ApiException('KNIT_NOT_FOUND');
    return knit;
  }

  private async readWool(tx: Tx, sheepId: string) {
    const shears = await tx.shear.count({ where: { sheepId } });
    const knitted = await tx.knit.findMany({
      where: { makerId: sheepId },
      select: { kind: true },
    });
    const kinds = knitted.map(({ kind }) => kind);
    return { shears, wool: getWool(shears, kinds) };
  }

  private async readCloset(tx: Tx, sheepId: string) {
    const { shears, wool } = await this.readWool(tx, sheepId);
    const checkins = await tx.checkin.count({ where: { sheepId } });
    const items = await tx.knit.findMany({
      where: { ownerId: sheepId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        kind: true,
        color: true,
        worn: true,
        makerId: true,
        maker: { select: { nickname: true } },
      },
    });
    return {
      wool,
      /** 지금까지 깎은 수. 0이면 양털이 한 번도 없었던 것이다 */
      shears,
      fur: getFur(checkins, shears),
      items: items.map(({ maker, makerId, ...item }) => ({
        ...item,
        /** 떠준 친구. 내가 떴으면 null */
        giftFrom: makerId === sheepId ? null : maker.nickname,
      })),
    };
  }
}
