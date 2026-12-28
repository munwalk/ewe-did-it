import request from 'supertest';
import { MemberService } from '../../src/rooms/member.service.js';
import { hashToken } from '../../src/sheep/token.js';
import { toDbDate } from '../../src/prisma/db-date.js';
import {
  app,
  createRoom,
  get,
  http,
  join,
  logs,
  neglect,
  patch,
  post,
  prisma,
  setCookie,
  setNow,
  useApi,
} from './api-app.js';

const YEAR = 365 * 24 * 60 * 60;

useApi();

const snapshot = async () =>
  JSON.stringify([
    await prisma.sheep.findMany({ orderBy: { id: 'asc' } }),
    await prisma.checkin.findMany(),
    await prisma.wash.findMany(),
  ]);

describe('방', () => {
  it('방을 만들면 추측하기 어려운 코드가 나온다', async () => {
    const res = await post('/rooms', { name: '  새해 방 ' }).expect(201);
    expect(res.body).toEqual({
      code: expect.stringMatching(/^[A-Za-z0-9]{12}$/),
      name: '새해 방',
    });
  });

  it('쿠키가 없어도 볼 수 있다. 상태는 계산해서 주고 씻길 수는 없다', async () => {
    const code = await createRoom();
    const a = await join(code, '하나');
    await neglect(a.id, 3);

    const res = await get(`/rooms/${code}`).expect(200);

    expect(res.body).toEqual({
      room: { code, name: '우리 방' },
      today: '2027-01-03',
      untilTomorrow: 12 * 60 * 60 * 1000,
      resting: null,
      sheep: [
        {
          id: a.id,
          nickname: '하나',
          goal: '운동',
          state: 'dirty',
          canWash: false,
          checkedInToday: false,
          days: 127,
          restingToday: false,
          wearing: [],
        },
      ],
      me: null,
    });
    expect(setCookie(res)).toBeUndefined();
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('내 양과, 양마다 내가 지금 씻길 수 있는지 알려준다', async () => {
    const code = await createRoom();
    const [me, dirty, fluffy, washed] = [
      await join(code, '나'),
      await join(code, '꼬질'),
      await join(code, '뽀송'),
      await join(code, '씻음'),
    ];
    for (const { id } of [me, dirty, washed]) await neglect(id, 7);
    await post(`/rooms/${code}/sheep/${washed.id}/wash`, {}, fluffy.cookie);
    // 다음 날에도 주인이 인증하기 전에는 못 씻긴다
    setNow('2027-01-04T03:00:00Z');
    await neglect(fluffy.id, 0);

    const res = await get(`/rooms/${code}`, me.cookie).expect(200);

    expect(res.body.me).toEqual({
      sheepId: me.id,
      checkedInToday: false,
      fur: 0,
      unseenNews: 0,
      medals: 0,
      tiers: {
        checkin: 0,
        wash_friend: 0,
        bath: 0,
        shear: 0,
        pet: 0,
        knit: 0,
        gift: 0,
        shake: 0,
      },
      colorMedals: expect.any(Object),
      newMedals: [],
      firstMedals: true,
      awayFriends: [],
      monthStamps: 0,
      album: null,
    });
    expect(
      res.body.sheep.map((s: { nickname: string; canWash: boolean }) => [
        s.nickname,
        s.canWash,
      ]),
    ).toEqual([
      ['나', false],
      ['꼬질', true],
      ['뽀송', false],
      ['씻음', false],
    ]);
  });

  it('한국 자정이 지나면 인증 여부와 상태가 바뀐다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    const view = async () => {
      const { body } = await get(`/rooms/${code}`, me.cookie).expect(200);
      return [body.me.checkedInToday, body.sheep[0].state];
    };

    // 입장한 날은 due_on이 내일이어도 인증한 것이 아니다
    expect(await view()).toEqual([false, 'fluffy']);
    await post(`/rooms/${code}/me/checkin`, {}, me.cookie).expect(200);
    setNow('2027-01-03T14:59:59Z');
    expect(await view()).toEqual([true, 'fluffy']);
    setNow('2027-01-03T15:00:00Z');
    expect(await view()).toEqual([false, 'fluffy']);
    setNow('2027-01-04T15:00:00Z');
    expect(await view()).toEqual([false, 'dusty']);
  });

  it.each(['AAAAAAAAAAAA', 'short', '%00', '한글'])(
    '없는 방 %s은 ROOM_NOT_FOUND',
    async (code) => {
      const res = await get(`/rooms/${encodeURI(decodeURI(code))}`).expect(404);
      expect(res.body).toEqual({
        code: 'ROOM_NOT_FOUND',
        message: '없는 방이에요',
      });
    },
  );
});

