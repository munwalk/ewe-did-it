import { toDbDate } from '../../src/prisma/db-date.js';
import { addDays, todayInSeoul } from '../../src/sheep/seoul-date.js';
import { hashToken } from '../../src/sheep/token.js';
import {
  createRoom,
  get,
  join,
  logs,
  neglect,
  now,
  post,
  prisma,
  put,
  setNow,
  useApi,
} from './api-app.js';

useApi();

/** 지난 며칠 동안 인증하고, 오늘 상태는 뽀송하게 둔다 */
async function checkedIn(sheepId: string, days: number) {
  await prisma.checkin.createMany({
    data: Array.from({ length: days }, (_, i) => ({
      sheepId,
      doneOn: toDbDate(addDays(todayInSeoul(now), -i - 1)),
    })),
  });
}

/** 지난 며칠 동안 털을 깎아서 양털이 그만큼 있다 */
async function sheared(sheepId: string, days: number) {
  await prisma.shear.createMany({
    data: Array.from({ length: days }, (_, i) => ({
      sheepId,
      shearedOn: toDbDate(addDays(todayInSeoul(now), -i - 1)),
    })),
  });
}

async function pair() {
  const code = await createRoom();
  const me = await join(code, '나');
  const friend = await join(code, '친구');
  return { code, me, friend, path: `/rooms/${code}/me` };
}

describe('털 깎기', () => {
  it('7칸이 차면 깎고, 그날은 깎은 모습이다. 다음 날은 원래대로 돌아온다', async () => {
    const { code, me, friend, path } = await pair();
    await checkedIn(me.id, 9);

    const res = await post(`${path}/shear`, {}, me.cookie).expect(200);
    expect(res.body).toMatchObject({ wool: 1, shears: 1, fur: 2, items: [] });

    const view = async () => {
      const { body } = await get(`/rooms/${code}`, friend.cookie);
      return body.sheep.find((s: { id: string }) => s.id === me.id);
    };
    expect(await view()).toMatchObject({ state: 'shorn', canWash: false });
    const checkin = await post(`${path}/checkin`, {}, me.cookie).expect(200);
    expect(checkin.body).toEqual({ state: 'shorn' });
    setNow('2027-01-04T03:00:00Z');
    expect(await view()).toMatchObject({ state: 'fluffy' });
  });

  it('덜 자랐거나, 더럽거나, 오늘 이미 깎았으면 이유를 알려준다', async () => {
    const { me, path } = await pair();
    const shear = async () => {
      const res = await post(`${path}/shear`, {}, me.cookie);
      return [res.status, res.body.code];
    };
    await checkedIn(me.id, 6);
    expect(await shear()).toEqual([409, 'NOT_ENOUGH_FUR']);
    await prisma.checkin.deleteMany();
    await checkedIn(me.id, 14);
    await neglect(me.id, 1);
    expect(await shear()).toEqual([409, 'NOT_FLUFFY']);
    await neglect(me.id, 0);
    expect((await shear())[0]).toBe(200);
    expect(await shear()).toEqual([409, 'ALREADY_SHEARED']);
  });

  it('동시에 눌러도 한 번만 깎인다', async () => {
    const { me, path } = await pair();
    await checkedIn(me.id, 14);
    const results = await Promise.all(
      [1, 2, 3].map(() => post(`${path}/shear`, {}, me.cookie)),
    );
    expect(results.map(({ status }) => status).sort((a, b) => a - b)).toEqual([
      200, 409, 409,
    ]);
    expect(await prisma.shear.count()).toBe(1);
  });
});

