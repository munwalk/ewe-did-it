/**
 * 놀이터의 시계. 이 프로그램 안의 Date를 통째로 옮긴다.
 * 앱의 Clock만 바꾸면 Prisma가 적는 created_at은 진짜 시간으로 남아서 서로 어긋난다.
 */
const RealDate = Date;
let shift = 0;

class PlayDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(RealDate.now() + shift);
    else super(...args);
  }
  static now() {
    return RealDate.now() + shift;
  }
  static [Symbol.hasInstance](value) {
    return Object.prototype.toString.call(value) === '[object Date]';
  }
}
globalThis.Date = PlayDate;

export const now = () => new Date();

/** null이면 진짜 시간으로 돌아온다 */
export function moveTo(time) {
  shift = time === null ? 0 : new RealDate(time).getTime() - RealDate.now();
}
