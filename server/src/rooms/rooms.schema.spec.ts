import {
  createRoomSchema,
  joinSchema,
  recoverSchema,
  seenSchema,
  updateMeSchema,
} from './rooms.schema.js';

const nickname = (value: unknown) =>
  joinSchema.safeParse({ nickname: value, goal: '운동' });

describe('글자 수', () => {
  it.each([
    ['닉네임', (s: string) => nickname(s), 10],
    [
      '목표',
      (s: string) => joinSchema.safeParse({ nickname: '양', goal: s }),
      7,
    ],
    ['방 이름', (s: string) => createRoomSchema.safeParse({ name: s }), 15],
  ])('%s: 1자부터 최대 글자 수까지만 받는다', (_name, parse, max) => {
    expect(parse('').success).toBe(false);
    expect(parse('   ').success).toBe(false);
    expect(parse('가').success).toBe(true);
    expect(parse('가'.repeat(max)).success).toBe(true);
    expect(parse(` ${'가'.repeat(max)}\n`).success).toBe(true);
    expect(parse('가'.repeat(max + 1)).success).toBe(false);
  });

  it('앞뒤 공백을 지운 값을 돌려준다', () => {
    expect(nickname('  양 치기 ').data?.nickname).toBe('양 치기');
  });

  it('이모지는 한 글자로 센다', () => {
    expect(nickname('👨‍👩‍👧‍👦'.repeat(10)).success).toBe(true);
    expect(nickname('🐑'.repeat(11)).success).toBe(false);
  });

  it('자모가 분리된 한글은 합쳐서 센다', () => {
    expect(nickname('한'.repeat(10).normalize('NFD')).data?.nickname).toBe(
      '한'.repeat(10),
    );
  });

  it('제어 문자와, 결합 문자를 한없이 붙인 글자는 받지 않는다', () => {
    expect(nickname('양\u0000').success).toBe(false);
    expect(nickname('양\n치기').success).toBe(false);
    expect(nickname('a' + '\u0301'.repeat(5000)).success).toBe(false);
  });
});

it('이름과 목표는 하나만 바꿔도 되지만 둘 다 없으면 안 된다', () => {
  const parse = (body: unknown) => updateMeSchema.safeParse(body);
  expect(parse({ nickname: ' 양 ' }).data).toEqual({ nickname: '양' });
  expect(parse({ goal: ' 운동 ' }).data).toEqual({ goal: '운동' });
  expect(parse({ nickname: '양', goal: '운동' }).success).toBe(true);
  expect(parse({}).success).toBe(false);
  expect(parse({ nickname: '양', goal: '' }).success).toBe(false);
  expect(parse({ goal: '가'.repeat(8) }).success).toBe(false);
});

it('요일은 1~127만 받는다. 안 보내면 입장은 매일이고 바꾸기는 그대로다', () => {
  const join = (days?: unknown) =>
    joinSchema.safeParse({ nickname: '양', goal: '운동', days });
  const update = (days?: unknown) =>
    updateMeSchema.safeParse({ goal: '운동', days });
  for (const parse of [join, update]) {
    for (const days of [1, 21, 127]) expect(parse(days).data?.days).toBe(days);
    for (const days of [0, 128, -1, 1.5, '21', null]) {
      expect(parse(days).success).toBe(false);
    }
  }
  expect(join().data?.days).toBe(127);
  expect(update().data?.days).toBeUndefined();
  expect(updateMeSchema.safeParse({ days: 21 }).data).toEqual({ days: 21 });
  expect(join(0).error?.issues[0].message).toBe('요일을 하나는 골라 주세요');
});

it('무엇이 잘못됐는지 한국어로 알려준다', () => {
  const messages = [
    nickname('').error?.issues[0].message,
    nickname(3).error?.issues[0].message,
    joinSchema.safeParse(undefined).error?.issues[0].message,
    recoverSchema.safeParse({}).error?.issues[0].message,
    seenSchema.safeParse({ ids: ['x'] }).error?.issues[0].message,
  ];
  expect(messages[0]).toBe('닉네임은 1~10자로 적어 주세요');
  expect(messages[1]).toBe('닉네임은 1~10자로 적어 주세요');
  for (const message of messages) expect(message).toMatch(/[가-힣]/);
});
