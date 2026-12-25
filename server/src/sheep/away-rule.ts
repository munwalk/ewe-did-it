import { type DateString, daysBetween, todayInSeoul } from './seoul-date.js';

/** 방을 안 연 지 이만큼 넘은 친구만 쉬게 할 수 있다 */
const REST_AFTER_DAYS = 7;

/** 방을 마지막으로 연 날부터 며칠 지났는지. 목표를 했는지와는 상관없다 */
export const daysAway = (lastSeenAt: Date, today: DateString) =>
  daysBetween(todayInSeoul(lastSeenAt), today);

export const canRest = (lastSeenAt: Date, today: DateString) =>
  daysAway(lastSeenAt, today) > REST_AFTER_DAYS;
