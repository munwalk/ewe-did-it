import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SheepModule } from './sheep/sheep.module.js';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), SheepModule],
})
export class AppModule {}
