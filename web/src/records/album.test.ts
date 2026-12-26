import { beforeEach, expect, it } from 'vitest';
import type { Album } from '../api';
import { albumPages, isAlbumNew, markAlbumOpened } from './album';

const album: Album = {
  year: 2027,
  checkins: 241,
  bestMonth: 9,
  washer: { sheepId: 'b', nickname: '지은', count: 18 },
  knits: { total: 8, gifted: 3, items: [] },
  togetherDays: 57,
};
const kinds = (more: Partial<Album>, friends = ['b']) =>
  albumPages({ ...album, ...more }, '도요', friends).map(({ kind }) => kind);

it('다섯 장의 글', () => {
  expect(albumPages(album, '도요', ['b'])).toEqual([
    {
      kind: 'checkins',
      title: '올해 도요는',
      big: '241번',
      below: '했어요. 제일 열심히 한 달은 9월!',
    },
    {
      kind: 'washer',
      title: '제일 많이 씻겨준 친구',
      big: '지은',
      below: '18번이나 씻겨줬어요',
    },
    {
      kind: 'knits',
      title: '올해 뜬 옷은',
      big: '8벌',
      below: '그중 3벌은 친구한테 줬어요',
    },
    {
      kind: 'together',
      title: '다 같이 한 날은',
      big: '57일',
      below: '우리 좀 멋진데?',
    },
    { kind: 'photo', title: '내년에도 같이 하자' },
  ]);
});

it('할 말이 없는 장은 뺀다', () => {
  expect(kinds({ washer: null })).not.toContain('washer');
  // 그새 쉬러 간 친구는 그릴 수 없다
  expect(kinds({}, [])).not.toContain('washer');
  expect(kinds({ knits: { total: 0, gifted: 0, items: [] } })).not.toContain(
    'knits',
  );
  expect(kinds({ togetherDays: 0 })).not.toContain('together');
  expect(kinds({}, [])).toEqual(['checkins', 'knits', 'photo']);
});

it('받침에 맞춰 이름을 부르고, 선물이 없으면 다르게 말한다', () => {
  expect(albumPages(album, '지은', [])[0].title).toBe('올해 지은이는');
  expect(albumPages(album, 'Tom', [])[0].title).toBe('올해 Tom님은');
  const [, knits] = albumPages(
    { ...album, knits: { total: 2, gifted: 0, items: [] } },
    '도요',
    [],
  );
  expect(knits.below).toBe('전부 내 옷장에 있어요');
});

const saved = new Map<string, string>();
beforeEach(() => {
  saved.clear();
  Object.assign(globalThis, {
    localStorage: {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    },
  });
});

it('한 번 열면 빨간 점이 사라지고, 다음 해에는 다시 찍힌다', () => {
  expect(isAlbumNew('방', null)).toBe(false);
  expect(isAlbumNew('방', 2027)).toBe(true);
  markAlbumOpened('방', 2027);
  expect(isAlbumNew('방', 2027)).toBe(false);
  expect(isAlbumNew('다른 방', 2027)).toBe(true);
  expect(isAlbumNew('방', 2028)).toBe(true);
});