describe('뜨개와 옷장', () => {
  const knit = async (path: string, cookie: string, kind: string) =>
    (await post(`${path}/knits`, { kind, color: 'navy' }, cookie).expect(201))
      .body.id as string;

  it('뜨면 양털이 줄고 옷장에만 들어간다. 모자라면 못 뜬다', async () => {
    const { me, path } = await pair();
    await sheared(me.id, 3);
    const res = await post(
      `${path}/knits`,
      { kind: 'hat', color: 'mustard' },
      me.cookie,
    ).expect(201);
    expect(res.body).toEqual({
      id: expect.any(String),
      closet: {
        wool: 1,
        shears: 3,
        fur: expect.any(Number),
        medals: expect.any(Number),
        colorMedals: expect.any(Object),
        items: [
          {
            id: res.body.id,
            kind: 'hat',
            color: 'mustard',
            pattern: null,
            accent: null,
            worn: false,
            giftFrom: null,
          },
        ],
      },
    });
    const poor = await post(
      `${path}/knits`,
      { kind: 'socks', color: 'navy' },
      me.cookie,
    ).expect(409);
    expect(poor.body.code).toBe('NOT_ENOUGH_WOOL');
    await post(
      `${path}/knits`,
      { kind: 'hat', color: 'red' },
      me.cookie,
    ).expect(400);
  });

  it('동시에 떠도 가진 양털만큼만 떠진다', async () => {
    const { me, path } = await pair();
    await sheared(me.id, 2);
    const body = { kind: 'scarf', color: 'green' };
    const results = await Promise.all(
      [1, 2, 3, 4].map(() => post(`${path}/knits`, body, me.cookie)),
    );
    expect(results.filter(({ status }) => status === 201)).toHaveLength(2);
    expect(await prisma.knit.count()).toBe(2);
  });

  it('종류마다 하나씩 입고, 새로 입으면 바꿔 입는다. 들판에서도 보인다', async () => {
    const { code, me, path } = await pair();
    await sheared(me.id, 4);
    const [first, second, hat] = [
      await knit(path, me.cookie, 'scarf'),
      await knit(path, me.cookie, 'scarf'),
      await knit(path, me.cookie, 'hat'),
    ];
    const wear = (id: string, worn: boolean) =>
      put(`${path}/knits/${id}/worn`, { worn }, me.cookie).expect(200);
    await wear(first, true);
    await wear(hat, true);
    const { body } = await wear(second, true);
    const worn = body.items
      .filter((item: { worn: boolean }) => item.worn)
      .map((item: { id: string }) => item.id);
    expect(worn.sort()).toEqual([second, hat].sort());

    await wear(hat, false);
    const view = await get(`/rooms/${code}`);
    expect(view.body.sheep[0].wearing).toEqual([
      { kind: 'scarf', color: 'navy', pattern: null, accent: null },
    ]);
  });

  it('선물하면 안 입은 종류는 바로 입혀주고, 입고 있으면 옷장에만 넣는다', async () => {
    const { me, friend, path } = await pair();
    await sheared(me.id, 2);
    for (let i = 0; i < 2; i++) {
      const id = await knit(path, me.cookie, 'scarf');
      const res = await post(
        `${path}/knits/${id}/gift`,
        { sheepId: friend.id },
        me.cookie,
      ).expect(200);
      expect(res.body.items).toEqual([]);
      expect(res.body.wool).toBe(1 - i);
    }
    const { body } = await get(`${path}/closet`, friend.cookie).expect(200);
    expect(
      body.items.map((i: { worn: boolean; giftFrom: string }) => [
        i.worn,
        i.giftFrom,
      ]),
    ).toEqual([
      [true, '나'],
      [false, '나'],
    ]);
  });

  it('둘이 동시에 선물해도 하나만 입는다', async () => {
    const { code, me, friend, path } = await pair();
    const third = await join(code, '셋째');
    const ids: [string, string][] = [];
    for (const { id, cookie } of [me, third]) {
      await sheared(id, 1);
      ids.push([await knit(path, cookie, 'scarf'), cookie]);
    }
    const results = await Promise.all(
      ids.map(([id, cookie]) =>
        post(`${path}/knits/${id}/gift`, { sheepId: friend.id }, cookie),
      ),
    );
    expect(results.map(({ status }) => status)).toEqual([200, 200]);
    expect(await prisma.knit.count({ where: { worn: true } })).toBe(1);
  });

  it('받은 옷은 다시 못 주고, 남의 옷과 다른 방 친구에게는 손댈 수 없다', async () => {
    const { me, friend, path } = await pair();
    const stranger = await join(await createRoom('다른 방'), '남');
    await sheared(me.id, 2);
    const [given, kept] = [
      await knit(path, me.cookie, 'scarf'),
      await knit(path, me.cookie, 'scarf'),
    ];
    const gift = async (id: string, sheepId: string, cookie: string) => {
      const res = await post(`${path}/knits/${id}/gift`, { sheepId }, cookie);
      return [res.status, res.body.code];
    };
    expect(await gift(kept, stranger.id, me.cookie)).toEqual([
      404,
      'SHEEP_NOT_FOUND',
    ]);
    expect(await gift(kept, me.id, me.cookie)).toEqual([
      404,
      'SHEEP_NOT_FOUND',
    ]);
    expect((await gift(given, friend.id, me.cookie))[0]).toBe(200);
    expect(await gift(given, me.id, friend.cookie)).toEqual([
      409,
      'CANNOT_GIFT',
    ]);
    expect(await gift(kept, me.id, friend.cookie)).toEqual([
      404,
      'KNIT_NOT_FOUND',
    ]);
    for (const id of [kept, 'nope']) {
      const res = await put(
        `${path}/knits/${id}/worn`,
        { worn: true },
        friend.cookie,
      ).expect(404);
      expect(res.body.code).toBe('KNIT_NOT_FOUND');
    }
  });
});

