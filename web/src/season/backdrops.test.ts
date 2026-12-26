import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import {
  BACKDROPS,
  backdropImage,
  DEFAULT_LOOKS,
  LOOKS,
  readChoice,
  SEASONS,
} from './backdrops';

it('이름과 풀색은 그림과 함께 받은 looks.json과 같다', () => {
  expect(BACKDROPS).toEqual(
    JSON.parse(readFileSync('public/meadow/looks.json', 'utf8')),
  );
});

it('열여섯 가지의 낮과 밤, 크기마다 그림이 있다', () => {
  for (const season of SEASONS)
    for (const look of LOOKS)
      for (const night of [false, true])
        for (const size of ['', '_wide', '_open'] as const)
          readFileSync(`public${backdropImage(season, look, night, size)}`);
});

it('저장한 배경과 정도를 읽는다', () => {
  expect(readChoice('{"looks":{"winter":"c"},"amount":"more"}')).toEqual({
    looks: { ...DEFAULT_LOOKS, winter: 'c' },
    amount: 'more',
  });
});

it('저장된 값이 없거나 이상하면 기본값을 쓴다', () => {
  const basic = {
    looks: { spring: 'b', summer: 'c', autumn: 'a', winter: 'b' },
    amount: 'some',
  };
  for (const saved of [
    null,
    '',
    'null',
    '[]',
    '7',
    '{"looks":7,"amount":7}',
    '{"looks":{"winter":"z","summer":null},"amount":"lots"}',
    '{"looks":{"winter":"toString"},"amount":"toString"}',
  ])
    expect(readChoice(saved)).toEqual(basic);
});
