import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PresenceService } from './presence.service.js';
import { SheepService } from './sheep.service.js';

@Module({
  imports: [PrismaModule],
  providers: [SheepService, PresenceService],
  exports: [SheepService, PresenceService],
})
export class SheepModule {}
