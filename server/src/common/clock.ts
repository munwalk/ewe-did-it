import { Injectable } from '@nestjs/common';
import { type DateString, todayInSeoul } from '../sheep/seoul-date.js';

/** 요청 하나에서 오늘을 한 번만 읽고 넘겨준다. 테스트에서는 바꿔 끼운다. */
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }

  today(): DateString {
    return todayInSeoul(this.now());
  }
}
