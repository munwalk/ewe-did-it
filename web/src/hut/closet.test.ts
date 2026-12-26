import { expect, it } from 'vitest';
import type { Closet } from '../api';
import {
  accentChoices,
  canShear,
  chairItemImages,
  furText,
  iconImages,
  type Look,
  lookOf,
  medalsFor,
  openedColors,
  pickColor,
  spinItemImages,
  whyNotKnit,
} from './closet';

const COLOR_MEDALS = {
  navy: 0,
  mustard: 0,
  green: 0,
  pink: 3,
  sky: 6,
  purple: 10,
};

const closet = (fur: number, wool = 0, shears = 0): Closet => ({
  fur,
  wool,
  shears,
  medals: 0,
  colorMedals: COLOR_MEDALS,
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

const withMedals = (medals: number): Closet => ({ ...closet(0), medals });
const look = (change: Partial<Look> = {}): Look => ({
  color: 'navy',
  pattern: 'stripe',
  accent: 'white',
  ...change,
});

it('잠긴 색은 필요한 메달 수를 알려준다', () => {
  expect(medalsFor(withMedals(2), 'pink')).toBe(3);
  expect(medalsFor(withMedals(3), 'pink')).toBeNull();
  expect(medalsFor(withMedals(9), 'purple')).toBe(10);
  expect(medalsFor(withMedals(0), 'navy')).toBeNull();
});

it('두 번째 색은 하양이 맨 앞이고, 잠긴 색과 바탕색은 없다', () => {
  expect(accentChoices(withMedals(0), 'navy')).toEqual([
    'white',
    'mustard',
    'green',
  ]);
  expect(accentChoices(withMedals(6), 'pink')).toEqual([
    'white',
    'navy',
    'mustard',
    'green',
    'sky',
  ]);
});

it('바탕색을 두 번째 색과 같게 바꾸면 두 번째 색은 하양으로 돌아간다', () => {
  expect(pickColor(look({ accent: 'green' }), 'green')).toEqual(
    look({ color: 'green' }),
  );
  expect(pickColor(look({ accent: 'green' }), 'mustard')).toEqual(
    look({ color: 'mustard', accent: 'green' }),
  );
});

it('민무늬를 고르면 두 번째 색을 보내지 않는다', () => {
  expect(lookOf(look({ pattern: null, accent: 'green' }))).toEqual({
    color: 'navy',
    pattern: null,
    accent: null,
  });
  expect(lookOf(look())).toEqual(look());
});

it('뜨개방 그림도 무늬 옷은 두 장이다', () => {
  const item = { kind: 'hat', ...look({ color: 'pink' }) } as const;
  expect(chairItemImages('fluffy', item)).toEqual([
    '/items/chair/hat_fluffy_solid-pink.webp',
    '/items/chair/hat_fluffy_stripe-white.webp',
  ]);
  expect(spinItemImages('dirty', item)).toEqual([
    '/items/spin/hat_dirty_solid-pink.webp',
    '/items/spin/hat_dirty_stripe-white.webp',
  ]);
  expect(iconImages({ kind: 'hat', color: 'rainbow' })).toEqual([
    '/items/icon/hat_rainbow.webp',
  ]);
});

it('바뀐 목도리 그림은 주소에 버전이 붙는다', () => {
  const item = { kind: 'scarf', ...look({ color: 'pink' }) } as const;
  expect(chairItemImages('fluffy', item)).toEqual([
    '/items/chair/scarf_fluffy_solid-pink.webp?v=2',
    '/items/chair/scarf_fluffy_stripe-white.webp?v=2',
  ]);
  expect(spinItemImages('dirty', { kind: 'scarf', color: 'navy' })).toEqual([
    '/items/spin/scarf_dirty_navy.webp?v=2',
  ]);
  expect(iconImages({ kind: 'scarf', color: 'rainbow' })).toEqual([
    '/items/icon/scarf_rainbow.webp?v=2',
  ]);
});

it('이번에 받은 메달로 새로 열린 색만 알려준다', () => {
  expect(openedColors(COLOR_MEDALS, 2, 3)).toEqual(['pink']);
  expect(openedColors(COLOR_MEDALS, 3, 5)).toEqual([]);
  expect(openedColors(COLOR_MEDALS, 0, 7)).toEqual(['pink', 'sky']);
  expect(openedColors(COLOR_MEDALS, 9, 10)).toEqual(['purple']);
});
