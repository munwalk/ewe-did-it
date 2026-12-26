import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';

/** 테스트에서는 바꿔 끼운다. */
@Injectable()
export class Dice {
  /** 0부터 sides - 1까지 하나 */
  roll(sides: number): number {
    return randomInt(sides);
  }
}
