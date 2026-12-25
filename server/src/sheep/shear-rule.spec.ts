import { checkShear, getFur } from './shear-rule.js';

it.each([
  [0, 0, 0],
  [6, 0, 6],
  [7, 0, 7],
  // 못 깎고 지나간 칸은 계속 쌓인다
  [15, 0, 15],
  [15, 1, 8],
  [15, 2, 1],
])('인증 %i번, 깎기 %i번이면 %i칸이다', (checkins, shears, fur) => {
  expect(getFur(checkins, shears)).toBe(fur);
});

const ready = {
  cleanOn: '2027-01-03',
  lastShearedOn: '2027-01-02',
  fur: 7,
  today: '2027-01-03',
} as const;

it('7칸이 찬 뽀송한 양은 깎을 수 있다', () => {
  expect(checkShear(ready)).toEqual({ ok: true });
  expect(checkShear({ ...ready, lastShearedOn: null }).ok).toBe(true);
});

it.each([
  [{ lastShearedOn: '2027-01-03' as const, fur: 14 }, 'ALREADY_SHEARED'],
  [{ cleanOn: '2027-01-01' as const }, 'NOT_FLUFFY'],
  [{ fur: 6 }, 'NOT_ENOUGH_FUR'],
])('%j이면 %s', (change, reason) => {
  expect(checkShear({ ...ready, ...change })).toEqual({ ok: false, reason });
});
