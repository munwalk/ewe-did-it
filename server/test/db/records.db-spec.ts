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
