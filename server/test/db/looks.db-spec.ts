import { toDbDate } from '../../src/prisma/db-date.js';
import { addDays, todayInSeoul } from '../../src/sheep/seoul-date.js';
import {
  createRoom,
  get,
  join,
  now,
  post,
  prisma,
  put,
  setRoll,
  useApi,
} from './api-app.js';

useApi();

const days = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    toDbDate(addDays(todayInSeoul(now), -i - 1)),
  );

/** 양털과 메달이 있는 양. 털을 5번 깎으면 메달 3개, 인증 30번이면 3개가 더 있다 */
async function knitter({ shears = 0, checkins = 0 }) {
  const code = await createRoom();
  const me = await join(code, '나');
  await prisma.shear.createMany({
    data: days(shears).map((shearedOn) => ({ sheepId: me.id, shearedOn })),
  });
  await prisma.checkin.createMany({
    data: days(checkins).map((doneOn) => ({ sheepId: me.id, doneOn })),
  });
  const path = `/rooms/${code}/me`;
  const knit = (look: object, kind = 'scarf') =>
    post(`${path}/knits`, { kind, ...look }, me.cookie);
  return { code, me, path, knit };
}

const colors = async () =>
  (await prisma.knit.findMany({ orderBy: { createdAt: 'asc' } })).map(
    ({ color }) => color,
  );

describe('무늬', () => {
  it('무늬 옷은 들판, 내 방 목록, 옷장, 소식에 두 번째 색까지 나온다', async () => {
    const { code, me, path, knit } = await knitter({ shears: 2 });
    const friend = await join(code, '친구');
    const look = { color: 'navy', pattern: 'stripe', accent: 'mustard' };
    const mine = await knit(look).expect(201);
    expect(mine.body.closet.items).toEqual([
      { id: mine.body.id, kind: 'scarf', ...look, worn: false, giftFrom: null },
    ]);
    await put(
      `${path}/knits/${mine.body.id}/worn`,
      { worn: true },
      me.cookie,
    ).expect(200);
    const given = await knit(look).expect(201);
    await post(
      `${path}/knits/${given.body.id}/gift`,
      { sheepId: friend.id },
      me.cookie,
    ).expect(200);

    const wearing = [{ kind: 'scarf', ...look }];
    const room = await get(`/rooms/${code}`, me.cookie).expect(200);
    expect(
      room.body.sheep.map((one: { wearing: object[] }) => one.wearing),
    ).toEqual([wearing, wearing]);
    const rooms = await get('/me/rooms', me.cookie).expect(200);
    expect(rooms.body.rooms[0].wearing).toEqual(wearing);
    const news = await get(`${path}/news`, friend.cookie).expect(200);
    expect(news.body.news[0].knit).toEqual({ ...wearing[0], worn: true });
  });

  it('맞지 않는 색과 무늬는 거절한다', async () => {
    const { knit } = await knitter({ shears: 5, checkins: 30 });
    for (const wrong of [
      { color: 'rainbow' },
      { color: 'white' },
      { color: 'navy', pattern: 'stripe' },
      { color: 'navy', accent: 'white' },
      { color: 'navy', pattern: 'snow', accent: 'navy' },
      { color: 'navy', pattern: 'snow', accent: 'rainbow' },
      { color: 'navy', pattern: 'dots', accent: 'white' },
    ]) {
      const { body } = await knit(wrong).expect(400);
      expect(body.code).toBe('INVALID_INPUT');
    }
    expect(await prisma.knit.count()).toBe(0);
  });

  it('무늬와 두 번째 색 중 하나만 있는 옷은 DB에도 못 넣는다', async () => {
    const { me } = await knitter({});
    const add = (look: object) =>
      prisma.knit.create({
        data: {
          makerId: me.id,
          ownerId: me.id,
          kind: 'hat',
          color: 'navy',
          ...look,
        },
      });
    await expect(add({ pattern: 'snow' })).rejects.toThrow();
    await expect(add({ accent: 'white' })).rejects.toThrow();
    await add({ pattern: 'snow', accent: 'white' });
  });

  it('무늬가 생기기 전에 뜬 옷은 그대로 민무늬다', async () => {
    const { code, me, path } = await knitter({ shears: 1 });
    // 예전 서버가 넣던 칸만 넣는다
    await prisma.$executeRaw`
      INSERT INTO knits (maker_id, owner_id, kind, color, worn)
      VALUES (${me.id}::uuid, ${me.id}::uuid, 'scarf', 'green', true)`;
    const old = {
      kind: 'scarf',
      color: 'green',
      pattern: null,
      accent: null,
    };
    const { body } = await get(`${path}/closet`, me.cookie).expect(200);
    expect(body.items).toMatchObject([{ ...old, worn: true }]);
    const room = await get(`/rooms/${code}`);
    expect(room.body.sheep[0].wearing).toEqual([old]);
  });
});

