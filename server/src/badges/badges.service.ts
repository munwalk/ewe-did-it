import { Injectable } from '@nestjs/common';
import type { PlayKind } from '../generated/prisma/client.js';
import { toDbDate } from '../prisma/db-date.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { inTransaction, lockSheep, type Tx } from '../prisma/transaction.js';
import type { DateString } from '../sheep/seoul-date.js';
import {
  BADGE_KEYS,
  type BadgeCounts,
  countMedals,
  getNewMedals,
  getTier,
  getTiers,
  MEDAL_STEPS,
  mergeSeen,
  type SeenMedals,
} from './medal-rule.js';

/** 메달은 저장하지 않고 횟수에서 계산한다. 어디까지 축하를 봤는지만 저장한다. */
@Injectable()
export class BadgesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(sheepId: string) {
    const counts = await this.count(this.prisma, sheepId);
    return {
      badges: BADGE_KEYS.map((key) => ({
        key,
        count: counts[key],
        steps: MEDAL_STEPS[key],
        tier: getTier(key, counts[key]),
      })),
    };
  }

  /** 들판에서 보여줄 것: 받은 메달 수, 배지마다 받은 단계, 아직 축하를 안 본 메달 */
  async summary(sheepId: string) {
    const [counts, { medalsSeen }] = await Promise.all([
      this.count(this.prisma, sheepId),
      this.prisma.sheep.findUniqueOrThrow({
        where: { id: sheepId },
        select: { medalsSeen: true },
      }),
    ]);
    return {
      medals: countMedals(counts),
      tiers: getTiers(counts),
      newMedals: getNewMedals(counts, (medalsSeen ?? {}) as SeenMedals),
      /** 축하를 한 번도 안 봤다. 새 메달이 여러 개면 한 번에 알린다 */
      firstMedals: medalsSeen === null,
    };
  }

  async countMedals(tx: Tx, sheepId: string) {
    return countMedals(await this.count(tx, sheepId));
  }

  async markSeen(sheepId: string, sent: SeenMedals) {
    await inTransaction(this.prisma, async (tx) => {
      await lockSheep(tx, sheepId);
      const { medalsSeen } = await tx.sheep.findUniqueOrThrow({
        where: { id: sheepId },
        select: { medalsSeen: true },
      });
      const counts = await this.count(tx, sheepId);
      const seen = mergeSeen(counts, (medalsSeen ?? {}) as SeenMedals, sent);
      await tx.sheep.update({
        where: { id: sheepId },
        data: { medalsSeen: seen },
      });
    });
  }

  /** 하루 한 번만 센다. 이미 있으면 그냥 성공이다. */
  async play(sheepId: string, kind: PlayKind, today: DateString) {
    await this.prisma.play.createMany({
      data: { sheepId, kind, doneOn: toDbDate(today) },
      skipDuplicates: true,
    });
  }

  private async count(tx: Tx, sheepId: string): Promise<BadgeCounts> {
    const [row] = await tx.$queryRaw<BadgeCounts[]>`
      SELECT
        (SELECT count(*) FROM checkins WHERE sheep_id = me.id)::int AS checkin,
        (SELECT count(*) FROM washes WHERE washer_id = me.id)::int AS wash_friend,
        (SELECT count(*) FROM checkins WHERE sheep_id = me.id AND bathed)::int AS bath,
        (SELECT count(*) FROM shears WHERE sheep_id = me.id)::int AS shear,
        (SELECT count(*) FROM plays WHERE sheep_id = me.id AND kind = 'pet')::int AS pet,
        (SELECT count(*) FROM knits WHERE maker_id = me.id)::int AS knit,
        (SELECT count(*) FROM knits WHERE maker_id = me.id AND gifted_at IS NOT NULL)::int AS gift,
        (SELECT count(*) FROM plays WHERE sheep_id = me.id AND kind = 'shake')::int AS shake
      FROM (SELECT ${sheepId}::uuid AS id) me`;
    return row;
  }
}