describe('입장', () => {
  it('토큰과 방 전용 쿠키를 준다', async () => {
    const code = await createRoom();
    const res = await post(`/rooms/${code}/sheep`, {
      nickname: ' 선장 ',
      goal: ' 운동 ',
    }).expect(201);

    expect(res.body).toEqual({
      sheepId: expect.any(String),
      token: expect.stringMatching(/^[\w-]{43}$/),
    });
    expect(setCookie(res)).toContain(`ewe_${code}=${res.body.token}; `);
    expect(await prisma.sheep.findFirst()).toMatchObject({
      nickname: '선장',
      goal: '운동',
    });
  });

  it('이미 내 양이 있는 방에는 또 들어갈 수 없다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    const res = await post(
      `/rooms/${code}/sheep`,
      { nickname: '또나', goal: '운동' },
      me.cookie,
    ).expect(409);
    expect(res.body.code).toBe('ALREADY_JOINED');
    expect(setCookie(res)).toBeUndefined();
  });

  it('닉네임이 겹치거나 방이 꽉 차면 거절한다', async () => {
    const code = await createRoom();
    await join(code, '양0');
    const body = (nickname: string) => ({ nickname, goal: '운동' });
    const taken = await post(`/rooms/${code}/sheep`, body('양0')).expect(409);
    expect(taken.body.code).toBe('NICKNAME_TAKEN');
    for (let i = 1; i < 5; i++) await join(code, `양${i}`);
    const full = await post(`/rooms/${code}/sheep`, body('양5')).expect(409);
    expect(full.body.code).toBe('ROOM_FULL');
  });

  it('이미 5명이 넘는 방은 그대로 쓰고 새 입장만 막는다', async () => {
    const code = await createRoom();
    const me = await join(code, '양0');
    const room = await prisma.room.findUniqueOrThrow({ where: { code } });
    await prisma.sheep.createMany({
      data: Array.from({ length: 6 }, (_, i) => ({
        roomId: room.id,
        nickname: `옛양${i}`,
        goal: '운동',
        tokenHash: `old-${i}`,
        cleanOn: toDbDate('2027-01-01'),
        dueOn: toDbDate('2027-01-01'),
      })),
    });

    const view = await get(`/rooms/${code}`, me.cookie).expect(200);
    expect(view.body.sheep).toHaveLength(7);
    await post(`/rooms/${code}/me/checkin`, {}, me.cookie).expect(200);
    const res = await post(`/rooms/${code}/sheep`, {
      nickname: '새양',
      goal: '운동',
    }).expect(409);
    expect(res.body.code).toBe('ROOM_FULL');
  });
});

