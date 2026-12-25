import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { BadgesService } from '../badges/badges.service.js';
import { ApiException, type ApiErrorCode } from '../common/api-error.js';
import { Clock } from '../common/clock.js';
import { KnitsService } from '../knits/knits.service.js';
import { getSheepLook } from '../sheep/sheep-state.js';
import { SheepService } from '../sheep/sheep.service.js';
import { readMemberCookie } from './member-cookie.js';
import { MemberService } from './member.service.js';
import { NewsService } from './news.service.js';
import {
  type CheckinInput,
  checkinSchema,
  type GiftInput,
  giftSchema,
  type KnitInput,
  knitSchema,
  type MedalsSeenInput,
  medalsSeenSchema,
  type PlayInput,
  playSchema,
  type SeenInput,
  seenSchema,
  type UpdateMeInput,
  updateMeSchema,
  type WornInput,
  wornSchema,
} from './rooms.schema.js';
import { RoomsService } from './rooms.service.js';

/** 주소에 들어온 id. 모양이 틀리면 없는 것으로 답한다 */
export function uuidOr(code: ApiErrorCode, id: string): string {
  if (!z.uuid().safeParse(id).success) throw new ApiException(code);
  return id;
}

/** 내 양이 있어야 할 수 있는 것들. 쿠키로 내 양을 찾는다 */
@Controller('rooms/:code/me')
export class MeController {
  constructor(
    private readonly rooms: RoomsService,
    private readonly members: MemberService,
    private readonly sheep: SheepService,
    private readonly news: NewsService,
    private readonly knits: KnitsService,
    private readonly badges: BadgesService,
    private readonly clock: Clock,
  ) {}

  @Patch()
  async update(
    @Param('code') code: string,
    @Body({ schema: updateMeSchema }) input: UpdateMeInput,
    @Req() req: Request,
  ) {
    const me = await this.me(req, code);
    const result = await this.sheep.updateProfile(me.id, input);
    if (!result.ok) throw new ApiException(result.reason);
    return { nickname: result.nickname, goal: result.goal };
  }

  /** 설정에서 되찾기 링크를 만들 때. 내 쿠키에 있는 토큰을 그대로 돌려준다 */
  @Post('recovery')
  @HttpCode(200)
  async recovery(@Param('code') code: string, @Req() req: Request) {
    await this.me(req, code);
    return { token: readMemberCookie(req, code) };
  }

  @Post('checkin')
  @HttpCode(200)
  async checkin(
    @Param('code') code: string,
    @Body({ schema: checkinSchema }) { bath }: CheckinInput,
    @Req() req: Request,
  ) {
    const me = await this.me(req, code);
    const today = this.clock.today();
    const { lastShearedOn } = await this.sheep.checkin(me.id, today, bath);
    return { state: getSheepLook(today, lastShearedOn, today) };
  }

  @Get('news')
  async listNews(@Param('code') code: string, @Req() req: Request) {
    const me = await this.me(req, code);
    return { news: await this.news.list(me.id, this.clock.today()) };
  }

  @Post('news/seen')
  @HttpCode(204)
  async markNewsSeen(
    @Param('code') code: string,
    @Body({ schema: seenSchema }) { ids }: SeenInput,
    @Req() req: Request,
  ) {
    const me = await this.me(req, code);
    await this.news.markSeen(me.id, ids, this.clock.now());
  }

  @Post('shear')
  @HttpCode(200)
  async shear(@Param('code') code: string, @Req() req: Request) {
    const me = await this.me(req, code);
    return this.knits.shear(me.id, this.clock.today());
  }

  @Get('closet')
  async closet(@Param('code') code: string, @Req() req: Request) {
    const me = await this.me(req, code);
    return this.knits.closet(me.id);
  }

  @Post('knits')
  async knit(
    @Param('code') code: string,
    @Body({ schema: knitSchema }) input: KnitInput,
    @Req() req: Request,
  ) {
    const me = await this.me(req, code);
    return this.knits.knit(me.id, input);
  }

  @Post('knits/:id/gift')
  @HttpCode(200)
  async gift(
    @Param('code') code: string,
    @Param('id') id: string,
    @Body({ schema: giftSchema }) { sheepId }: GiftInput,
    @Req() req: Request,
  ) {
    const me = await this.me(req, code);
    return this.knits.gift(
      me,
      uuidOr('KNIT_NOT_FOUND', id),
      sheepId,
      this.clock.now(),
    );
  }

  @Put('knits/:id/worn')
  async wear(
    @Param('code') code: string,
    @Param('id') id: string,
    @Body({ schema: wornSchema }) { worn }: WornInput,
    @Req() req: Request,
  ) {
    const me = await this.me(req, code);
    return this.knits.setWorn(me.id, uuidOr('KNIT_NOT_FOUND', id), worn);
  }

  @Get('badges')
  async listBadges(@Param('code') code: string, @Req() req: Request) {
    const me = await this.me(req, code);
    return this.badges.list(me.id);
  }

  @Post('badges/seen')
  @HttpCode(204)
  async markMedalsSeen(
    @Param('code') code: string,
    @Body({ schema: medalsSeenSchema }) { tiers }: MedalsSeenInput,
    @Req() req: Request,
  ) {
    const me = await this.me(req, code);
    await this.badges.markSeen(me.id, tiers);
  }

  @Post('plays')
  @HttpCode(204)
  async play(
    @Param('code') code: string,
    @Body({ schema: playSchema }) { kind }: PlayInput,
    @Req() req: Request,
  ) {
    const me = await this.me(req, code);
    await this.badges.play(me.id, kind, this.clock.today());
  }

  private async me(req: Request, code: string) {
    const room = await this.rooms.find(code);
    return this.members.require(room.id, readMemberCookie(req, code));
  }
}
