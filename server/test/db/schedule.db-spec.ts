import { readFileSync } from 'node:fs';
import { fromDbDate } from '../../src/prisma/db-date.js';
import {
  createRoom,
  del,
  get,
  join,
  neglect,
  patch,
  post,
  prisma,
  setCookie,
  setNow,
  useApi,
} from './api-app.js';

useApi();

const MWF = 1 + 4 + 16;
/** 2027-01-04는 월요일이다. 그 주의 요일마다 낮 12시로 간다 */
const goTo = (day: number) =>
  setNow(Date.parse('2027-01-04T03:00:00Z') + day * 24 * 60 * 60 * 1000);
const [MON, TUE, WED, THU] = [0, 1, 2, 3];

async function joinWith(code: string, nickname: string, days?: number) {
  const res = await post(`/rooms/${code}/sheep`, {
    nickname,
    goal: '헬스',
    days,
  }).expect(201);
  return {
    id: res.body.sheepId as string,
    cookie: setCookie(res)!.split(';')[0],
  };
}

async function setup(day: number, days = MWF) {
  goTo(day);
  const code = await createRoom();
  const me = await joinWith(code, '나', days);
  const path = `/rooms/${code}/me`;
  return {
    code,
    me,
    checkin: () => post(`${path}/checkin`, {}, me.cookie).expect(200),
    undo: () => del(`${path}/checkin`, me.cookie).expect(200),
    update: (body: object) => patch(path, body, me.cookie),
    mine: async () => {
      const { body } = await get(`/rooms/${code}`, me.cookie).expect(200);
      const { state, days: mask, restingToday, checkedInToday } = body.sheep[0];
      return { state, days: mask, restingToday, checkedInToday };
    },
    due: async () => {
      const { dueOn } = await prisma.sheep.findUniqueOrThrow({
        where: { id: me.id },
      });
      return fromDbDate(dueOn);
    },
  };
}

it('요일을 안 보내면 매일이고, 틀린 요일은 받지 않는다', async () => {
  goTo(MON);
  const code = await createRoom();
  await joinWith(code, '매일');
  const { body } = await get(`/rooms/${code}`).expect(200);
  expect(body.sheep[0]).toMatchObject({ days: 127, restingToday: false });
  for (const days of [0, 128, 1.5, '3']) {
    const res = await post(`/rooms/${code}/sheep`, {
      nickname: '나',
      goal: '헬스',
      days,
    }).expect(400);
    expect(res.body.message).toBe('요일을 하나는 골라 주세요');
  }
});

it('쉬는 날에 해도 1번이고, 하루에 두 번 눌러도 1번이다', async () => {
  const { code, me, checkin, mine, due } = await setup(MON);
  expect(await due()).toBe('2027-01-06');
  goTo(TUE);
  expect(await mine()).toEqual({
    state: 'fluffy',
    days: MWF,
    restingToday: true,
    checkedInToday: false,
  });
  await checkin();
  await checkin();
  expect(await prisma.checkin.count()).toBe(1);
  expect(await mine()).toMatchObject({
    restingToday: false,
    checkedInToday: true,
  });
  const { body } = await get(`/rooms/${code}`, me.cookie);
  expect(body.me.fur).toBe(1);
  // 쉬는 날에 했어도 수요일은 해야 한다
  expect(await due()).toBe('2027-01-06');
});

it('취소하면 누르기 전 값으로 돌아간다', async () => {
  const { me, checkin, undo, mine, due } = await setup(MON);
  goTo(TUE);
  await checkin();
  expect((await undo()).body).toEqual({ state: 'fluffy', restingToday: true });
  expect(await due()).toBe('2027-01-06');

  goTo(THU);
  await neglect(me.id, 4);
  const before = await due();
  await checkin();
  expect(await mine()).toMatchObject({ state: 'fluffy' });
  expect((await undo()).body).toEqual({ state: 'dirty', restingToday: false });
  expect(await due()).toBe(before);
});

