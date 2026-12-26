import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { ApiException } from '../common/api-error.js';
import { Clock } from '../common/clock.js';
import { Dice } from '../common/dice.js';
import { BadgesService } from '../badges/badges.service.js';
import { KnitsService } from '../knits/knits.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AlbumService } from '../records/album.service.js';
import { StampsService } from '../records/stamps.service.js';
import { SheepModule } from '../sheep/sheep.module.js';
import { MeController } from './me.controller.js';
import { MemberService } from './member.service.js';
import { MyRoomsController } from './my-rooms.controller.js';
import { MyRoomsService } from './my-rooms.service.js';
import { NewsService } from './news.service.js';
import { RoomsController } from './rooms.controller.js';
import { RoomsService } from './rooms.service.js';

@Module({
  imports: [
    PrismaModule,
    SheepModule,
    // 횟수는 서버 메모리에서 IP마다 센다. 실제 한도는 컨트롤러의 @Throttle에 있다
    ThrottlerModule.forRoot([{ limit: 30, ttl: 60_000 }]),
  ],
  controllers: [RoomsController, MeController, MyRoomsController],
  providers: [
    AlbumService,
    Clock,
    Dice,
    BadgesService,
    KnitsService,
    MemberService,
    MyRoomsService,
    NewsService,
    RoomsService,
    StampsService,
    {
      provide: APP_PIPE,
      useValue: new StandardSchemaValidationPipe({
        exceptionFactory: (issues) =>
          new ApiException('INVALID_INPUT', issues[0]?.message),
      }),
    },
  ],
})
export class RoomsModule {}