describe('쿠키', () => {
  it('httpOnly, SameSite=Lax, 1년이고 개발 환경에서는 Secure가 없다', async () => {
    const code = await createRoom();
    const res = await post(`/rooms/${code}/sheep`, {
      nickname: '나',
      goal: '운동',
    });
    const parts = setCookie(res)!.split('; ');
    expect(parts).toEqual(
      expect.arrayContaining([
        'HttpOnly',
        'SameSite=Lax',
        `Max-Age=${YEAR}`,
        'Path=/api',
      ]),
    );
    expect(parts).not.toContain('Secure');
  });

  it('배포 환경에서는 Secure가 붙는다', async () => {
    const code = await createRoom();
    vi.stubEnv('NODE_ENV', 'production');
    const res = await post(`/rooms/${code}/sheep`, {
      nickname: '나',
      goal: '운동',
    });
    expect(setCookie(res)!.split('; ')).toContain('Secure');
  });

  it('방을 볼 때마다 같은 쿠키를 다시 1년으로 늘린다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    for (let i = 0; i < 2; i++) {
      const res = await get(`/rooms/${code}`, me.cookie).expect(200);
      const parts = setCookie(res)!.split('; ');
      expect(parts[0]).toBe(me.cookie);
      expect(parts).toEqual(
        expect.arrayContaining([
          `Max-Age=${YEAR}`,
          'Path=/api',
          'HttpOnly',
          'SameSite=Lax',
        ]),
      );
    }
  });

  it('맞지 않는 쿠키는 늘리지 않는다', async () => {
    const code = await createRoom();
    const res = await get(`/rooms/${code}`, `ewe_${code}=wrong`).expect(200);
    expect(res.body.me).toBeNull();
    expect(setCookie(res)).toBeUndefined();
  });

  it('브라우저처럼 여러 방의 쿠키를 함께 들고 다닐 수 있다', async () => {
    const agent = request.agent(app.getHttpServer());
    for (const name of ['첫 방', '둘째 방']) {
      const code = await createRoom(name);
      const joined = await agent
        .post(`/api/rooms/${code}/sheep`)
        .send({ nickname: name, goal: '운동' })
        .expect(201);
      const res = await agent.get(`/api/rooms/${code}`).expect(200);
      expect(res.body.me.sheepId).toBe(joined.body.sheepId);
    }
  });
});

describe('인증과 씻겨주기', () => {
  it('인증하면 뽀송해진다. 다시 눌러도 같다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    await neglect(me.id, 7);
    for (let i = 0; i < 2; i++) {
      const res = await post(`/rooms/${code}/me/checkin`, {}, me.cookie);
      expect([res.status, res.body]).toEqual([200, { state: 'fluffy' }]);
    }
    expect(await prisma.checkin.count()).toBe(1);
  });

  it('씻기면 한 단계 깨끗해지고, 주인이 인증하기 전에는 또 씻길 수 없다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    const friend = await join(code, '친구');
    await neglect(friend.id, 7);
    const wash = () =>
      post(`/rooms/${code}/sheep/${friend.id}/wash`, {}, me.cookie);

    expect((await wash().expect(200)).body).toEqual({ state: 'dirty' });
    expect((await wash().expect(409)).body).toEqual({
      code: 'ALREADY_WASHED',
      message: '이미 씻었어요. 이제 주인 차례예요',
      washedBy: { id: me.id, nickname: '나' },
      state: 'dirty',
    });
  });

  it('씻길 수 없는 양은 이유를 알려준다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    const friend = await join(code, '친구');
    const missing = '00000000-0000-4000-8000-000000000000';
    for (const [id, status, reason] of [
      [me.id, 409, 'OWN_SHEEP'],
      [friend.id, 409, 'ALREADY_FLUFFY'],
      [missing, 404, 'SHEEP_NOT_FOUND'],
      ['not-a-uuid', 404, 'SHEEP_NOT_FOUND'],
    ] as const) {
      const res = await post(
        `/rooms/${code}/sheep/${id}/wash`,
        {},
        me.cookie,
      ).expect(status);
      expect(res.body.code).toBe(reason);
    }
  });
});