describe('소식', () => {
  it('씻김과 선물을 최근 순으로 주고, 본 것은 남지만 안 본 수에서 빠진다', async () => {
    const { code, me, friend, path } = await pair();
    await neglect(me.id, 30);
    await post(`/rooms/${code}/sheep/${me.id}/wash`, {}, friend.cookie).expect(
      200,
    );
    setNow('2027-01-04T03:00:00Z');
    await sheared(friend.id, 1);
    const knit = await post(
      `${path}/knits`,
      { kind: 'scarf', color: 'green' },
      friend.cookie,
    ).expect(201);
    await post(
      `${path}/knits/${knit.body.id}/gift`,
      { sheepId: me.id },
      friend.cookie,
    ).expect(200);

    const unseen = async () =>
      (await get(`/rooms/${code}`, me.cookie)).body.me.unseenNews;
    expect(await unseen()).toBe(2);
    const from = { id: friend.id, nickname: '친구' };
    const first = await get(`${path}/news`, me.cookie).expect(200);
    expect(first.body.news).toEqual([
      {
        id: knit.body.id,
        from,
        daysAgo: 0,
        seen: false,
        knit: {
          kind: 'scarf',
          color: 'green',
          pattern: null,
          accent: null,
          worn: true,
        },
      },
      { id: expect.any(String), from, daysAgo: 1, seen: false, knit: null },
    ]);

    const wash = first.body.news[1].id as string;
    await post(`${path}/news/seen`, { ids: [wash] }, me.cookie).expect(204);
    expect(await unseen()).toBe(1);
    const second = await get(`${path}/news`, me.cookie);
    expect(second.body.news.map((n: { seen: boolean }) => n.seen)).toEqual([
      false,
      true,
    ]);
  });

  it('남의 소식은 읽음으로 바꿀 수 없다', async () => {
    const { code, me, friend, path } = await pair();
    await neglect(friend.id, 7);
    await post(`/rooms/${code}/sheep/${friend.id}/wash`, {}, me.cookie);
    const { id } = await prisma.wash.findFirstOrThrow();
    await post(`${path}/news/seen`, { ids: [id] }, me.cookie).expect(204);
    expect((await prisma.wash.findFirstOrThrow()).seenAt).toBeNull();
  });

  it('20개까지만 준다', async () => {
    const { me, friend, path } = await pair();
    await prisma.wash.createMany({
      data: Array.from({ length: 25 }, (_, i) => ({
        sheepId: me.id,
        washerId: friend.id,
        washedOn: toDbDate(addDays(todayInSeoul(now), -i)),
      })),
    });
    const { body } = await get(`${path}/news`, me.cookie).expect(200);
    expect(body.news.map((n: { daysAgo: number }) => n.daysAgo)).toEqual(
      Array.from({ length: 20 }, (_, i) => i),
    );
  });
});

