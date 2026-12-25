import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/api-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashToken } from '../sheep/token.js';

export interface Member {
  id: string;
  roomId: string;
}

/** 토큰으로 이 방에 있는 내 양을 찾는다. */
@Injectable()
export class MemberService {
  constructor(private readonly prisma: PrismaService) {}

  /** 다른 방의 토큰이면 찾지 못한다. */
  async findByToken(
    roomId: string,
    token: string | null,
  ): Promise<Member | null> {
    if (token === null) return null;
    return this.prisma.sheep.findUnique({
      where: { tokenHash: hashToken(token), roomId },
      select: { id: true, roomId: true },
    });
  }

  async require(roomId: string, token: string | null): Promise<Member> {
    const member = await this.findByToken(roomId, token);
    if (!member) throw new ApiException('NOT_JOINED');
    return member;
  }
}