describe('털이 자란 칸', () => {
  it('인증할 때마다 한 칸씩 자라고, 쉬어도 줄지 않는다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    const left = async () => {
      const { body } = await get(`/rooms/${code}`, me.cookie).expect(200);
      return body.me.fur;
    };
    const seen = [await left()];
    // 하루 걸러 인증한다
    for (let i = 0; i < 7; i++) {
      setNow(Date.parse('2027-01-03T03:00:00Z') + i * 2 * 86_400_000);
      await post(`/rooms/${code}/me/checkin`, {}, me.cookie).expect(200);
      seen.push(await left());
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
});

describe('이름과 목표 바꾸기', () => {
  it('바꿔도 오늘 인증, 인증 기록, 털 칸, 상태는 그대로다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    await post(`/rooms/${code}/me/checkin`, {}, me.cookie).expect(200);
    setNow('2027-01-04T03:00:00Z');
    await post(`/rooms/${code}/me/checkin`, {}, me.cookie).expect(200);
    const checkins = await prisma.checkin.findMany();
    const before = await get(`/rooms/${code}`, me.cookie).expect(200);
    expect(before.body.me).toMatchObject({
      checkedInToday: true,
      fur: 2,
    });

    const res = await patch(
      `/rooms/${code}/me`,
      { nickname: ' 새이름 ', goal: ' 책 읽기 ' },
      me.cookie,
    ).expect(200);

    expect(res.body).toEqual({
      nickname: '새이름',
      goal: '책 읽기',
      days: 127,
      restingToday: false,
    });
    const after = await get(`/rooms/${code}`, me.cookie).expect(200);
    expect(after.body).toEqual({
      ...before.body,
      sheep: [{ ...before.body.sheep[0], nickname: '새이름', goal: '책 읽기' }],
    });
    expect(await prisma.checkin.findMany()).toEqual(checkins);
  });

  it('하나만 보내면 그것만 바꾼다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    const goal = await patch(`/rooms/${code}/me`, { goal: '독서' }, me.cookie);
    expect(goal.body).toEqual({
      nickname: '나',
      goal: '독서',
      days: 127,
      restingToday: false,
    });
    const name = await patch(
      `/rooms/${code}/me`,
      { nickname: '너' },
      me.cookie,
    );
    expect(name.body).toEqual({
      nickname: '너',
      goal: '독서',
      days: 127,
      restingToday: false,
    });
  });

  it('같은 방 친구의 이름은 못 쓰고, 지금 내 이름은 그대로 보내도 된다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    await join(code, '친구');
    const res = await patch(
      `/rooms/${code}/me`,
      { nickname: '친구', goal: '독서' },
      me.cookie,
    ).expect(409);
    expect(res.body.code).toBe('NICKNAME_TAKEN');
    const same = await patch(
      `/rooms/${code}/me`,
      { nickname: '나', goal: '독서' },
      me.cookie,
    ).expect(200);
    expect(same.body).toEqual({
      nickname: '나',
      goal: '독서',
      days: 127,
      restingToday: false,
    });
  });

  it('빈 요청이나 긴 목표는 받지 않는다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    for (const body of [{}, { goal: '가'.repeat(8) }, { nickname: ' ' }]) {
      const res = await patch(`/rooms/${code}/me`, body, me.cookie).expect(400);
      expect(res.body.code).toBe('INVALID_INPUT');
      expect(res.body.message).toMatch(/[가-힣]/);
    }
  });
});