describe('배지', () => {
  const badges = async (path: string, cookie: string) => {
    const { body } = await get(`${path}/badges`, cookie).expect(200);
    return Object.fromEntries(
      body.badges.map((b: { key: string; count: number }) => [b.key, b.count]),
    );
  };

  it('목욕은 정말 더러울 때 욕조에서 인증한 것만 센다', async () => {
    const { me, path } = await pair();
    const checkin = (bath: boolean) =>
      post(`${path}/checkin`, { bath }, me.cookie).expect(200);
    await checkin(true);
    expect(await badges(path, me.cookie)).toMatchObject({
      checkin: 1,
      bath: 0,
    });
    setNow('2027-01-05T03:00:00Z');
    await checkin(true);
    await checkin(true);
    expect(await badges(path, me.cookie)).toMatchObject({
      checkin: 2,
      bath: 1,
    });
  });

  it('쓰다듬기와 흔들기는 하루에 한 번만 센다', async () => {
    const { me, friend, path } = await pair();
    const play = (kind: string) => post(`${path}/plays`, { kind }, me.cookie);
    for (const kind of ['pet', 'pet', 'shake', 'pet']) {
      await play(kind).expect(204);
    }
    setNow('2027-01-04T03:00:00Z');
    await play('pet').expect(204);
    await play('eat').expect(400);
    expect(await badges(path, me.cookie)).toMatchObject({ pet: 2, shake: 1 });
    expect(await badges(path, friend.cookie)).toMatchObject({
      pet: 0,
      shake: 0,
    });
  });

  it('씻겨주기, 뜨기, 선물은 한 사람 쪽에 쌓인다', async () => {
    const { code, me, friend, path } = await pair();
    await neglect(friend.id, 7);
    await post(`/rooms/${code}/sheep/${friend.id}/wash`, {}, me.cookie);
    await sheared(me.id, 1);
    const { body } = await post(
      `${path}/knits`,
      { kind: 'scarf', color: 'navy' },
      me.cookie,
    );
    await post(
      `${path}/knits/${body.id}/gift`,
      { sheepId: friend.id },
      me.cookie,
    ).expect(200);
    expect(await badges(path, me.cookie)).toMatchObject({
      wash_friend: 1,
      shear: 1,
      knit: 1,
      gift: 1,
    });
    expect(await badges(path, friend.cookie)).toMatchObject({
      wash_friend: 0,
      knit: 0,
      gift: 0,
    });
  });

  it('새 메달은 봤다고 할 때까지 알려준다. 안 받은 단계는 봤다고 할 수 없다', async () => {
    const { code, me, path } = await pair();
    await checkedIn(me.id, 10);
    const view = async () =>
      (await get(`/rooms/${code}`, me.cookie).expect(200)).body.me;
    const before = await view();
    expect(before.firstMedals).toBe(true);
    expect(before.newMedals).toContainEqual({
      key: 'checkin',
      tier: 1,
      step: 10,
    });

    await post(
      `${path}/badges/seen`,
      { tiers: { checkin: 3 } },
      me.cookie,
    ).expect(204);
    const after = await view();
    expect(after).toMatchObject({ firstMedals: false, newMedals: [] });
    expect(after.medals).toBe(before.medals);
    const { medalsSeen } = await prisma.sheep.findUniqueOrThrow({
      where: { id: me.id },
    });
    expect(medalsSeen).toMatchObject({ checkin: 1, shear: 0 });
  });
});

describe('되찾기 링크 다시 만들기', () => {
  it('내 토큰을 돌려주고, 로그와 DB에는 남기지 않는다', async () => {
    const { me, path } = await pair();
    const res = await post(`${path}/recovery`, {}, me.cookie).expect(200);
    expect(res.body).toEqual({ token: me.token });
    expect(res.headers['cache-control']).toBe('no-store');
    expect(logs.join('\n')).not.toContain(me.token);
    const row = await prisma.sheep.findUniqueOrThrow({ where: { id: me.id } });
    expect(row.tokenHash).toBe(hashToken(me.token));
  });
});