describe('설정에서 요일 바꾸기', () => {
  it('뽀송하면 바로 바뀌고, 이름만 바꾸면 due_on은 그대로다', async () => {
    const { update, due, checkin } = await setup(MON, 127);
    goTo(TUE);
    expect((await update({ days: MWF }).expect(200)).body).toEqual({
      nickname: '나',
      goal: '헬스',
      days: MWF,
      restingToday: true,
    });
    expect(await due()).toBe('2027-01-06');
    await checkin();
    await update({ days: 2 }).expect(200);
    expect(await due()).toBe('2027-01-12');
    // 같은 요일을 다시 보내거나 이름만 바꾼다
    goTo(WED);
    await prisma.sheep.updateMany({
      data: { dueOn: new Date('2027-01-08T00:00:00Z') },
    });
    await update({ nickname: '선장', goal: '책', days: 2 }).expect(200);
    await update({ nickname: '도요' }).expect(200);
    expect(await due()).toBe('2027-01-08');
  });

  it('입장한 날에는 요일을 바꿔도 오늘은 안 해도 된다. 다음 날부터는 아니다', async () => {
    const { me, update, due, mine } = await setup(TUE, 127);
    // created_at은 DB 시계라서 테스트의 오늘에 맞춘다
    const joinedAt = (time: string) =>
      prisma.sheep.update({
        where: { id: me.id },
        data: { createdAt: new Date(time) },
      });
    // 한국 시간으로 화요일 0시
    await joinedAt('2027-01-04T15:00:00Z');
    await update({ days: 2 }).expect(200);
    expect(await due()).toBe('2027-01-12');
    expect(await mine()).toMatchObject({ state: 'fluffy', days: 2 });
    await update({ days: 127 }).expect(200);
    expect(await due()).toBe('2027-01-06');

    // 한국 시간으로 월요일 밤에 입장했으면 화요일은 해야 한다
    await joinedAt('2027-01-04T14:59:59Z');
    await neglect(me.id, 0);
    await update({ days: 2 }).expect(200);
    expect(await due()).toBe('2027-01-05');
  });

  it('이미 더러우면 요일은 바뀌어도 깨끗해지지 않는다', async () => {
    const { me, update, mine, due } = await setup(THU, 127);
    await neglect(me.id, 3);
    const before = await due();
    const { body } = await update({ days: 1 }).expect(200);
    expect(body).toMatchObject({ days: 1, restingToday: false });
    expect(await due()).toBe(before);
    expect(await mine()).toMatchObject({ state: 'dirty', days: 1 });
  });

  it('이름이 겹치면 요일도 바뀌지 않는다', async () => {
    const { code, update, mine } = await setup(MON);
    await join(code, '지은');
    const res = await update({ nickname: '지은', days: 1 }).expect(409);
    expect(res.body.code).toBe('NICKNAME_TAKEN');
    expect(await mine()).toMatchObject({ days: MWF });
  });

  it('요일 바꾸기와 인증이 동시에 와도 새 요일로 계산한다', async () => {
    const { me, checkin, update, due } = await setup(MON, 127);
    goTo(TUE);
    for (let i = 0; i < 20; i++) {
      await prisma.checkin.deleteMany();
      await prisma.sheep.update({ where: { id: me.id }, data: { days: 127 } });
      await neglect(me.id, 0);
      const change = () => update({ days: MWF }).expect(200);
      await Promise.all(i % 2 ? [change(), checkin()] : [checkin(), change()]);
      expect(await due()).toBe('2027-01-06');
    }
  });
});

it('먼지 묻은 양을 씻기면 다음 하는 날까지 뽀송하고 쉬는 날이 된다', async () => {
  const { code, me, mine, due } = await setup(MON);
  const friend = await join(code, '지은');
  goTo(THU);
  expect(await mine()).toMatchObject({ state: 'dusty', restingToday: false });
  await post(`/rooms/${code}/sheep/${me.id}/wash`, {}, friend.cookie).expect(
    200,
  );
  expect(await due()).toBe('2027-01-08');
  expect(await mine()).toMatchObject({ state: 'fluffy', restingToday: true });
});

it('내 방 목록에도 쉬는 날인지 알려준다', async () => {
  const { me, checkin } = await setup(MON);
  const first = async () => {
    const { body } = await get('/me/rooms', me.cookie).expect(200);
    return body.rooms[0];
  };
  goTo(TUE);
  expect(await first()).toMatchObject({ restingToday: true, missedDays: 0 });
  await checkin();
  expect(await first()).toMatchObject({
    restingToday: false,
    checkedInToday: true,
  });
  goTo(THU);
  expect(await first()).toMatchObject({ restingToday: false, missedDays: 1 });
});

it('마이그레이션해도 지금 있는 양의 상태가 하나도 바뀌지 않는다', async () => {
  const file = (name: string) =>
    readFileSync(`prisma/migrations/${name}/migration.sql`, 'utf8');
  // 예전 계산과 새 계산을 SQL로 적어서 40일치 양을 견준다
  const stateOf = (missed: string) =>
    `CASE WHEN ${missed} <= 0 THEN 'fluffy' WHEN ${missed} <= 2 THEN 'dusty'
          WHEN ${missed} <= 6 THEN 'dirty' ELSE 'sulky' END`;
  const rows = await prisma
    .$transaction(async (tx) => {
      const run = async (sql: string) => {
        for (const part of sql.replace(/^--.*$/gm, '').split(';')) {
          if (part.trim()) await tx.$executeRawUnsafe(part);
        }
      };
      await run('CREATE SCHEMA before; SET LOCAL search_path TO before');
      await run(file('20261225101813_init'));
      await run(file('20261226014500_knits_and_badges'));
      await run(file('20261226033000_leave_rest_undo'));
      await run(`INSERT INTO rooms (code, name) VALUES ('old', '옛날 방');
        INSERT INTO sheep (room_id, nickname, goal, token_hash, clean_on)
          SELECT id, 'n' || i, '운동', 'h' || i, date '2027-01-05' - i
          FROM rooms, generate_series(0, 40) AS i;
        INSERT INTO checkins (sheep_id, done_on, prev_clean_on)
          SELECT id, clean_on, CASE WHEN nickname <> 'n0' THEN clean_on - 2 END
          FROM sheep;
        CREATE TABLE old AS SELECT id, clean_on,
          ${stateOf(`(date '2027-01-05' - clean_on - 1)`)} AS state FROM sheep`);
      await run(file('20261226050000_weekdays'));
      const result = await tx.$queryRawUnsafe(`SELECT count(*)::int AS total,
          count(DISTINCT old.state)::int AS kinds,
          count(*) FILTER (WHERE old.state = ${stateOf(`(date '2027-01-05' - due_on)`)})::int AS same,
          count(*) FILTER (WHERE old.clean_on = sheep.clean_on AND days = 127)::int AS kept,
          count(*) FILTER (WHERE prev_due_on IS NOT DISTINCT FROM prev_clean_on + 1)::int AS undo
        FROM sheep JOIN old USING (id) JOIN checkins ON sheep_id = sheep.id`);
      throw Object.assign(new Error('되돌린다'), { result });
    })
    .catch((error: { result?: unknown }) => {
      if (!error.result) throw error;
      return error.result;
    });
  expect(rows).toEqual([{ total: 41, kinds: 4, same: 41, kept: 41, undo: 41 }]);
});
