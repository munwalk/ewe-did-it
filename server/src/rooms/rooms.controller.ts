import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { ApiException } from '../common/api-error.js';
import { ClientThrottlerGuard } from '../common/client-throttler.guard.js';
import { Clock } from '../common/clock.js';
import { PresenceService } from '../sheep/presence.service.js';
import { todayInSeoul } from '../sheep/seoul-date.js';
import { getSheepState } from '../sheep/sheep-state.js';
import { SheepService } from '../sheep/sheep.service.js';
import { readMemberCookie, writeMemberCookie } from './member-cookie.js';
import { uuidOr } from './me.controller.js';
import { MemberService } from './member.service.js';
import {
  type CreateRoomInput,
  createRoomSchema,
  type JoinInput,
  joinSchema,
  type RecoverInput,
  recoverSchema,
} from './rooms.schema.js';
import { RoomsService } from './rooms.service.js';

const MINUTE = 60_000;

@Controller('rooms')
export class RoomsController {
  constructor(
    private readonly rooms: RoomsService,
    private readonly members: MemberService,
    private readonly sheep: SheepService,
    private readonly presence: PresenceService,
    private readonly clock: Clock,
  ) {}

  @Post()
  @UseGuards(ClientThrottlerGuard)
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
    // 따로 읽으면 그 사이에 자정이 지날 수 있다
    const now = this.clock.now();
    const today = todayInSeoul(now);
    if (viewer?.resting) {
      // 쉬던 양은 주인이 오면 저절로 다시 들판에 선다
      const back = await this.presence.comeBack(viewer, now);
      if (!back.ok) {
        const { reason } = back;
        // 그새 다른 기기에서 방을 나갔으면 처음 온 사람과 같다
        const resting =
          reason === 'NOT_JOINED' ? undefined : { sheepId: viewer.id, reason };
        return this.rooms.view(room, null, today, now, resting);
      }
    } else if (viewer) await this.presence.seen(viewer.id, today, now);
    return this.rooms.view(room, viewer, today, now);
  }

  @Post(':code/sheep')
  @UseGuards(ClientThrottlerGuard)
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
    const result = await this.sheep.join(
      room.id,
      input,
      this.clock.today(),
      this.clock.now(),
    );
    if (!result.ok) throw new ApiException(result.reason);
    writeMemberCookie(res, code, result.token);
    // 토큰 원문은 되찾기 링크를 만들 수 있게 여기서 한 번만 준다
    return { sheepId: result.sheepId, token: result.token };
  }

  @Post(':code/recover')
  @HttpCode(200)
  @UseGuards(ClientThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 10 * MINUTE } })
  async recover(
    @Param('code') code: string,
    @Body({ schema: recoverSchema }) { token, replace }: RecoverInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const room = await this.rooms.find(code);
    const recovered = await this.members.findByToken(room.id, token);
    if (!recovered) {
      throw new ApiException(
        (await this.members.hasLeft(room.id, token))
          ? 'SHEEP_LEFT'
          : 'INVALID_TOKEN',
      );
    }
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

  @Post(':code/sheep/:id/wash')
  @HttpCode(200)
  async wash(
    @Param('code') code: string,
    @Param('id') targetId: string,
    @Req() req: Request,
  ) {
    const room = await this.rooms.find(code);
    const me = await this.members.require(room.id, readMemberCookie(req, code));
    const today = this.clock.today();
    const result = await this.sheep.wash(
      { washerId: me.id, targetId: uuidOr('SHEEP_NOT_FOUND', targetId) },
      today,
    );
    if (!result.ok) {
      if (result.reason === 'ALREADY_WASHED') {
        // 동시에 씻겼으면 누가 먼저 씻겼는지 알려준다
        const last = await this.sheep.lastWash(targetId);
        throw new ApiException('ALREADY_WASHED', undefined, {
          washedBy: last?.washedBy,
          state: last && getSheepState(last.dueOn, today),
        });
      }
      // 다른 방에 있는 양인지는 알려주지 않는다
      throw new ApiException(
        result.reason === 'OTHER_ROOM' ? 'SHEEP_NOT_FOUND' : result.reason,
      );
    }
    return { state: getSheepState(result.dueOn, today) };
  }

  /** 오래 안 온 친구의 양을 쉬게 한다. 주인이 오면 저절로 돌아온다 */
  @Post(':code/sheep/:id/rest')
  @HttpCode(204)
  async rest(
    @Param('code') code: string,
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    const room = await this.rooms.find(code);
    await this.members.require(room.id, readMemberCookie(req, code));
    const result = await this.presence.rest(
      { id: uuidOr('SHEEP_NOT_FOUND', id), roomId: room.id },
      this.clock.today(),
      this.clock.now(),
    );
    if (!result.ok) throw new ApiException(result.reason);
  }
}
