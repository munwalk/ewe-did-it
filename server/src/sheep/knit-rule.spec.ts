import {
  checkLook,
  COLOR_MEDALS,
  getWool,
  isRainbow,
  type ItemColor,
  type KnitKind,
  type KnitLook,
  RAINBOW_SIDES,
} from './knit-rule.js';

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

describe('무지개 실', () => {
  const plain = (count: number) => Array<ItemColor>(count).fill('navy');

  it('여덟 가지 중 하나가 나왔을 때만 무지개다', () => {
    const rolls = Array.from({ length: RAINBOW_SIDES }, (_, roll) =>
      isRainbow([], roll),
    );
    expect(rolls).toHaveLength(8);
    expect(rolls.filter(Boolean)).toHaveLength(1);
    expect(isRainbow([], 0)).toBe(true);
  });

  it('7벌 동안 안 나왔으면 이번에는 꼭 나온다', () => {
    expect(isRainbow(plain(6), 1)).toBe(false);
    expect(isRainbow(plain(7), 1)).toBe(true);
    expect(isRainbow(plain(20), 1)).toBe(true);
  });

  it('무지개가 나온 뒤에는 처음부터 다시 센다', () => {
    // 최근에 뜬 것이 앞에 온다
    expect(isRainbow([...plain(6), 'rainbow'], 1)).toBe(false);
    expect(isRainbow([...plain(7), 'rainbow'], 1)).toBe(true);
    expect(isRainbow(['rainbow', ...plain(7)], 1)).toBe(false);
    // 연달아 나올 수도 있다
    expect(isRainbow(['rainbow'], 0)).toBe(true);
  });
});

describe('색과 무늬', () => {
  const plain = (color: KnitLook['color']): KnitLook => ({
    color,
    pattern: null,
    accent: null,
  });

  it.each([
    ['pink', 3],
    ['sky', 6],
    ['purple', 10],
  ] as const)('%s은 메달 %i개부터 쓴다', (color, medals) => {
    expect(COLOR_MEDALS[color]).toBe(medals);
    expect(checkLook(plain(color), medals - 1)).toBe('COLOR_LOCKED');
    expect(checkLook(plain(color), medals)).toBeNull();
  });

  it('남색, 겨자, 초록은 처음부터 쓴다', () => {
    for (const color of ['navy', 'mustard', 'green'] as const) {
      expect(checkLook(plain(color), 0)).toBeNull();
    }
  });

  it('두 번째 색도 열려 있어야 한다. 하양은 늘 쓸 수 있다', () => {
    const striped = (accent: KnitLook['accent']): KnitLook => ({
      color: 'navy',
      pattern: 'stripe',
      accent,
    });
    expect(checkLook(striped('white'), 0)).toBeNull();
    expect(checkLook(striped('pink'), 2)).toBe('COLOR_LOCKED');
    expect(checkLook(striped('pink'), 3)).toBeNull();
  });

  it('무늬와 두 번째 색은 같이 있어야 하고, 바탕색과 달라야 한다', () => {
    const wrong: KnitLook[] = [
      { color: 'navy', pattern: 'snow', accent: null },
      { color: 'navy', pattern: null, accent: 'white' },
      { color: 'navy', pattern: 'snow', accent: 'navy' },
    ];
    for (const look of wrong) expect(checkLook(look, 99)).toBe('INVALID_INPUT');
  });
});
