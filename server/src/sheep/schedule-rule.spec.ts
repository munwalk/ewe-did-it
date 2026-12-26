import {
  dueAfterChange,
  dueAfterCheckin,
  EVERY_DAY,
  firstDayFrom,
  isRestingToday,
} from './schedule-rule.js';
import { addDays, daysBetween } from './seoul-date.js';
import { getSheepState } from './sheep-state.js';
import { checkWash } from './wash-rule.js';

const [MON, TUE, WED, THU, FRI, SAT, SUN] = [1, 2, 4, 8, 16, 32, 64];
const MWF = MON + WED + FRI;
/** 2027-01-04는 월요일이다 */
const monday = '2027-01-04';
const week = (day: number) => addDays(monday, day);

/** 월요일부터 하루씩 지나면서 그날 저녁의 상태를 본다. did는 한 날(월=0) */
function states(days: number, did: number[], length: number) {
  let dueOn = monday;
  return Array.from({ length }, (_, day) => {
    if (did.includes(day)) dueOn = dueAfterCheckin(week(day), days);
    return getSheepState(dueOn, week(day));
  });
}
const [O, D, X, S] = ['fluffy', 'dusty', 'dirty', 'sulky'];

describe('월, 수, 금일 때', () => {
  it('다 하면 쉬는 날에도 뽀송하다', () => {
    expect(states(MWF, [0, 2, 4], 7)).toEqual([O, O, O, O, O, O, O]);
  });
  it('수요일 것을 목요일에 대신 해도 된다', () => {
    expect(states(MWF, [0, 3, 4], 7)).toEqual([O, O, O, O, O, O, O]);
  });
  it('수요일부터 안 하면 쉬는 날도 세어서 다음 수요일에 삐진다', () => {
    const all = states(MWF, [0], 10);
    expect(all.slice(0, 7)).toEqual([O, O, O, D, D, X, X]);
    expect(all[9]).toBe(S);
  });
});

describe('다음에 해야 하는 날', () => {
  it.each([
    ['일요일만, 월요일에', SUN, 0, 6],
    ['일요일만, 일요일에 하면 다음 주', SUN, 6, 13],
    ['월요일만, 월요일에 하면 다음 주', MON, 0, 7],
    ['주말만, 금요일에', SAT + SUN, 4, 5],
    ['주말만, 토요일에', SAT + SUN, 5, 6],
    ['주말만, 일요일에 하면 다음 주 토요일', SAT + SUN, 6, 12],
    ['쉬는 화요일에 해도 수요일은 해야 한다', MWF, 1, 2],
    ['금요일에 하면 다음 월요일', MWF, 4, 7],
  ])('%s', (_name, days, on, due) => {
    expect(dueAfterCheckin(week(on), days)).toBe(week(due));
  });

  it('해가 바뀌어도 이어진다', () => {
    // 2026-12-31은 목요일이다
    expect(dueAfterCheckin('2026-12-31', THU)).toBe('2027-01-07');
    expect(firstDayFrom('2026-12-31', THU)).toBe('2026-12-31');
  });

  it('요일이 어떻게 섞여도 7일 안에 있는 가장 빠른 하는 날이다', () => {
    for (let days = 1; days <= EVERY_DAY; days++) {
      for (let from = 0; from < 7; from++) {
        const due = firstDayFrom(week(from), days);
        const gap = daysBetween(week(from), due);
        const works = (day: number) => ((days >> (day % 7)) & 1) === 1;
        expect(gap).toBeLessThan(7);
        expect(works(from + gap)).toBe(true);
        for (let i = 0; i < gap; i++) expect(works(from + i)).toBe(false);
      }
    }
  });
});

it('주 1번이면 안 한 다음 날부터 하루씩 센다', () => {
  const all = states(SUN, [0], 14);
  expect(all.slice(0, 7)).toEqual([O, O, O, O, O, O, O]);
  expect(all.slice(7)).toEqual([D, D, X, X, X, X, S]);
});

describe('씻김', () => {
  // 목요일에 씻긴다
  const today = week(3);
  const wash = (missedDays: number) =>
    checkWash({
      washer: { id: 'friend', roomId: 'room' },
      target: {
        id: 'me',
        roomId: 'room',
        dueOn: addDays(today, -missedDays),
        days: MWF,
        lastCheckinOn: null,
        lastWashedOn: null,
      },
      today,
    });
  it.each([
    ['삐짐 → 꼬질은 오늘 - 3일', 7, -3, X],
    ['꼬질 → 먼지는 오늘 - 1일', 3, -1, D],
    ['먼지 → 뽀송은 오늘부터 첫 하는 날', 1, 1, O],
  ])('%s', (_name, missedDays, due, state) => {
    const dueOn = addDays(today, due);
    expect(wash(missedDays)).toEqual({ ok: true, dueOn });
    expect(getSheepState(dueOn, today)).toBe(state);
  });
});

describe('쉬는 날', () => {
  const resting = (day: number, dueOn: string, checkedInToday = false) =>
    isRestingToday({ days: MWF, dueOn, checkedInToday }, week(day));

  it('하는 요일이 아니고, 아직 안 했고, 밀리지 않았을 때만이다', () => {
    expect(resting(1, week(2))).toBe(true);
    expect(resting(2, week(2))).toBe(false);
    expect(resting(1, week(2), true)).toBe(false);
  });
  it('이미 더러우면 쉬는 요일이어도 쉬는 날이 아니다', () => {
    expect(resting(3, week(2))).toBe(false);
  });
  it('씻겨서 다시 뽀송해지면 쉬는 날이다', () => {
    expect(resting(3, week(4))).toBe(true);
  });
});

describe('요일 바꾸기', () => {
  const today = week(1);
  const change = (missed: number, days: number, checkedInToday = false) =>
    dueAfterChange(
      { dueOn: addDays(today, -missed), checkedInToday, joinedToday: false },
      days,
      today,
    );
  it('오늘 했으면 내일부터 첫 하는 날', () => {
    expect(change(-1, TUE, true)).toBe(week(8));
    expect(change(-1, MWF, true)).toBe(week(2));
  });
  it('오늘 안 했고 뽀송하면 오늘부터 첫 하는 날', () => {
    expect(change(0, TUE)).toBe(today);
    expect(change(0, FRI)).toBe(week(4));
  });
  it('입장한 날이면 아직 안 했어도 내일부터 첫 하는 날', () => {
    const joined = (days: number) =>
      dueAfterChange(
        { dueOn: week(2), checkedInToday: false, joinedToday: true },
        days,
        today,
      );
    expect(joined(TUE)).toBe(week(8));
    expect(joined(MWF)).toBe(week(2));
    expect(joined(EVERY_DAY)).toBe(week(2));
  });
  it('이미 더러우면 요일을 바꿔도 깨끗해지지 않는다', () => {
    for (const missed of [1, 3, 7]) {
      for (let days = 1; days <= EVERY_DAY; days++) {
        expect(change(missed, days)).toBe(addDays(today, -missed));
      }
    }
  });
});
