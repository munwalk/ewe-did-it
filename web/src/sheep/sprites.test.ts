import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { SheepState } from '../api';
import {
  isMatching,
  type Item,
  itemImage,
  type ItemKind,
  itemName,
  meadowImages,
  type SpritePose,
} from './sprites';

const pinkSky = { color: 'pink', pattern: 'stripe', accent: 'sky' } as const;

it.each<[Item, string]>([
  [{ kind: 'scarf', color: 'pink' }, '분홍 목도리'],
  [
    { kind: 'scarf', color: 'pink', pattern: null, accent: null },
    '분홍 목도리',
  ],
  [
    { kind: 'scarf', color: 'pink', pattern: 'stripe', accent: 'white' },
    '분홍 줄무늬 목도리',
  ],
  [
    { kind: 'hat', color: 'navy', pattern: 'snow', accent: 'white' },
    '남색 눈꽃 모자',
  ],
  [{ kind: 'scarf', ...pinkSky }, '분홍 하늘 줄무늬 목도리'],
  [{ kind: 'scarf', color: 'rainbow' }, '무지개 목도리'],
])('%j의 이름은 %s', (item, name) => {
  expect(itemName(item)).toBe(name);
});

const KINDS: ItemKind[] = ['scarf', 'hat', 'socks'];

it('셋을 다 입고 색과 무늬가 모두 같아야 깔맞춤이다', () => {
  const set = (look: Omit<Item, 'kind'>) =>
    KINDS.map((kind) => ({ kind, ...look }));
  expect(isMatching(set({ color: 'navy' }))).toBe(true);
  expect(isMatching(set({ color: 'rainbow' }))).toBe(true);
  expect(isMatching(set(pinkSky))).toBe(true);
  expect(isMatching([])).toBe(false);
  expect(isMatching(set(pinkSky).slice(1))).toBe(false);
  for (const other of [
    { ...pinkSky, color: 'navy' },
    { ...pinkSky, pattern: 'snow' },
    { ...pinkSky, accent: 'white' },
    { color: 'pink' },
  ] as Omit<Item, 'kind'>[]) {
    const mixed = [...set(pinkSky).slice(1), { kind: 'scarf', ...other }];
    expect(isMatching(mixed as Item[])).toBe(false);
  }
});

it('무늬 옷은 바탕 위에 무늬를 겹치고, 민무늬는 한 장이다', () => {
  expect(itemImage({ kind: 'scarf', ...pinkSky }, 'fluffy', 'walk')).toEqual({
    srcs: [
      '/items/walk24/scarf_solid-pink.webp?v=2',
      '/items/walk24/scarf_stripe-sky.webp?v=2',
    ],
    still: false,
  });
  expect(
    itemImage({ kind: 'hat', color: 'rainbow' }, 'shorn', 'stand').srcs,
  ).toEqual(['/items/shorn/hat_rainbow.webp']);
});

it('들판에서 쓰는 그림은 두 번째 장까지 미리 받고, 모두 있는 파일이다', () => {
  const looks: Omit<Item, 'kind'>[] = [
    { color: 'purple' },
    { color: 'rainbow' },
    pinkSky,
    { color: 'mustard', pattern: 'snow', accent: 'white' },
  ];
  const states: SheepState[] = ['fluffy', 'dusty', 'dirty', 'sulky', 'shorn'];
  for (const state of states) {
    for (const look of looks) {
      const wearing = KINDS.map((kind) => ({ kind, ...look }));
      const images = meadowImages(state, wearing);
      const poses: SpritePose['type'][] = ['pet', 'lift'];
      if (state !== 'sulky') poses.push('turn', 'walk');
      for (const pose of poses) {
        for (const item of wearing) {
          expect(images).toEqual(
            expect.arrayContaining(itemImage(item, state, pose).srcs),
          );
        }
      }
      for (const src of images) {
        expect(src.endsWith('?v=2'), src).toBe(src.includes('/scarf_'));
        expect(existsSync(`public${src.replace(/\?.*/, '')}`), src).toBe(true);
      }
    }
  }
});
