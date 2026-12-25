import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ApiException } from '../common/api-error.js';
import { Clock } from '../common/clock.js';
import { getSheepState } from '../sheep/sheep-state.js';
import { SheepService } from '../sheep/sheep.service.js';
import { readMemberCookie, writeMemberCookie } from './member-cookie.js';
import { MemberService } from './member.service.js';
import {
  type CreateRoomInput,
  createRoomSchema,
  type JoinInput,
  joinSchema,
  type RecoverInput,
  recoverSchema,
  type SeenInput,
  seenSchema,
  type UpdateMeInput,
  updateMeSchema,
} from './rooms.schema.js';
import { RoomsService } from './rooms.service.js';

const MINUTE = 60_000;

@Controller('rooms')
export class RoomsController {
  constructor(
    private readonly rooms: RoomsService,
    private readonly members: MemberService,
    private readonly sheep: SheepService,
    private readonly clock: Clock,
  ) {}

  @Post()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60 * MINUTE } })
  async create(@Body({ schema: createRoomSchema }) { name }: CreateRoomInput) {
    return this.rooms.create(name);
  }

  @Get(':code')
  async view(
    @Param('code') code: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const room = await this.rooms.find(code);
    const token = readMemberCookie(req, code);
    const viewer = await this.members.findByToken(room.id, token);
    // 들어올 때마다 유효기간을 다시 1년으로 늘린다
    if (viewer && token) writeMemberCookie(res, code, token);
    return this.rooms.view(room, viewer, this.clock.today());
  }

  @Post(':code/sheep')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 10 * MINUTE } })
  async join(
    @Param('code') code: string,
    @Body({ schema: joinSchema }) input: JoinInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const room = await this.rooms.find(code);
    if (await this.members.findByToken(room.id, readMemberCookie(req, code))) {
      throw new ApiException('ALREADY_JOINED');
    }
    const result = await this.sheep.join(room.id, input, this.clock.today());
    if (!result.ok) throw new ApiException(result.reason);
    writeMemberCookie(res, code, result.token);
    // 토큰 원문은 되찾기 링크를 만들 수 있게 여기서 한 번만 준다
    return { sheepId: result.sheepId, token: result.token };
  }

  @Post(':code/recover')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 10 * MINUTE } })
  async recover(
    @Param('code') code: string,
    @Body({ schema: recoverSchema }) { token, replace }: RecoverInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const room = await this.rooms.find(code);
    const recovered = await this.members.findByToken(room.id, token);
    if (!recovered) throw new ApiException('INVALID_TOKEN');
    const current = await this.members.findByToken(
      room.id,
      readMemberCookie(req, code),
    );
    if (current && current.id !== recovered.id && !replace) {
      throw new ApiException('HAS_OTHER_SHEEP');
    }
    writeMemberCookie(res, code, token);
    return { sheepId: recovered.id };
  }

  @Patch(':code/me')
  async updateMe(
    @Param('code') code: string,
    @Body({ schema: updateMeSchema }) input: UpdateMeInput,
    @Req() req: Request,
  ) {
    const me = await this.requireMember(req, code);
    const result = await this.sheep.updateProfile(me.id, input);
    if (!result.ok) throw new ApiException(result.reason);
    return { nickname: result.nickname, goal: result.goal };
  }

  @Post(':code/me/checkin')
  @HttpCode(200)
  async checkin(@Param('code') code: string, @Req() req: Request) {
    const me = await this.requireMember(req, code);
    const today = this.clock.today();
    await this.sheep.checkin(me.id, today);
    return { state: getSheepState(today, today) };
  }

  @Post(':code/sheep/:id/wash')
  @HttpCode(200)
  async wash(
    @Param('code') code: string,
    @Param('id') targetId: string,
    @Req() req: Request,
  ) {
    const me = await this.requireMember(req, code);
    if (!z.uuid().safeParse(targetId).success) {
      throw new ApiException('SHEEP_NOT_FOUND');
    }
    const today = this.clock.today();
    const result = await this.sheep.wash({ washerId: me.id, targetId }, today);
    if (!result.ok) {
      // 다른 방에 있는 양인지는 알려주지 않는다
      throw new ApiException(
        result.reason === 'OTHER_ROOM' ? 'SHEEP_NOT_FOUND' : result.reason,
      );
    }
    return { state: getSheepState(result.cleanOn, today) };
  }

  @Get(':code/me/washes')
  async washes(@Param('code') code: string, @Req() req: Request) {
    const me = await this.requireMember(req, code);
    return { washes: await this.rooms.unseenWashes(me.id) };
  }

  @Post(':code/me/washes/seen')
  @HttpCode(204)
  async markSeen(
    @Param('code') code: string,
    @Body({ schema: seenSchema }) { ids }: SeenInput,
    @Req() req: Request,
  ) {
    const me = await this.requireMember(req, code);
    await this.rooms.markWashesSeen(me.id, ids);
  }

  private async requireMember(req: Request, code: string) {
    const room = await this.rooms.find(code);
    return this.members.require(room.id, readMemberCookie(req, code));
  }
}