describe('색 잠금', () => {
  const COLOR_MEDALS = {
    navy: 0,
    mustard: 0,
    green: 0,
    pink: 3,
    sky: 6,
    purple: 10,
  };

  it('메달 수만큼 열리고, 바탕색과 두 번째 색을 모두 확인한다', async () => {
    const { code, me, path, knit } = await knitter({ shears: 5 });
    const { body } = await get(`${path}/closet`, me.cookie).expect(200);
    expect(body).toMatchObject({ medals: 3, colorMedals: COLOR_MEDALS });
    const room = await get(`/rooms/${code}`, me.cookie);
    expect(room.body.me).toMatchObject({
      medals: 3,
      colorMedals: COLOR_MEDALS,
    });

    for (const locked of [
      { color: 'sky' },
      { color: 'navy', pattern: 'snow', accent: 'sky' },
    ]) {
      const res = await knit(locked).expect(409);
      expect(res.body).toEqual({
        code: 'COLOR_LOCKED',
        message: '아직 안 열린 색이에요',
      });
    }
    const made = await knit({ color: 'pink' }).expect(201);
    // 처음 떠서 받은 메달까지 바로 센다
    expect(made.body.closet.medals).toBe(4);
  });

  it('메달이 줄면 다시 잠기지만 이미 뜬 옷은 남는다', async () => {
    const { me, path, knit } = await knitter({ shears: 3, checkins: 10 });
    await knit({ color: 'pink' }).expect(201);
    await prisma.checkin.deleteMany();
    await prisma.shear.deleteMany({
      where: { shearedOn: { lt: days(2)[1] } },
    });
    expect((await knit({ color: 'pink' }).expect(409)).body.code).toBe(
      'COLOR_LOCKED',
    );
    const { body } = await get(`${path}/closet`, me.cookie).expect(200);
    expect(body.items).toMatchObject([{ color: 'pink' }]);
  });
});

describe('무지개 실', () => {
  const striped = { color: 'navy', pattern: 'stripe', accent: 'white' };

  it('고른 것 대신 무지개가 되고, 양털은 똑같이 들고, 선물할 수 있다', async () => {
    const { code, me, path, knit } = await knitter({ shears: 2 });
    const friend = await join(code, '친구');
    setRoll(0);
    const { body } = await knit(striped).expect(201);
    expect(body.closet.wool).toBe(1);
    expect(body.closet.items).toMatchObject([
      { id: body.id, color: 'rainbow', pattern: null, accent: null },
    ]);
    // 화면에 미리 알려주는 값이 없다
    expect(Object.keys(body.closet).sort()).toEqual(
      ['colorMedals', 'fur', 'items', 'medals', 'shears', 'wool'].sort(),
    );
    expect(body.closet.colorMedals).not.toHaveProperty('rainbow');
    await post(
      `${path}/knits/${body.id}/gift`,
      { sheepId: friend.id },
      me.cookie,
    ).expect(200);
    const room = await get(`/rooms/${code}`);
    expect(room.body.sheep[1].wearing).toMatchObject([{ color: 'rainbow' }]);
  });

  it('7벌 동안 안 나오면 8벌째에 나오고, 그다음부터 다시 센다', async () => {
    const { knit } = await knitter({ shears: 16 });
    for (let i = 0; i < 16; i++) await knit(striped).expect(201);
    const cycle = [...Array<string>(7).fill('navy'), 'rainbow'];
    expect(await colors()).toEqual([...cycle, ...cycle]);
  });

  it('내가 뜬 것만 센다. 선물한 것은 세고 받은 것은 안 센다', async () => {
    const { code, me, knit } = await knitter({ shears: 8 });
    const friend = await join(code, '친구');
    await prisma.knit.createMany({
      data: [
        ...Array.from({ length: 7 }, () => ({
          makerId: me.id,
          ownerId: friend.id,
        })),
        ...Array.from({ length: 3 }, () => ({
          makerId: friend.id,
          ownerId: me.id,
          color: 'rainbow' as const,
        })),
      ].map((one) => ({ color: 'navy', kind: 'scarf', ...one })),
    });
    const { body } = await knit(striped).expect(201);
    expect(
      body.closet.items.find((one: { id: string }) => one.id === body.id),
    ).toMatchObject({ color: 'rainbow' });
  });

  it('동시에 떠도 양털만큼만 떠지고 무지개는 한 번만 나온다', async () => {
    const { knit } = await knitter({ shears: 8 });
    const results = await Promise.all(
      Array.from({ length: 10 }, () => knit(striped)),
    );
    expect(results.filter(({ status }) => status === 201)).toHaveLength(8);
    expect((await colors()).filter((color) => color === 'rainbow')).toEqual([
      'rainbow',
    ]);
  });
});
