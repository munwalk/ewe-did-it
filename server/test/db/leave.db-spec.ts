import { readFileSync } from 'node:fs';
import request from 'supertest';
import { toDbDate } from '../../src/prisma/db-date.js';
import { PresenceService } from '../../src/sheep/presence.service.js';
import { SheepService } from '../../src/sheep/sheep.service.js';
import { hashToken } from '../../src/sheep/token.js';
import {
  app,
  createRoom,
  del,
  get,
  join,
  neglect,
  now,
  patch,
  post,
  prisma,
  setCookie,
  setNow,
  useApi,
} from './api-app.js';

useApi();

const DAY = 24 * 60 * 60 * 1000;
const START = '2027-01-03T03:00:00Z';
const daysLater = (days: number) => setNow(Date.parse(START) + days * DAY);

type Named = { id: string; nickname: string };
const names = async (code: string, cookie = '') => {
  const { body } = await get(`/rooms/${code}`, cookie).expect(200);
  return (body.sheep as Named[]).map(({ nickname }) => nickname);
};

describe('내 방 목록', () => {
  const myRooms = async (...cookies: string[]) => {
    const res = await get('/me/rooms', cookies.join('; ')).expect(200);
    return res.body.rooms as { code: string; name: string }[];
  };

  it('쿠키가 있는 방을 최근에 들어간 순서로 준다. 상태는 계산한다', async () => {
    const [a, b] = [await createRoom('첫 방'), await createRoom('둘째 방')];
    const inA = await join(a, '나');
    const inB = await join(b, '도요');
    await neglect(inB.id, 3);
    daysLater(1);
    await get(`/rooms/${a}`, inA.cookie);
    await post(`/rooms/${a}/me/checkin`, {}, inA.cookie);

    expect(await myRooms(inB.cookie, inA.cookie)).toEqual([
      {
        code: a,
        name: '첫 방',
        nickname: '나',
        state: 'fluffy',
        wearing: [],
        checkedInToday: true,
        restingToday: false,
        missedDays: 0,
      },
      {
        code: b,
        name: '둘째 방',
        nickname: '도요',
        state: 'dirty',
        wearing: [],
        checkedInToday: false,
        restingToday: false,
        missedDays: 4,
      },
    ]);
  });

  it('쿠키가 없거나, 틀렸거나, 다른 방의 토큰이거나, 나갔으면 없다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    expect(await myRooms()).toEqual([]);
    expect(await myRooms(`ewe_${code}=wrong`, 'other=1')).toEqual([]);
    const other = await createRoom();
    expect(await myRooms(`ewe_${other}=${me.token}`)).toEqual([]);
    await del(`/rooms/${code}/me`, me.cookie).expect(204);
    expect(await myRooms(me.cookie)).toEqual([]);
  });

  it('예전 경로에 심은 쿠키는 방에 한 번 들어가면 목록에 나온다', async () => {
    const code = await createRoom();
    const me = await join(code, '나');
    const old = `/api/rooms/${code}`;
    const agent = request.agent(app.getHttpServer());
    agent.jar.setCookie(`${me.cookie}; Path=${old}`, '127.0.0.1', '/');
    const list = async () =>
      (await agent.get('/api/me/rooms').expect(200)).body.rooms;

    expect(await list()).toEqual([]);
    const { body } = await agent.get(old).expect(200);
    expect(body.me.sheepId).toBe(me.id);
    expect(await list()).toHaveLength(1);
    await agent.post(`${old}/me/checkin`).expect(200);
    // 예전 쿠키가 남아 있으면 바꾼 양보다 먼저 읽힌다
    const other = await join(code, '다른 양');
    await agent
      .post(`${old}/recover`)
      .send({ token: other.token, replace: true })
      .expect(200);
    expect((await agent.get(old)).body.me.sheepId).toBe(other.id);
  });
});

