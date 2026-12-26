import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { BadgesService } from '../badges/badges.service.js';
import { ApiException, type ApiErrorCode } from '../common/api-error.js';
import { Clock } from '../common/clock.js';
import { KnitsService } from '../knits/knits.service.js';
import { AlbumService } from '../records/album.service.js';
import { StampsService } from '../records/stamps.service.js';
import { todayInSeoul } from '../sheep/seoul-date.js';
import { getSheepLook } from '../sheep/sheep-state.js';
import { SheepService } from '../sheep/sheep.service.js';
import { PresenceService } from '../sheep/presence.service.js';
import { clearMemberCookie, readMemberCookie } from './member-cookie.js';
import { MemberService } from './member.service.js';
import { NewsService } from './news.service.js';
import {
  type CheckinInput,
  checkinSchema,
  type ComeBackInput,
  comeBackSchema,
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
    private readonly presence: PresenceService,
    private readonly news: NewsService,
    private readonly knits: KnitsService,
    private readonly badges: BadgesService,
    private readonly stamps: StampsService,
    private readonly album: AlbumService,
    private readonly clock: Clock,
  ) {}

  @Patch()
  async update(
    @Param('code') code: string,
    @Body({ schema: updateMeSchema }) input: UpdateMeInput,
    @Req() req: Request,
  ) {
    const me = await this.me(req, code);
    const result = await this.sheep.updateProfile(
      me.id,
      input,
      this.clock.today(),
    );
    if (!result.ok) throw new ApiException(result.reason);
    const { nickname, goal, days, restingToday } = result;
    return { nickname, goal, days, restingToday };
  }

  /** 방에서 나간다. 쿠키와 되찾기 링크는 못 쓰게 된다 */
  @Delete()
  @HttpCode(204)
  async leave(
    @Param('code') code: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const me = await this.me(req, code);
    await this.presence.leave(me.id, this.clock.now());
    clearMemberCookie(res, code);
  }

  /** 쉬던 양이 돌아올 때 이름이 겹치면 이름만 새로 정한다 */
  @Post('return')
  @HttpCode(204)
  async comeBack(
    @Param('code') code: string,
    @Body({ schema: comeBackSchema }) { nickname }: ComeBackInput,
    @Req() req: Request,
  ) {
    const room = await this.rooms.find(code);
    const me = await this.members.findByToken(
      room.id,
      readMemberCookie(req, code),
    );
    if (!me) throw new ApiException('NOT_JOINED');
    const result = await this.presence.comeBack(me, this.clock.now(), nickname);
    if (!result.ok) throw new ApiException(result.reason);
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
    const { lastShearedOn } = await this.sheep.checkin(
      me.id,
      today,
      bath,
      this.clock.now(),
    );
    // 방금 했으니 밀린 날이 없다
    return { state: getSheepLook(today, lastShearedOn, today) };
  }

  /** 방금 누른 "오늘 했어요" 취소 */
  @Delete('checkin')
  async undoCheckin(@Param('code') code: string, @Req() req: Request) {
    const me = await this.me(req, code);
    const now = this.clock.now();
    const today = todayInSeoul(now);
    const undone = await this.sheep.undoCheckin(me.id, now, today);
    if (!undone) throw new ApiException('CANNOT_UNDO');
    return {
      state: getSheepLook(undone.dueOn, undone.lastShearedOn, today),
      restingToday: undone.restingToday,
    };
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
    return this.knits.shear(me.id, this.clock.today(), this.clock.now());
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

  @Get('stamps')
  async listStamps(
    @Param('code') code: string,
    @Query('month') month: unknown,
    @Req() req: Request,
  ) {
    const me = await this.me(req, code);
    // 같은 이름을 두 번 보내면 글자가 아니라 목록이 온다
    const asked = typeof month === 'string' ? month : '';
    return this.stamps.list(me.id, asked, this.clock.today());
  }

  @Get('album')
  async viewAlbum(
    @Param('code') code: string,
    @Query('year') year: unknown,
    @Req() req: Request,
  ) {
    const me = await this.me(req, code);
    // 숫자가 아니면 어느 해와도 같지 않아서 없는 앨범이 된다
    return this.album.view(me, Number(year), this.clock.today());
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