describe('다른 방 쿠키', () => {
  it('이름을 바꿔 넣어도 아무것도 할 수 없다', async () => {
    const [codeA, codeB] = [await createRoom('A'), await createRoom('B')];
    const a = await join(codeA, '에이');
    const b = await join(codeB, '비');
    for (const { id } of [a, b]) await neglect(id, 7);
    const before = await snapshot();

    for (const cookie of [
      '',
      a.cookie,
      `ewe_${codeB}=${a.token}`,
      `ewe_${codeB}=${hashToken(b.token)}`,
      `ewe_${codeB}=j:{"a":1}`,
    ]) {
      for (const res of [
        await post(`/rooms/${codeB}/me/checkin`, {}, cookie),
        await post(`/rooms/${codeB}/sheep/${b.id}/wash`, {}, cookie),
        await patch(`/rooms/${codeB}/me`, { goal: '낮잠' }, cookie),
        await get(`/rooms/${codeB}/me/news`, cookie),
        await post(`/rooms/${codeB}/me/news/seen`, { ids: [a.id] }, cookie),
        await post(`/rooms/${codeB}/me/recovery`, {}, cookie),
        await post(`/rooms/${codeB}/me/shear`, {}, cookie),
        await get(`/rooms/${codeB}/me/closet`, cookie),
        await get(`/rooms/${codeB}/me/badges`, cookie),
        await post(`/rooms/${codeB}/me/plays`, { kind: 'pet' }, cookie),
      ]) {
        expect([res.status, res.body.code]).toEqual([401, 'NOT_JOINED']);
      }
      const view = await get(`/rooms/${codeB}`, cookie).expect(200);
      expect(view.body.me).toBeNull();
    }
    expect(await snapshot()).toBe(before);
  });

  it('내 방 주소로 다른 방의 양을 씻길 수 없다', async () => {
    const [codeA, codeB] = [await createRoom('A'), await createRoom('B')];
    const a = await join(codeA, '에이');
    const b = await join(codeB, '비');
    await neglect(b.id, 7);
    const before = await snapshot();
    const res = await post(
      `/rooms/${codeA}/sheep/${b.id}/wash`,
      {},
      a.cookie,
    ).expect(404);
    expect(res.body.code).toBe('SHEEP_NOT_FOUND');
    expect(await snapshot()).toBe(before);
  });
});

describe('되찾기', () => {
  it('토큰으로 쿠키를 되살린다. 토큰은 응답에 없다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    const res = await post(`/rooms/${code}/recover`, {
      token: me.token,
    }).expect(200);
    expect(res.body).toEqual({ sheepId: me.id });
    expect(setCookie(res)).toContain(`${me.cookie}; Max-Age=${YEAR}`);
  });

  it('틀린 토큰과 다른 방의 토큰은 받지 않는다', async () => {
    const code = await createRoom();
    const other = await join(await createRoom('다른 방'), '남');
    for (const token of ['wrong', other.token]) {
      const res = await post(`/rooms/${code}/recover`, { token }).expect(401);
      expect(res.body.code).toBe('INVALID_TOKEN');
      expect(setCookie(res)).toBeUndefined();
    }
  });

  it('이 방에 다른 양의 쿠키가 있으면 replace: true일 때만 바꾼다', async () => {
    const code = await createRoom();
    const mine = await join(code, '나');
    const other = await join(code, '남');
    const recover = (body: object) =>
      post(`/rooms/${code}/recover`, body, mine.cookie);

    for (const body of [
      { token: other.token },
      { token: other.token, replace: false },
    ]) {
      const res = await recover(body).expect(409);
      expect(res.body.code).toBe('HAS_OTHER_SHEEP');
      expect(setCookie(res)).toBeUndefined();
    }
    const res = await recover({ token: other.token, replace: true });
    expect([res.status, res.body]).toEqual([200, { sheepId: other.id }]);
    expect(setCookie(res)).toContain(other.cookie);
  });

  it('같은 양이거나 쿠키가 유효하지 않으면 replace 없이 성공한다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    const elsewhere = await join(await createRoom('다른 방'), '나');
    for (const cookie of [
      me.cookie,
      `ewe_${code}=wrong`,
      `ewe_${code}=${elsewhere.token}`,
    ]) {
      const res = await post(
        `/rooms/${code}/recover`,
        { token: me.token },
        cookie,
      ).expect(200);
      expect(setCookie(res)).toContain(me.cookie);
    }
  });

  it('틀린 토큰이면 다른 양이 있어도 INVALID_TOKEN이다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    const res = await post(
      `/rooms/${code}/recover`,
      { token: 'wrong', replace: true },
      me.cookie,
    ).expect(401);
    expect(res.body.code).toBe('INVALID_TOKEN');
  });
});

