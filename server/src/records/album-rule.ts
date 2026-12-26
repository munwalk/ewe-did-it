import type { DateString } from '../sheep/seoul-date.js';

/** 한 해에 10번 넘게 해야 앨범이 생긴다 */
export const MIN_CHECKINS = 11;

/** 12월 20일부터 다음 해 1월 31일까지 볼 수 있다. 1월에는 지난해 앨범이다 */
export function albumYear(today: DateString): number | null {
  const [year, month, day] = today.split('-').map(Number);
  if (month === 12 && day >= 20) return year;
  return month === 1 ? year - 1 : null;
}

/** 그 해의 첫날과 마지막 날 */
export const yearRange = (year: number): [DateString, DateString] => [
  `${year}-01-01`,
  `${year}-12-31`,
];

/** 가장 많은 것. 같으면 먼저 나온 것이다 */
function most<T>(all: T[]): { value: T; count: number } | null {
  const counts = new Map<T, number>();
  for (const one of all) counts.set(one, (counts.get(one) ?? 0) + 1);
  let best: { value: T; count: number } | null = null;
  for (const [value, count] of counts)
    if (!best || count > best.count) best = { value, count };
  return best;
}

/** 인증을 가장 많이 한 달(1~12). 하나도 없으면 null */
export const bestMonth = (dates: DateString[]): number | null =>
  most(dates.toSorted().map((date) => Number(date.slice(5, 7))))?.value ?? null;

export function topWasher(washes: { washerId: string; createdAt: Date }[]) {
  const best = most(
    washes
      .toSorted((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map(({ washerId }) => washerId),
  );
  return best && { washerId: best.value, count: best.count };
}

export interface AlbumSheep {
  id: string;
  joinedOn: DateString;
  /** 방에서 나갔거나 쉬기 시작한 날. 그날부터 빼고 센다 */
  goneOn: DateString | null;
}

/**
 * 그날까지 들어와 있던 양이 모두 인증한 날. 내가 들어온 다음만 센다.
 * 요일을 바꾼 기록이 없어서 쉬는 날은 따지지 않는다
 */
export function countTogetherDays(
  myId: string,
  flock: AlbumSheep[],
  checkins: { sheepId: string; doneOn: DateString }[],
  [first, last]: readonly [DateString, DateString],
): number {
  const byDay = new Map<DateString, Set<string>>();
  for (const { sheepId, doneOn } of checkins) {
    if (doneOn < first || doneOn > last) continue;
    byDay.set(doneOn, (byDay.get(doneOn) ?? new Set()).add(sheepId));
  }
  let days = 0;
  for (const [day, did] of byDay) {
    const here = flock.filter(
      ({ joinedOn, goneOn }) =>
        joinedOn <= day && (goneOn === null || day < goneOn),
    );
    const together =
      here.length > 1 &&
      here.some(({ id }) => id === myId) &&
      here.every(({ id }) => did.has(id));
    if (together) days++;
  }
  return days;
}
