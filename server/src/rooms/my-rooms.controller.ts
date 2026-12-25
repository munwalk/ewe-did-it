import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Clock } from '../common/clock.js';
import { readAllMemberCookies } from './member-cookie.js';
import { MyRoomsService } from './my-rooms.service.js';

@Controller('me/rooms')
export class MyRoomsController {
  constructor(
    private readonly myRooms: MyRoomsService,
    private readonly clock: Clock,
  ) {}

  @Get()
  async list(@Req() req: Request) {
    const cookies = readAllMemberCookies(req);
    return { rooms: await this.myRooms.list(cookies, this.clock.today()) };
  }
}