describe('요청 횟수 제한', () => {
  it.each([
    ['방 만들기', 10, () => post('/rooms', {})],
    ['입장', 30, () => post('/rooms/AAAAAAAAAAAA/sheep', {})],
    ['되찾기', 20, () => post('/rooms/AAAAAAAAAAAA/recover', {})],
  ])('%s는 %i번까지만 받는다', async (_name, limit, send) => {
    for (let i = 0; i < limit; i++) expect((await send()).status).toBe(400);
    const res = await send();
    expect([res.status, res.body.code]).toEqual([429, 'TOO_MANY_REQUESTS']);
    expect(res.body.message).toMatch(/[가-힣]/);
  });

  it('방 보기에는 제한이 없다', async () => {
    const code = await createRoom();
    for (let i = 0; i < 40; i++) await get(`/rooms/${code}`).expect(200);
  });
});

describe('에러와 토큰 숨기기', () => {
  it('주소 앞에 /api가 없으면 404다', async () => {
    const code = await createRoom();
    await http().get(`/rooms/${code}`).expect(404);
  });

  it('없는 API 주소도 같은 에러 형식으로 답한다', async () => {
    const res = await get('/nothing').expect(404);
    expect(res.body).toEqual({ code: 'NOT_FOUND', message: '길을 잃었어요' });
  });

  it('잘못된 입력은 한국어로 알려준다', async () => {
    const res = await post('/rooms', { name: '가'.repeat(16) }).expect(400);
    expect(res.body).toEqual({
      code: 'INVALID_INPUT',
      message: '방 이름은 1~15자로 적어 주세요',
    });
    const broken = await http()
      .post('/api/rooms')
      .set('Content-Type', 'application/json')
      .send('{"name":')
      .expect(400);
    expect(broken.body.code).toBe('INVALID_INPUT');
    expect(broken.body.message).toMatch(/^[^a-z]+$/i);
  });

  it('토큰은 입장과 되찾기 링크 응답에만 있고, 해시는 어디에도 없다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    const friend = await join(code, '친구');
    await neglect(friend.id, 7);
    const responses = [
      await get(`/rooms/${code}`),
      await get(`/rooms/${code}`, me.cookie),
      await post(`/rooms/${code}/me/checkin`, {}, me.cookie),
      await post(`/rooms/${code}/sheep/${friend.id}/wash`, {}, me.cookie),
      await get(`/rooms/${code}/me/news`, friend.cookie),
      await post(`/rooms/${code}/recover`, { token: me.token }),
      await post(`/rooms/${code}/recover`, { token: me.token }, friend.cookie),
    ];
    const text = responses.map((res) => res.text).join('\n') + logs.join('\n');
    for (const { token } of [me, friend]) {
      expect(text).not.toContain(token);
      expect(text).not.toContain(hashToken(token));
    }
    expect(text).not.toMatch(/token/i);
  });

  it('서버 오류는 자세한 내용을 숨기고, 로그에서 토큰과 해시를 가린다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    const hash = hashToken(me.token);
    vi.spyOn(app.get(MemberService), 'findByToken').mockRejectedValue(
      new Error(`쿼리 실패 { token: "${me.token}", tokenHash: "${hash}" }`),
    );
    const res = await post(`/rooms/${code}/recover`, {
      token: me.token,
    }).expect(500);
    expect(res.body).toEqual({
      code: 'SERVER_ERROR',
      message: expect.stringMatching(/^[^a-z]+$/i),
    });
    const log = logs.join('\n');
    expect(log).toContain('쿼리 실패');
    expect(log).not.toContain(me.token);
    expect(log).not.toContain(hash);
  });
});
