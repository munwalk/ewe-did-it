import { toDbDate } from '../../src/prisma/db-date.js';
import {
  createRoom,
  del,
  get,
  join,
  neglect,
  post,
  prisma,
  setNow,
  useApi,
} from './api-app.js';

useApi();

const checkedInOn = (sheepId: string, ...dates: string[]) =>
  prisma.checkin.createMany({
    data: dates.map((date) => ({ sheepId, doneOn: toDbDate(date) })),
  });
const joinedAt = (id: string, time: string) =>
  prisma.sheep.update({ where: { id }, data: { createdAt: new Date(time) } });

describe('도장 달력', () => {
  async function setUp() {
    const code = await createRoom();
    const me = await join(code, '나');
    // 한국은 이미 12월이다
    await joinedAt(me.id, '2026-11-30T15:00:00Z');
    const stamps = (month: string, cookie = me.cookie) =>
      get(`/rooms/${code}/me/stamps?month=${month}`, cookie);
    return { code, me, stamps };
  }

  it('그 달에 인증한 날만 준다', async () => {
    const { code, me, stamps } = await setUp();
    const friend = await join(code, '친구');
    await checkedInOn(me.id, '2026-12-31', '2027-01-02', '2027-01-01');
    await checkedInOn(friend.id, '2027-01-03');
    expect((await stamps('2027-01').expect(200)).body).toEqual({
      month: '2027-01',
      firstMonth: '2026-12',
      days: [1, 2],
    });
    expect((await stamps('2026-12').expect(200)).body.days).toEqual([31]);
  });

  it('형식이 틀리거나, 들어오기 전이거나, 다음 달이면 400이다', async () => {
    const { code, me, stamps } = await setUp();
    for (const month of ['2026-11', '2027-02', '2027-1', '2027-13', '']) {
      const { body } = await stamps(month).expect(400);
      expect(body.code).toBe('INVALID_INPUT');
    }
    await get(`/rooms/${code}/me/stamps`, me.cookie).expect(400);
    await get(
      `/rooms/${code}/me/stamps?month=2027-01&month=2026-12`,
      me.cookie,
    ).expect(400);
    await stamps('2027-01', '').expect(401);
  });

  it('인증하거나 취소하면 이번 달 수도 같이 바뀐다', async () => {
    const { code, me, stamps } = await setUp();
    await checkedInOn(me.id, '2026-12-31', '2027-01-01');
    await neglect(me.id, 0);
    const count = async () =>
      (await get(`/rooms/${code}`, me.cookie)).body.me.monthStamps;
    expect(await count()).toBe(1);
    await post(`/rooms/${code}/me/checkin`, {}, me.cookie).expect(200);
    expect(await count()).toBe(2);
    expect((await stamps('2027-01')).body.days).toEqual([1, 3]);
    await del(`/rooms/${code}/me/checkin`, me.cookie).expect(200);
    expect(await count()).toBe(1);
    // 한국 자정이 지나면 새 달이다
    setNow('2027-01-31T15:00:00Z');
    expect(await count()).toBe(0);
  });
});

describe('앨범', () => {
  /** 2027년에 나와 친구가 날마다 인증했다. 지금은 12월 20일 */
  async function setUp(days = 11) {
    setNow('2027-01-03T03:00:00Z');
    const code = await createRoom();
    const me = await join(code, '나');
    const friend = await join(code, '친구');
    const dates = Array.from(
      { length: days },
      (_, i) => `2027-09-${String(i + 1).padStart(2, '0')}`,
    );
    await checkedInOn(me.id, ...dates);
    // 하루는 나만 했다
    await checkedInOn(friend.id, ...dates.slice(1));
    setNow('2027-12-19T15:00:00Z');
    const album = (year: string | number, cookie = me.cookie) =>
      get(`/rooms/${code}/me/album?year=${year}`, cookie);
    const seen = async () =>
      (await get(`/rooms/${code}`, me.cookie)).body.me.album;
    return { code, me, friend, album, seen };
  }

  it('한 번에 다 준다', async () => {
    const { code, me, friend, album, seen } = await setUp();
    await prisma.wash.createMany({
      data: ['2027-03-01', '2027-03-02', '2026-12-31'].map((date) => ({
        sheepId: me.id,
        washerId: friend.id,
        washedOn: toDbDate(date),
      })),
    });
    await prisma.knit.createMany({
      data: [
        { createdAt: new Date('2027-05-01T00:00:00Z') },
        {
          ownerId: friend.id,
          createdAt: new Date('2027-06-01T00:00:00Z'),
          giftedAt: new Date('2027-06-01T00:00:00Z'),
        },
        // 한국 시각으로 앞뒤 해에 뜬 옷
        { createdAt: new Date('2026-12-31T14:59:59Z') },
        { createdAt: new Date('2027-12-31T15:00:00Z') },
      ].map((more) => ({
        makerId: me.id,
        ownerId: me.id,
        kind: 'hat' as const,
        color: 'navy' as const,
        ...more,
      })),
    });
    expect(await seen()).toBe(2027);
    const item = { kind: 'hat', color: 'navy', pattern: null, accent: null };
    expect((await album(2027).expect(200)).body).toEqual({
      year: 2027,
      checkins: 11,
      bestMonth: 9,
      washer: { sheepId: friend.id, nickname: '친구', count: 2 },
      knits: { total: 2, gifted: 1, items: [item, item] },
      togetherDays: 10,
    });

    // 씻겨준 친구가 방에서 나가면 그 장이 빠진다
    await del(`/rooms/${code}/me`, friend.cookie).expect(204);
    const { body } = await album(2027).expect(200);
    expect(body.washer).toBeNull();
    expect(body.togetherDays).toBe(10);
  });

  it('때가 아니거나 다른 해면 404다. 1월에는 지난해 앨범이다', async () => {
    const { album, seen } = await setUp();
    const none = async (year: string | number) => {
      const { body } = await album(year).expect(404);
      expect(body.code).toBe('NO_ALBUM');
    };
    await none(2026);
    await none(2028);
    await none('올해');
    await album(2027, '').expect(401);
    setNow('2027-12-19T14:59:59Z');
    expect(await seen()).toBeNull();
    await none(2027);
    setNow('2028-01-31T14:59:59Z');
    expect(await seen()).toBe(2027);
    await album(2027).expect(200);
    setNow('2028-01-31T15:00:00Z');
    expect(await seen()).toBeNull();
    await none(2027);
  });

  it('인증이 10번이면 앨범이 없다', async () => {
    const { album, seen } = await setUp(10);
    expect(await seen()).toBeNull();
    await album(2027).expect(404);
  });
});
