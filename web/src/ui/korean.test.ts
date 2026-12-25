import { expect, it } from 'vitest';
import { counted, object, who } from './korean';

it('이름의 받침에 맞게 붙인다', () => {
  expect(['지은', '민수', 'Tom', '민수2', '선장😀'].map(who)).toEqual([
    '지은이가',
    '민수가',
    'Tom님이',
    '민수2님이',
    '선장😀님이',
  ]);
});

it('물건의 받침에 맞게 붙인다', () => {
  expect(['목도리', '모자', '양말'].map(object)).toEqual([
    '목도리를',
    '모자를',
    '양말을',
  ]);
});

it('다섯까지는 우리말로 센다', () => {
  expect([1, 5, 12].map((n) => counted(n, '개'))).toEqual([
    '한 개',
    '다섯 개',
    '12개',
  ]);
});
