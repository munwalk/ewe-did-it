import { getWool, type KnitKind } from './knit-rule.js';

it.each<[number, KnitKind[], number]>([
  [0, [], 0],
  [3, [], 3],
  [3, ['scarf'], 2],
  [3, ['hat'], 1],
  [3, ['socks'], 0],
  [7, ['scarf', 'hat', 'socks', 'scarf'], 0],
])('%i번 깎고 %j를 뜨면 %i뭉치 남는다', (shears, knitted, wool) => {
  expect(getWool(shears, knitted)).toBe(wool);
});
