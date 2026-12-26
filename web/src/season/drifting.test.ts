import { describe, expect, it } from 'vitest';
import { COUNT, flyButterfly, makeButterfly, SUMMER } from './drifting';

const W = 390;
const H = 844;
const HEAD = { x: 200, y: 400 };

/** 앉을 때까지 난다. 1분 안에 못 앉으면 false */
function flyUntilSat(one: ReturnType<typeof makeButterfly>) {
  for (let i = 0; i < 60 * 60; i++)
    if (flyButterfly(one, 1 / 60, W, H, () => HEAD)) return true;
  return false;
}

describe('날리는 개수', () => {
  it('시안과 같다', () => {
    expect(COUNT).toEqual({ none: 0, some: 9, more: 16 });
    expect(SUMMER).toEqual({
      none: [0, 0, 0],
      some: [1, 5, 14],
      more: [2, 10, 26],
    });
  });
});

describe('나비', () => {
  it('첫 나비는 노랑이고 화면 밖에서 날아온다', () => {
    const one = makeButterfly(0, W, H);
    expect(one.row).toBe(1);
    expect(one.x).toBeLessThan(0);
  });

  it('서 있는 양의 머리에 앉는다', () => {
    const one = makeButterfly(0, W, H);
    expect(flyUntilSat(one)).toBe(true);
    expect(Math.hypot(one.x - HEAD.x, one.y - HEAD.y)).toBeLessThan(5);
    expect(one.sit).toBeGreaterThan(0);
  });

  it('앉은 양이 움직이면 바로 날아간다', () => {
    const one = makeButterfly(0, W, H);
    flyUntilSat(one);
    flyButterfly(one, 1 / 60, W, H, () => null);
    expect(one.sit).toBe(0);
    expect(one.vy).toBeLessThan(0);
    expect(one.wait).toBeGreaterThan(10);
  });

  it('앉을 자리가 없으면 날아다니기만 한다', () => {
    const one = makeButterfly(0, W, H);
    for (let i = 0; i < 60 * 60; i++)
      expect(flyButterfly(one, 1 / 60, W, H)).toBe(false);
    expect(one.x).toBeGreaterThan(-60);
    expect(one.x).toBeLessThan(W + 60);
  });
});
