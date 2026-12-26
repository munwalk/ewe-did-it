import { expect, it } from 'vitest';
import { firstSeats, shuffleSeats, SPOTS } from './seats';

it.each([1, 2, 3, 4, 5])(
  '%i마리: 섞어도 나는 앞줄이고 자리가 겹치지 않는다',
  (count) => {
    const front = Math.max(...SPOTS[count].map(([, y]) => y)) - 5;
    let seats = firstSeats(count);
    for (let i = 0; i < 200; i++) {
      expect(SPOTS[count][seats[0]][1]).toBeGreaterThan(front);
      expect([...seats].sort()).toEqual(firstSeats(count));
      const next = shuffleSeats(seats);
      // 다시 찍었는데 똑같으면 안 된다
      if (count > 1) expect(next).not.toEqual(seats);
      seats = next;
    }
  },
);
