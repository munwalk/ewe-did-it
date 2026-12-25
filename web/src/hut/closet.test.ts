import { expect, it } from 'vitest';
import type { Closet } from '../api';
import { canShear, furText, whyNotKnit } from './closet';

const closet = (fur: number, wool = 0, shears = 0): Closet => ({
  fur,
  wool,
  shears,
  items: [],
});

it('털이 자란 만큼 알려준다', () => {
  expect(furText(closet(4), 'fluffy')).toBe('털 깎기까지 3번 더');
  expect(furText(closet(7), 'fluffy')).toMatch(/깎을 수 있어요/);
  expect(furText(closet(9), 'dirty')).toMatch(/뽀송할 때/);
  expect(furText(closet(9), 'shorn')).toMatch(/내일/);
});

it('다 자라고 뽀송할 때만 깎는 버튼이 나온다', () => {
  expect(canShear(closet(7), 'fluffy')).toBe(true);
  expect(canShear(closet(6), 'fluffy')).toBe(false);
  expect(canShear(closet(8), 'dusty')).toBe(false);
  expect(canShear(closet(8), 'shorn')).toBe(false);
});

it('양털이 한 번도 없었던 것과 모자란 것을 다르게 말한다', () => {
  expect(whyNotKnit(closet(0), 'scarf')).toBe('아직 양털이 없어요');
  expect(whyNotKnit(closet(0, 1, 2), 'hat')).toBe('양털이 모자라요');
  expect(whyNotKnit(closet(0, 2, 2), 'hat')).toBeNull();
});
