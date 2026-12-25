import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { SheepService } from './sheep.service.js';

@Module({
  imports: [PrismaModule],
  providers: [SheepService],
  exports: [SheepService],
})
export class SheepModule {}
