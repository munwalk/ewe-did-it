import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/api-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashToken } from '../sheep/token.js';

export interface Member {
  id: string;
  roomId: string;
}

export interface FoundMember extends Member {
  /** 오래 안 와서 친구가 쉬게 했다 */
  resting: boolean;
}

/** 토큰으로 이 방에 있는 내 양을 찾는다. */
@Injectable()
export class MemberService {
  constructor(private readonly prisma: PrismaService) {}

  /** 다른 방의 토큰이거나 방에서 나갔으면 찾지 못한다. 쉬는 양은 찾는다. */
  async findByToken(
    roomId: string,
    token: string | null,
  ): Promise<FoundMember | null> {
    if (token === null) return null;
    const sheep = await this.prisma.sheep.findUnique({
      where: { tokenHash: hashToken(token), roomId, leftAt: null },
      select: { id: true, roomId: true, restingAt: true },
    });
    return (
      sheep && {
        id: sheep.id,
        roomId: sheep.roomId,
        resting: sheep.restingAt !== null,
      }
    );
  }

  /** 방에서 나간 양의 토큰인지 */
  async hasLeft(roomId: string, token: string): Promise<boolean> {
    const count = await this.prisma.sheep.count({
      where: { tokenHash: hashToken(token), roomId, leftAt: { not: null } },
    });
    return count > 0;
  }

  /** 들판에 있는 내 양. 쉬는 중이면 방을 다시 열어야 돌아온다. */
  async require(roomId: string, token: string | null): Promise<Member> {
    const member = await this.findByToken(roomId, token);
    if (!member) throw new ApiException('NOT_JOINED');
    if (member.resting) throw new ApiException('RESTING');
    return { id: member.id, roomId: member.roomId };
  }
}
