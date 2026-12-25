import { addDays } from './seoul-date.js';
import { getSheepState } from './sheep-state.js';
import { checkWash } from './wash-rule.js';

const today = '2027-01-03';
const washer = { id: 'washer', roomId: 'room' };

/** 빠진 날이 missedDays일인, 같은 방 친구의 양 */
function friendSheep(missedDays: number) {
  return {
    id: 'friend',
    roomId: 'room',
    cleanOn: addDays(today, -missedDays - 1),
  };
}

describe('checkWash', () => {
  it.each([
    ['먼지', 1, '2027-01-02', 'fluffy'],
    ['먼지', 2, '2027-01-02', 'fluffy'],
    ['꼬질', 3, '2027-01-01', 'dusty'],
    ['꼬질', 6, '2027-01-01', 'dusty'],
    ['삐짐', 7, '2026-12-30', 'dirty'],
    ['삐짐', 30, '2026-12-30', 'dirty'],
  ])(
    '%s(빠진 날 %i일)을 씻기면 clean_on이 %s, 상태는 %s',
    (_label, missedDays, cleanOn, stateAfter) => {
      const result = checkWash({
        washer,
        target: friendSheep(missedDays),
        today,
      });
      expect(result).toEqual({ ok: true, cleanOn });
      expect(getSheepState(cleanOn, today)).toBe(stateAfter);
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

  it.each([-1, 0])('뽀송한 양(빠진 날 %i일)은 씻길 수 없다', (missedDays) => {
    const target = friendSheep(missedDays);
    expect(checkWash({ washer, target, today })).toEqual({
      ok: false,
      reason: 'ALREADY_FLUFFY',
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