describe('방에서 나가기', () => {
  it('자리가 비고, 쿠키와 되찾기 링크를 못 쓴다. 이름은 다시 쓸 수 있다', async () => {
    const code = await createRoom();
    const me = await join(code, '도요');
    for (const name of ['둘', '셋', '넷', '다섯']) await join(code, name);
    const res = await del(`/rooms/${code}/me`, me.cookie).expect(204);
    for (const cookie of res.headers['set-cookie'] as unknown as string[]) {
      expect(cookie).toMatch(/=; .*Expires=Thu, 01 Jan 1970/);
    }

    expect(await names(code)).toEqual(['둘', '셋', '넷', '다섯']);
    expect((await get(`/rooms/${code}`, me.cookie)).body.me).toBeNull();
    await post(`/rooms/${code}/me/checkin`, {}, me.cookie).expect(401);
    const back = await post(`/rooms/${code}/recover`, { token: me.token });
    expect([back.status, back.body]).toEqual([
      409,
      { code: 'SHEEP_LEFT', message: '이미 떠난 양이에요' },
    ]);
    expect(setCookie(back)).toBeUndefined();
    await join(code, '도요');
    expect(await prisma.sheep.count()).toBe(6);
  });

  it('떠준 옷과 지난 소식의 이름은 남고, 씻기거나 선물할 수는 없다', async () => {
    const code = await createRoom();
    const [me, friend] = [await join(code, '도요'), await join(code, '지은')];
    await neglect(friend.id, 7);
    await post(`/rooms/${code}/sheep/${friend.id}/wash`, {}, me.cookie);
    await prisma.knit.create({
      data: {
        makerId: me.id,
        ownerId: friend.id,
        kind: 'hat',
        color: 'navy',
        giftedAt: now,
      },
    });
    const { id: knitId } = await prisma.knit.create({
      data: {
        makerId: friend.id,
        ownerId: friend.id,
        kind: 'hat',
        color: 'navy',
      },
    });
    await neglect(me.id, 7);
    await del(`/rooms/${code}/me`, me.cookie).expect(204);

    const closet = await get(`/rooms/${code}/me/closet`, friend.cookie);
    expect(closet.body.items[0].giftFrom).toBe('도요');
    const { body } = await get(`/rooms/${code}/me/news`, friend.cookie);
    expect(body.news.map((one: { from: Named }) => one.from.nickname)).toEqual([
      '도요',
      '도요',
    ]);
    await post(`/rooms/${code}/sheep/${me.id}/wash`, {}, friend.cookie).expect(
      404,
    );
    await post(
      `/rooms/${code}/me/knits/${knitId}/gift`,
      { sheepId: me.id },
      friend.cookie,
    ).expect(404);
  });
});

