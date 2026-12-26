import {
  dueAfterCheckin,
  dueAfterChange,
  EVERY_DAY,
  isRestingToday,
} from './schedule-rule.js';
import { addDays, type DateString, daysBetween } from './seoul-date.js';
import { getSheepState } from './sheep-state.js';
import { checkWash } from './wash-rule.js';

/*
 * 요일 고르기를 만들기 전의 계산을 그대로 옮겨 적은 것. 고치지 않는다.
 * 매일 하는 양의 결과가 예전과 같은지 견줄 때만 쓴다.
 */
function oldState(cleanOn: DateString, today: DateString) {
  const missedDays = daysBetween(cleanOn, today) - 1;
  if (missedDays <= 0) return 'fluffy';
  if (missedDays <= 2) return 'dusty';
  if (missedDays <= 6) return 'dirty';
  return 'sulky';
}
/** 씻긴 뒤의 clean_on. 뽀송하면 씻길 수 없어서 null이다 */
function oldWash(cleanOn: DateString, today: DateString) {
  const state = oldState(cleanOn, today);
  if (state === 'fluffy') return null;
  return addDays(today, -{ sulky: 4, dirty: 2, dusty: 1 }[state]);
}

/** 마이그레이션이 예전 양에게 채워주는 값 */
const migrated = (cleanOn: DateString) => addDays(cleanOn, 1);

function wash(dueOn: DateString, today: DateString) {
  const result = checkWash({
    washer: { id: 'friend', roomId: 'room' },
    target: {
      id: 'me',
      roomId: 'room',
      dueOn,
      days: EVERY_DAY,
      lastCheckinOn: null,
      lastWashedOn: null,
    },
    today,
  });
  return result.ok ? result.dueOn : null;
}

/** 월요일부터 두 주. 요일마다, 달과 해가 바뀔 때도 본다 */
const twoWeeks = Array.from({ length: 14 }, (_, i) => addDays('2026-12-28', i));

describe('매일이면 예전 계산과 같다', () => {
  it.each(twoWeeks)('%s: 상태와 씻김', (today) => {
    const seen = new Set<string>();
    for (let ago = -2; ago <= 40; ago++) {
      const cleanOn = addDays(today, -ago);
      const dueOn = migrated(cleanOn);
      expect(getSheepState(dueOn, today)).toBe(oldState(cleanOn, today));
      const washed = oldWash(cleanOn, today);
      expect(wash(dueOn, today)).toBe(washed && migrated(washed));
      seen.add(getSheepState(dueOn, today));
    }
    expect(seen.size).toBe(4);
  });

  it.each(twoWeeks)('%s: 입장하거나 인증한 날', (today) => {
    expect(dueAfterCheckin(today, EVERY_DAY)).toBe(migrated(today));
  });

  it('20일 동안 하고 안 하고 씻기는 모든 순서에서 같다', () => {
    // 그날까지 나올 수 있는 [clean_on, due_on]. 같은 것은 합쳐서 모든 순서를 본다
    let pairs = new Map([
      [twoWeeks[0], dueAfterCheckin(twoWeeks[0], EVERY_DAY)],
    ]);
    const seen = new Set<string>();
    for (let day = 1; day <= 20; day++) {
      const today = addDays(twoWeeks[0], day);
      const next = new Map<DateString, DateString>();
      const add = (cleanOn: DateString, dueOn: DateString) => {
        expect(dueOn).toBe(migrated(cleanOn));
        seen.add(getSheepState(dueOn, today));
        next.set(cleanOn, dueOn);
      };
      for (const [cleanOn, dueOn] of pairs) {
        add(cleanOn, dueOn);
        add(today, dueAfterCheckin(today, EVERY_DAY));
        add(oldWash(cleanOn, today) ?? cleanOn, wash(dueOn, today) ?? dueOn);
      }
      pairs = next;
    }
    expect(seen.size).toBe(4);
  });

  it('쉬는 날이 없고, 매일로 다시 저장해도 그대로다', () => {
    for (const today of twoWeeks) {
      for (let ago = 0; ago <= 10; ago++) {
        const dueOn = addDays(today, 1 - ago);
        const sheep = { dueOn, days: EVERY_DAY, checkedInToday: ago === 0 };
        expect(isRestingToday(sheep, today)).toBe(false);
        expect(
          dueAfterChange({ ...sheep, joinedToday: false }, EVERY_DAY, today),
        ).toBe(dueOn);
      }
    }
  });
});
