import { expect, it } from 'vitest';
import { crowded } from './crowded';

const box = (id: string, left: number, top: number) => ({
  id,
  left,
  top,
  width: 100,
  height: 20,
});

it('겹치는 글자만 고른다. 맞닿기만 한 것은 괜찮다', () => {
  expect(crowded([box('a', 0, 0), box('b', 99, 19), box('c', 199, 0)])).toEqual(
    ['a', 'b'],
  );
  expect(crowded([box('a', 0, 0), box('b', 100, 0), box('c', 0, 20)])).toEqual(
    [],
  );
});