describe('친구 양 쉬게 하기', () => {
  async function pair() {
    const code = await createRoom();
    const [me, friend] = [await join(code, '나'), await join(code, '현우')];
    const rest = (id = friend.id) =>
      post(`/rooms/${code}/sheep/${id}/rest`, {}, me.cookie);
    return { code, me, friend, rest };
  }

  it('방을 안 연 지 7일이 넘은 친구만 알려주고 쉬게 한다', async () => {
    const { code, me, friend, rest } = await pair();
    const away = async () =>
      (await get(`/rooms/${code}`, me.cookie)).body.me.awayFriends;
    daysLater(7);
    expect(await away()).toEqual([]);
    expect((await rest().expect(409)).body.code).toBe('NOT_AWAY');
    daysLater(8);
    expect(await away()).toEqual([{ sheepId: friend.id, days: 8 }]);
    const before = await prisma.sheep.findUnique({ where: { id: friend.id } });
    await rest().expect(204);
    await rest().expect(204);
    expect(await names(code)).toEqual(['나']);
    const after = await prisma.sheep.findUnique({ where: { id: friend.id } });
    expect(after).toEqual({ ...before, restingAt: now });
  });

  it('목표를 안 해도 매일 보러 오면 대상이 아니다. 하루 한 번만 적는다', async () => {
    const { code, friend, rest } = await pair();
    const seen = async () =>
      (await prisma.sheep.findUnique({ where: { id: friend.id } }))!.lastSeenAt;
    daysLater(6);
    await get(`/rooms/${code}`, friend.cookie);
    const first = await seen();
    expect(first).toEqual(now);
    setNow(now.getTime() + 60_000);
    await get(`/rooms/${code}`, friend.cookie);
    expect(await seen()).toEqual(first);
    daysLater(9);
    await rest().expect(409);
  });

  it('다른 방 사람은 못 하고, 나는 대상이 아니다', async () => {
    const { code, me, friend, rest } = await pair();
    const stranger = await join(await createRoom(), '남');
    daysLater(8);
    await post(`/rooms/${code}/sheep/${friend.id}/rest`).expect(401);
    await rest(stranger.id).expect(404);
    await get(`/rooms/${code}`, me.cookie);
    await rest(me.id).expect(409);
  });

  it('주인이 방을 열면 저절로 돌아온다. 되찾기 링크로 와도 같다', async () => {
    const { code, friend, rest } = await pair();
    daysLater(8);
    await rest();
    // 들판을 다시 열기 전에는 아무것도 못 한다
    const checkin = post(`/rooms/${code}/me/checkin`, {}, friend.cookie);
    expect((await checkin).body.code).toBe('RESTING');
    await post(`/rooms/${code}/recover`, { token: friend.token }).expect(200);
    const { body } = await get(`/rooms/${code}`, friend.cookie);
    expect(body.me.sheepId).toBe(friend.id);
    expect(body.resting).toBeNull();
    expect(await names(code)).toEqual(['나', '현우']);
  });

  it('자리가 없으면 기다렸다가, 자리가 나면 돌아온다', async () => {
    const { code, me, friend, rest } = await pair();
    daysLater(8);
    await rest();
    for (const name of ['둘', '셋', '넷', '다섯']) await join(code, name);
    const { body } = await get(`/rooms/${code}`, friend.cookie).expect(200);
    expect([body.me, body.resting]).toEqual([
      null,
      { nickname: '현우', reason: 'ROOM_FULL' },
    ]);
    await del(`/rooms/${code}/me`, me.cookie).expect(204);
    expect(await names(code, friend.cookie)).toContain('현우');
  });

  it('그사이 같은 이름이 생겼으면 이름만 새로 정한다', async () => {
    const { code, friend, rest } = await pair();
    daysLater(8);
    await rest();
    await join(code, '현우');
    const { body } = await get(`/rooms/${code}`, friend.cookie).expect(200);
    expect(body.resting).toEqual({
      nickname: '현우',
      reason: 'NICKNAME_TAKEN',
    });
    const back = (nickname: string) =>
      post(`/rooms/${code}/me/return`, { nickname }, friend.cookie);
    expect((await back('나').expect(409)).body.code).toBe('NICKNAME_TAKEN');
    await back('현우2').expect(204);
    expect(await names(code, friend.cookie)).toEqual(['나', '현우2', '현우']);
    // 들판에 있는 이름으로는 여전히 바꿀 수 없다
    await patch(
      `/rooms/${code}/me`,
      { nickname: '현우' },
      friend.cookie,
    ).expect(409);
  });

  it('한 자리에 돌아오는 양과 새 양이 동시에 와도 다섯을 넘지 않는다', async () => {
    const presence = new PresenceService(prisma);
    const service = new SheepService(prisma);
    for (let i = 0; i < 20; i++) {
      const { id: roomId } = await prisma.room.create({
        data: { code: `race-${i}`, name: '방' },
      });
      const add = (n: number, restingAt: Date | null) =>
        prisma.sheep.create({
          data: {
            roomId,
            nickname: `양${n}`,
            goal: '운동',
            tokenHash: hashToken(`${i}-${n}`),
            cleanOn: toDbDate('2027-01-03'),
            dueOn: toDbDate('2027-01-03'),
            restingAt,
          },
        });
      for (let n = 0; n < 4; n++) await add(n, null);
      const { id } = await add(4, now);
      const comeBack = () => presence.comeBack({ id, roomId }, now);
      const newcomer = () =>
        service.join(roomId, { nickname: '새양', goal: '운동' }, '2027-01-03');
      const results = await Promise.all(
        i % 2 ? [comeBack(), newcomer()] : [newcomer(), comeBack()],
      );
      expect(results.filter(({ ok }) => ok)).toHaveLength(1);
      expect(
        await prisma.sheep.count({ where: { roomId, restingAt: null } }),
      ).toBe(5);
    }
  });
});

