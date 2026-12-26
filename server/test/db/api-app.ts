import type { LoggerService } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { Dice } from '../../src/common/dice.js';
import { Clock } from '../../src/common/clock.js';
import { toDbDate } from '../../src/prisma/db-date.js';
import { addDays, todayInSeoul } from '../../src/sheep/seoul-date.js';
import { createTestPrisma, resetDatabase } from './test-database.js';

export const prisma = createTestPrisma();

export let app: NestExpressApplication;
export let now: Date;
export let logs: string[];
/** 무지개를 정하는 수. 0이면 무지개다. 평소에는 안 나오게 둔다 */
export let roll: number;

/** 테스트 파일마다 한 번 부른다. 테스트마다 빈 DB와 새 앱으로 시작한다 */
export function useApi() {
  beforeEach(async () => {
    await resetDatabase(prisma);
    now = new Date('2027-01-03T03:00:00Z');
    logs = [];
    roll = 1;
    const write = (...args: unknown[]) => {
      logs.push(args.map(String).join(' '));
    };
    const logger: LoggerService = { log: write, warn: write, error: write };
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Clock)
      .useValue({ now: () => now, today: () => todayInSeoul(now) })
      .overrideProvider(Dice)
      .useValue({ roll: () => roll })
      .compile();
    // 요청 제한 횟수는 앱마다 따로 센다
    app = configureApp(
      module.createNestApplication<NestExpressApplication>({ logger }),
    );
    await app.init();
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await app.close();
  });
  afterAll(() => prisma.$disconnect());
}

export function setNow(time: string | number) {
  now = new Date(time);
}

export function setRoll(next: number) {
  roll = next;
}

export const http = () => request(app.getHttpServer());
export const get = (path: string, cookie = '') =>
  http().get(`/api${path}`).set('Cookie', cookie);
export const post = (path: string, body: object = {}, cookie = '') =>
  http().post(`/api${path}`).set('Cookie', cookie).send(body);

export const patch = (path: string, body: object, cookie = '') =>
  http().patch(`/api${path}`).set('Cookie', cookie).send(body);

/** 새로 심은 쿠키. 예전 경로의 쿠키를 지우는 것이 앞에 있다 */
export const setCookie = (res: request.Response) =>
  (res.headers['set-cookie'] as unknown as string[] | undefined)?.at(-1);

export async function createRoom(name = '우리 방') {
  const res = await post('/rooms', { name }).expect(201);
  return res.body.code as string;
}

export async function join(code: string, nickname: string) {
  const res = await post(`/rooms/${code}/sheep`, {
    nickname,
    goal: '운동',
  }).expect(201);
  return {
    id: res.body.sheepId as string,
    token: res.body.token as string,
    cookie: setCookie(res)!.split(';')[0],
  };
}

export const put = (path: string, body: object, cookie = '') =>
  http().put(`/api${path}`).set('Cookie', cookie).send(body);

export const del = (path: string, cookie = '') =>
  http().delete(`/api${path}`).set('Cookie', cookie);

/** 밀린 날이 missedDays일이 되게 한다 */
export async function neglect(id: string, missedDays: number) {
  await prisma.sheep.update({
    where: { id },
    data: { dueOn: toDbDate(addDays(todayInSeoul(now), -missedDays)) },
  });
}
