import { expect, it } from 'vitest';
import { dateText, photoLine } from './photoLine';

type Did = 'did' | 'not' | 'rest';
const flock = (...all: Did[]) =>
  all.map((one, i) => ({
    nickname: ['도요', '민수', '지은', '하나', '서연'][i],
    checkedInToday: one === 'did',
    restingToday: one === 'rest',
  }));

it.each<[string, Did[]]>([
  ['오늘은 다 같이 했다!', ['did', 'did']],
  ['민수만 빼고 다 했다', ['did', 'not']],
  ['민수만 빼고 다 했다', ['did', 'not', 'did', 'did']],
  ['오늘은 2명 했다', ['did', 'not', 'did', 'not']],
  ['아직 아무도 안 했다...', ['not', 'not', 'not']],
  ['오늘도 했다!', ['did']],
  ['오늘은 아직...', ['not']],
  ['오늘은 다 같이 쉬는 날', ['rest', 'rest']],
])('%s %j', (line, all) => {
  expect(photoLine(flock(...all))).toBe(line);
});

it('쉬는 양은 빼고 센다', () => {
  expect(photoLine(flock('did', 'did', 'rest'))).toBe('오늘은 다 같이 했다!');
  expect(photoLine(flock('did', 'not', 'rest'))).toBe('민수만 빼고 다 했다');
  expect(photoLine(flock('not', 'not', 'rest'))).toBe('아직 아무도 안 했다...');
});

it('표에 없는 경우: 혼자 쉬거나, 다 쉬는데 한 명만 했다', () => {
  expect(photoLine(flock('rest'))).toBe('오늘은 쉬는 날');
  expect(photoLine(flock('did', 'rest', 'rest'))).toBe('오늘은 1명 했다');
});

it('날짜는 0을 붙이지 않는다', () => {
  expect(dateText('2027-01-04')).toBe('2027년 1월 4일');
  expect(dateText('2027-12-31')).toBe('2027년 12월 31일');
});