describe('"오늘 했어요" 취소', () => {
  const setup = async (missedDays: number) => {
    const code = await createRoom();
    const me = await join(code, '나');
    await neglect(me.id, missedDays);
    const path = `/rooms/${code}/me`;
    return {
      me,
      path,
      code,
      checkin: (body = {}) => post(`${path}/checkin`, body, me.cookie),
      undo: () => del(`${path}/checkin`, me.cookie),
    };
  };
  const wait = (ms: number) => setNow(now.getTime() + ms);

  it('기록을 지우고 원래 상태로 돌아간다. 다시 할 수 있다', async () => {
    const { me, code, checkin, undo } = await setup(4);
    await checkin().expect(200);
    wait(9000);
    await checkin().expect(200);
    expect((await undo().expect(200)).body).toEqual({
      state: 'dirty',
      restingToday: false,
    });
    const { body } = await get(`/rooms/${code}`, me.cookie);
    expect(body.me).toMatchObject({ checkedInToday: false, fur: 0 });
    expect(await prisma.checkin.count()).toBe(0);
    expect((await undo().expect(409)).body.code).toBe('CANNOT_UNDO');
    await checkin().expect(200);
    expect(await prisma.checkin.count()).toBe(1);
  });

  it('누른 다음 자정이 지나도 어제 기록을 취소한다', async () => {
    const { checkin, undo } = await setup(0);
    setNow('2027-01-03T14:59:58Z');
    await checkin().expect(200);
    wait(4000);
    expect((await undo().expect(200)).body).toEqual({
      state: 'dusty',
      restingToday: false,
    });
    expect(await prisma.checkin.count()).toBe(0);
  });

  it('10초가 지났거나, 욕탕에서 했거나, 털을 깎았으면 거절한다', async () => {
    const late = await setup(1);
    await late.checkin();
    wait(10_001);
    await late.undo().expect(409);

    const bathed = await setup(1);
    await bathed.checkin({ bath: true });
    await bathed.undo().expect(409);

    const sheared = await setup(1);
    await prisma.checkin.createMany({
      data: Array.from({ length: 6 }, (_, i) => ({
        sheepId: sheared.me.id,
        doneOn: toDbDate(`2026-12-0${i + 1}`),
      })),
    });
    await sheared.checkin();
    wait(1000);
    await post(`${sheared.path}/shear`, {}, sheared.me.cookie).expect(200);
    wait(1000);
    await sheared.undo().expect(409);
    expect(await prisma.checkin.count()).toBe(9);
  });

  it('취소를 만들기 전에 한 기록은 그대로 둔다', async () => {
    const { me, undo } = await setup(0);
    await prisma.checkin.create({
      data: { sheepId: me.id, doneOn: toDbDate('2027-01-03'), createdAt: now },
    });
    await undo().expect(409);
    expect(await prisma.checkin.count()).toBe(1);
  });
});

it('친구와 동시에 씻기면 늦은 쪽에게 누가 먼저 씻겼는지 알려준다', async () => {
  const code = await createRoom();
  const [me, first, dirty] = [
    await join(code, '나'),
    await join(code, '지은'),
    await join(code, '현우'),
  ];
  await neglect(dirty.id, 7);
  const wash = (cookie: string) =>
    post(`/rooms/${code}/sheep/${dirty.id}/wash`, {}, cookie);
  await wash(first.cookie).expect(200);
  expect((await wash(me.cookie).expect(409)).body).toEqual({
    code: 'ALREADY_WASHED',
    message: '이미 씻었어요. 이제 주인 차례예요',
    washedBy: { id: first.id, nickname: '지은' },
    state: 'dirty',
  });
  expect(await prisma.wash.count({ where: { washerId: me.id } })).toBe(0);
});

it('마이그레이션해도 이미 있는 양과 기록이 그대로다', async () => {
  const file = (name: string) =>
    readFileSync(`prisma/migrations/${name}/migration.sql`, 'utf8');
  const lines = await prisma
    .$transaction(async (tx) => {
      const run = async (sql: string) => {
        for (const part of sql.replace(/^--.*$/gm, '').split(';')) {
          if (part.trim()) await tx.$executeRawUnsafe(part);
        }
      };
      await run('CREATE SCHEMA before; SET LOCAL search_path TO before');
      await run(file('20261225101813_init'));
      await run(file('20261226014500_knits_and_badges'));
      await run(`INSERT INTO rooms (code, name) VALUES ('old', '옛날 방');
        INSERT INTO sheep (room_id, nickname, goal, token_hash, clean_on)
          SELECT id, '지은', '운동', 'hash', '2026-12-20' FROM rooms;
        INSERT INTO checkins (sheep_id, done_on)
          SELECT id, '2026-12-20' FROM sheep`);
      await run(file('20261226033000_leave_rest_undo'));
      const rows = await tx.$queryRawUnsafe(`SELECT nickname, token_hash,
          clean_on::text, left_at, resting_at, last_seen_at > now() - interval '1 second' AS seen_now,
          done_on::text, prev_clean_on
        FROM sheep JOIN checkins ON sheep_id = sheep.id`);
      throw Object.assign(new Error('되돌린다'), { rows });
    })
    .catch((error: { rows?: unknown }) => {
      if (!error.rows) throw error;
      return error.rows;
    });
  expect(lines).toEqual([
    {
      nickname: '지은',
      token_hash: 'hash',
      clean_on: '2026-12-20',
      left_at: null,
      resting_at: null,
      seen_now: true,
      done_on: '2026-12-20',
      prev_clean_on: null,
    },
  ]);
});
