import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { ErrorFilter } from './common/error.filter.js';
import { HealthController } from './common/health.controller.js';
import { RoomsModule } from './rooms/rooms.module.js';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), RoomsModule],
  controllers: [HealthController],
  providers: [{ provide: APP_FILTER, useClass: ErrorFilter }],
})
export class AppModule {}
