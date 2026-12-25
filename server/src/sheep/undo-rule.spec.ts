import { canUndo } from './undo-rule.js';

const doneAt = new Date('2027-01-03T14:59:55Z');
const later = (ms: number) => new Date(doneAt.getTime() + ms);
const checkin = {
  doneAt,
  bathed: false,
  prevCleanOn: '2027-01-01',
  lastShearedAt: null,
};

describe('"오늘 했어요" 취소', () => {
  it('10초까지 받아준다. 그사이 자정이 지나도 된다', () => {
    expect(canUndo(checkin, later(0))).toBe(true);
    expect(canUndo(checkin, later(10_000))).toBe(true);
    expect(canUndo(checkin, later(10_001))).toBe(false);
  });

  it('욕탕에서 했거나, 되돌릴 값이 없는 예전 기록은 안 된다', () => {
    expect(canUndo({ ...checkin, bathed: true }, later(1000))).toBe(false);
    expect(canUndo({ ...checkin, prevCleanOn: null }, later(1000))).toBe(false);
  });

  it('누른 다음에 털을 깎았으면 안 된다. 그 전에 깎은 것은 괜찮다', () => {
    const sheared = (ms: number) => ({ ...checkin, lastShearedAt: later(ms) });
    expect(canUndo(sheared(1000), later(2000))).toBe(false);
    expect(canUndo(sheared(-1000), later(2000))).toBe(true);
  });
});
