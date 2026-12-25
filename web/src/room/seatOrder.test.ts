import { expect, it } from 'vitest';
import { seatOrder } from './seatOrder';

const flock = ['a', 'b', 'c'].map((id) => ({ id }));
const ids = (mine?: string) => seatOrder(flock, mine).map(({ id }) => id);

it('첫 번째 자리는 내 양이고 나머지는 입장한 순서다', () => {
  expect(ids('a')).toEqual(['a', 'b', 'c']);
  expect(ids('b')).toEqual(['b', 'a', 'c']);
  expect(ids('c')).toEqual(['c', 'a', 'b']);
});

it('내 양이 없으면 모두 입장한 순서다', () => {
  expect(ids()).toEqual(['a', 'b', 'c']);
  expect(ids('없는 양')).toEqual(['a', 'b', 'c']);
});
