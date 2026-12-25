import { EVERY_DAY } from './schedule-rule.js';
import { addDays } from './seoul-date.js';
import { getSheepState } from './sheep-state.js';
import { checkWash } from './wash-rule.js';

const today = '2027-01-03';
const washer = { id: 'washer', roomId: 'room' };

/** 밀린 날이 missedDays일이고 씻긴 적 없는, 같은 방 친구의 양 */
function friendSheep(missedDays: number) {
  return {
    id: 'friend',
    roomId: 'room',
    dueOn: addDays(today, -missedDays),
    days: EVERY_DAY,
    lastCheckinOn: null as string | null,
    lastWashedOn: null as string | null,
  };
}

describe('checkWash', () => {
  it.each([
    ['먼지', 1, '2027-01-03', 'fluffy'],
    ['먼지', 2, '2027-01-03', 'fluffy'],
    ['꼬질', 3, '2027-01-02', 'dusty'],
    ['꼬질', 6, '2027-01-02', 'dusty'],
    ['삐짐', 7, '2026-12-31', 'dirty'],
    ['삐짐', 30, '2026-12-31', 'dirty'],
  ])(
    '%s(밀린 날 %i일)을 씻기면 due_on이 %s, 상태는 %s',
    (_label, missedDays, dueOn, stateAfter) => {
      const result = checkWash({
        washer,
        target: friendSheep(missedDays),
        today,
      });
      expect(result).toEqual({ ok: true, dueOn });
      expect(getSheepState(dueOn, today)).toBe(stateAfter);
    },
  );

  it('자기 양은 씻길 수 없다', () => {
    const target = { ...friendSheep(3), id: washer.id };
    expect(checkWash({ washer, target, today })).toEqual({
      ok: false,
      reason: 'OWN_SHEEP',
    });
  });

  it('다른 방의 양은 씻길 수 없다', () => {
    const target = { ...friendSheep(3), roomId: 'other-room' };
    expect(checkWash({ washer, target, today })).toEqual({
      ok: false,
      reason: 'OTHER_ROOM',
    });
  });

  it.each([-1, 0])('뽀송한 양(밀린 날 %i일)은 씻길 수 없다', (missedDays) => {
    const target = friendSheep(missedDays);
    expect(checkWash({ washer, target, today })).toEqual({
      ok: false,
      reason: 'ALREADY_FLUFFY',
    });
  });

  it.each([
    ['인증한 적 없이 씻겼으면', null, '2026-12-20', false],
    ['마지막 인증 다음 날 씻겼으면', '2026-12-20', '2026-12-21', false],
    ['씻긴 날 주인이 인증했으면', '2026-12-20', '2026-12-20', true],
    ['씻긴 뒤에 주인이 인증했으면', '2026-12-21', '2026-12-20', true],
    ['씻긴 적이 없으면', '2026-12-20', null, true],
  ])('%s 씻길 수 있는지: %s, %s → %s', (_name, checkin, washed, ok) => {
    const target = {
      ...friendSheep(7),
      lastCheckinOn: checkin,
      lastWashedOn: washed,
    };
    expect(checkWash({ washer, target, today })).toEqual(
      ok
        ? { ok: true, dueOn: '2026-12-31' }
        : { ok: false, reason: 'ALREADY_WASHED' },
    );
  });

  it('씻겨서 뽀송해진 양이면 뽀송하다는 말보다 이미 씻었다고 알려준다', () => {
    const target = { ...friendSheep(0), lastWashedOn: today };
    expect(checkWash({ washer, target, today })).toEqual({
      ok: false,
      reason: 'ALREADY_WASHED',
    });
  });

  it('다른 방의 양이면 뽀송한지보다 먼저 거절한다', () => {
    const target = { ...friendSheep(0), roomId: 'other-room' };
    expect(checkWash({ washer, target, today })).toEqual({
      ok: false,
      reason: 'OTHER_ROOM',
    });
  });
});
