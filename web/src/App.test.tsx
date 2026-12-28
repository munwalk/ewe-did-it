// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from './App';
import type { Closet, MyRoom, RoomView, Sheep } from './api';

const CODE = 'AbCdEf123456';
const TOKEN = 'k'.repeat(43);
const publicFile = (path: string) => readFileSync(`public${path}`, 'utf8');

const sheep = (n: number): Sheep => ({
  id: `sheep-${n}`,
  nickname: `양${n}`,
  goal: `목표${n}`,
  days: 127,
  restingToday: false,
  state: 'fluffy',
  canWash: false,
  checkedInToday: false,
  wearing: [],
});

const COLOR_MEDALS = {
  navy: 0,
  mustard: 0,
  green: 0,
  pink: 3,
  sky: 6,
  purple: 10,
};

let view: RoomView;
/** 이 기기에 내 양이 있는 방 */
let myRooms: MyRoom[];
/** 움직임 줄이기 */
let calm: boolean;
let calls: { path: string; body: unknown }[];
/** 'POST /recover'처럼 끝이 맞는 요청의 응답을 바꾼다 */
let replies: Record<string, () => Promise<Response> | Response>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

function room(count: number, me: number | null = null, checkedIn = false) {
  view = {
    room: { code: CODE, name: '새해 방' },
    today: '2027-01-03',
    untilTomorrow: 12 * 60 * 60 * 1000,
    resting: null,
    sheep: Array.from({ length: count }, (_, i) => sheep(i)),
    me:
      me === null
        ? null
        : {
            sheepId: `sheep-${me}`,
            checkedInToday: checkedIn,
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
            monthStamps: 0,
            album: null,
            colorMedals: COLOR_MEDALS,
            newMedals: [],
            firstMedals: false,
            awayFriends: [],
          },
  };
}

const posts = (end: string) => calls.filter((call) => call.path.endsWith(end));

function open(path: string) {
  window.history.replaceState(null, '', path);
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

const button = (name: string | RegExp) => screen.findByRole('button', { name });

beforeEach(() => {
  room(2);
  myRooms = [];
  localStorage.clear();
  // 처음 온 사람에게 하는 말이 다른 말을 덮지 않게 한다
  localStorage.setItem('ewe:held', '1');
  calls = [];
  replies = {};
  // jsdom에는 dialog를 여는 기능이 없다
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  calm = false;
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: calm && query.includes('reduced-motion'),
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal('fetch', async (path: string, init: RequestInit = {}) => {
    if (path.startsWith('/sheep/')) return new Response(publicFile(path));
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    calls.push({ path: `${init.method} ${path}`, body });
    if (path === '/api/me/rooms') return json({ rooms: myRooms });
    const key = Object.keys(replies).find((end) =>
      `${init.method} ${path}`.endsWith(end),
    );
    return key ? replies[key]() : json(view);
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('방을 만들면 그 방으로 간다. 두 번 눌러도 요청은 한 번이다', async () => {
  replies['/rooms'] = () => json({ code: CODE, name: '새해 방' }, 201);
  open('/');
  await userEvent.click(await button('양떼 방 만들기'));
  await userEvent.type(screen.getByLabelText(/방 이름/), '새해 방');
  await userEvent.dblClick(await button('다음'));

  expect(await button('양 데려오기')).toBeTruthy();
  expect(window.location.pathname).toBe(`/r/${CODE}`);
  expect(posts('/api/rooms')).toEqual([
    { path: 'POST /api/rooms', body: { name: '새해 방' } },
  ]);
});

it('내 양이 없으면 양 만들기가 먼저 나오고, 구경만 할 수도 있다', async () => {
  open(`/r/${CODE}`);
  await userEvent.click(await button('구경만 할래요'));
  expect(await button('나도 양 넣기')).toBeTruthy();
  expect(await button(/양0/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: '오늘 했어요' })).toBeNull();
  await userEvent.click(await button('나도 양 넣기'));
  expect(await button('양 데려오기')).toBeTruthy();
});

it('5명이 넘는 옛날 방에서도 내 양은 꼭 보인다', async () => {
  room(7, 6);
  open(`/r/${CODE}`);
  expect(await button(/^내 양 양6/)).toBeTruthy();
  expect(screen.getAllByRole('listitem')).toHaveLength(5);
});

it('5명이 찬 방의 링크를 열면 바로 알려주고 새 방으로 이어준다', async () => {
  room(5);
  open(`/r/${CODE}`);
  expect(await screen.findByText('방이 꽉 찼어요')).toBeTruthy();
  expect(screen.queryByLabelText(/이름/)).toBeNull();
  await userEvent.click(screen.getByRole('link', { name: '새 방 만들기' }));
  expect(await screen.findByLabelText(/방 이름/)).toBeTruthy();
});

it('이름을 적는 사이에 방이 차면 꽉 찼다고 알려준다', async () => {
  replies['/sheep'] = () => {
    room(5);
    return json({ code: 'ROOM_FULL', message: '다섯 마리가 다 찼어요' }, 409);
  };
  open(`/r/${CODE}`);
  await userEvent.type(await screen.findByLabelText(/이름/), '선장');
  await userEvent.type(screen.getByLabelText(/목표/), '운동');
  await userEvent.click(await button('양 데려오기'));
  expect(await screen.findByText('방이 꽉 찼어요')).toBeTruthy();
});

it('방이 꽉 차도 내 양이 있으면 인증할 수 있다', async () => {
  room(5, 3);
  open(`/r/${CODE}`);
  expect(await button('오늘 했어요')).toBeTruthy();
  expect(await button(/^내 양 양3/)).toBeTruthy();
});

it('양은 서버가 준 순서대로 자리에 놓인다', async () => {
  room(5, 0);
  open(`/r/${CODE}`);
  await button(/양0/);
  const names = screen
    .getAllByRole('listitem')
    .map((item) => item.querySelector('.name-tag')?.textContent);
  expect(names).toEqual(['양0', '양1', '양2', '양3', '양4']);
});

it('인증을 연달아 눌러도 요청은 한 번이고, 끝나면 버튼이 바뀐다', async () => {
  room(2, 0);
  replies['/me/checkin'] = () => {
    room(2, 0, true);
    return json({ state: 'fluffy' });
  };
  open(`/r/${CODE}`);
  const done = await button('오늘 했어요');
  // 버튼이 비활성화되기 전에 들어온 두 번째 클릭
  done.click();
  done.click();
  expect((await button('오늘은 끝!')).getAttribute('aria-disabled')).toBe(
    'true',
  );
  expect(posts('/me/checkin')).toHaveLength(1);
});

it('인증을 못 보내면 한 것으로 바꾸지 않고 다시 누를 수 있다', async () => {
  room(2, 0);
  replies['/me/checkin'] = () => Promise.reject(new TypeError('offline'));
  open(`/r/${CODE}`);
  await userEvent.click(await button('오늘 했어요'));
  expect(await screen.findByText('잠깐만, 아직 안 돼!')).toBeTruthy();
  await userEvent.click(await button('오늘 했어요'));
  expect(posts('/me/checkin')).toHaveLength(2);
});

it('들판 위에 몇 명이 했는지 보인다', async () => {
  room(4, 0);
  view.sheep[1].checkedInToday = true;
  view.sheep[2].checkedInToday = true;
  open(`/r/${CODE}`);
  expect(await screen.findByText('네 명 중 두 명 했어요')).toBeTruthy();
});

it('양을 누르면 폴짝 뛰고 한마디 한다', async () => {
  room(2, 0);
  open(`/r/${CODE}`);
  await userEvent.click(await button(/^내 양/));
  expect(await screen.findByText('왔어?')).toBeTruthy();
  await userEvent.click(await button(/^양1/));
  expect(await screen.findByText('안녕!')).toBeTruthy();
});

async function joinRoom() {
  replies['POST /api/rooms/' + CODE + '/sheep'] = () => {
    room(3, 2);
    return json({ sheepId: 'sheep-2', token: TOKEN }, 201);
  };
  open(`/r/${CODE}`);
  await userEvent.type(await screen.findByLabelText(/이름/), '선장');
  await userEvent.type(screen.getByLabelText(/목표/), '운동');
  await userEvent.dblClick(await button('양 데려오기'));
  await screen.findByRole('heading', { name: '내 양이 생겼어요' });
}

it('입장하면 링크 화면이 나오고 되찾기 링크를 복사할 수 있다', async () => {
  const user = userEvent.setup();
  await joinRoom();
  expect(posts('/sheep')).toHaveLength(1);
  await user.click(await button('되찾기 링크 복사'));
  expect(await screen.findByText(/나만 보는 링크예요/)).toBeTruthy();
  expect(await navigator.clipboard.readText()).toBe(
    `${window.location.origin}/r/${CODE}#key=${TOKEN}`,
  );
  await user.click(await button('들판으로 가기'));
  expect(await button('오늘 했어요')).toBeTruthy();
});

it('링크 화면에서 단톡방에 보내는 링크에는 토큰이 없다', async () => {
  const user = userEvent.setup();
  await joinRoom();
  await user.click(await button('단톡방에 링크 보내기'));
  expect(await button('링크를 복사했어요')).toBeTruthy();
  expect(await navigator.clipboard.readText()).toBe(
    `${window.location.origin}/r/${CODE}`,
  );
});

it('"이미 양이 있어요"를 누르면 돌아오는 방법을 알려준다', async () => {
  open(`/r/${CODE}`);
  await userEvent.click(await button('이미 양이 있어요'));
  expect(
    screen.getByText('처음 들어온 브라우저로 열거나 되찾기 링크로 들어오세요'),
  ).toBeTruthy();
});

it('친구 부르기는 토큰이 없는 방 주소만 복사한다', async () => {
  const user = userEvent.setup();
  room(2, 0);
  open(`/r/${CODE}`);
  await user.click(await button('메뉴'));
  await user.click(await button(/^친구 부르기/));
  expect(screen.getByText(/세 자리 남았어요/)).toBeTruthy();
  await user.click(await button('단톡방에 링크 보내기'));
  expect(await navigator.clipboard.readText()).toBe(
    `${window.location.origin}/r/${CODE}`,
  );
});

it('되찾기 링크로 들어오면 주소에서 #key를 지우고 한 번만 되찾는다', async () => {
  replies['/recover'] = () => {
    expect(window.location.hash).toBe('');
    room(2, 1);
    return json({ sheepId: 'sheep-1' });
  };
  open(`/r/${CODE}#key=${TOKEN}`);
  expect(await button('오늘 했어요')).toBeTruthy();
  expect(window.location.href).toBe(`${window.location.origin}/r/${CODE}`);
  expect(posts('/recover').map((call) => call.body)).toEqual([
    { token: TOKEN, replace: false },
  ]);
});

const conflict = () =>
  json({ code: 'HAS_OTHER_SHEEP', message: '바꿀까요?' }, 409);

it('다른 양이 있으면 물어보고, 바꾼다고 할 때만 replace를 보낸다', async () => {
  room(2, 0);
  replies['/recover'] = conflict;
  open(`/r/${CODE}#key=${TOKEN}`);
  const yes = await button('바꿀게요');
  expect(posts('/recover')).toHaveLength(1);
  replies['/recover'] = () => {
    room(2, 1);
    return json({ sheepId: 'sheep-1' });
  };
  yes.click();
  yes.click();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(posts('/recover').map((call) => call.body)).toEqual([
    { token: TOKEN, replace: false },
    { token: TOKEN, replace: true },
  ]);
});

it('그대로 두면 바꾸지 않는다', async () => {
  room(2, 0);
  replies['/recover'] = conflict;
  open(`/r/${CODE}#key=${TOKEN}`);
  await userEvent.click(await button('그대로 둘게요'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(posts('/recover')).toHaveLength(1);
});

it('들판을 다시 불러오는 중에 되찾기 링크를 또 열어도 물어본다', async () => {
  room(3, 2);
  replies['/recover'] = () =>
    json({ code: 'HAS_OTHER_SHEEP', message: '다른 양이 있어요' }, 409);
  // 들판 응답이 오지 않은 상태로 둔다
  replies[`GET /api/rooms/${CODE}`] = () => new Promise<Response>(() => {});
  open(`/r/${CODE}#key=${TOKEN}`);
  await userEvent.click(await button('그대로 둘게요'));

  window.location.hash = `#key=${TOKEN}`;
  expect(await button('바꿀게요')).toBeTruthy();
});

it('되찾다가 연결이 끊기면 같은 링크로 다시 해볼 수 있다', async () => {
  replies['/recover'] = () => Promise.reject(new TypeError('offline'));
  open(`/r/${CODE}#key=${TOKEN}`);
  const retry = await button('다시 해보기');
  replies['/recover'] = () => {
    room(2, 1);
    return json({ sheepId: 'sheep-1' });
  };
  await userEvent.click(retry);
  expect(await button('오늘 했어요')).toBeTruthy();
});

it('없는 방이면 새 방을 만들게 해준다', async () => {
  replies[`/rooms/${CODE}`] = () =>
    json({ code: 'ROOM_NOT_FOUND', message: '없는 방이에요' }, 404);
  open(`/r/${CODE}`);
  expect(await screen.findByText('방을 못 찾았어요')).toBeTruthy();
  expect(screen.getByRole('link', { name: '새 방 만들기' })).toBeTruthy();
});

it('다섯 명이 다 차면 메뉴에 친구 부르기가 없다', async () => {
  room(5, 0);
  open(`/r/${CODE}`);
  await userEvent.click(await button('메뉴'));
  expect(await button(/^소식/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^친구 부르기/ })).toBeNull();
});

it('다른 앱에 갔다 돌아오면 들판을 다시 불러온다', async () => {
  open(`/r/${CODE}`);
  await userEvent.click(await button('구경만 할래요'));
  await button(/양0/);
  view.sheep[0].nickname = '새이름';
  document.dispatchEvent(new Event('visibilitychange'));
  expect(await button(/새이름/)).toBeTruthy();
});

/** 키보드로 다섯 번 문지르면 끝난다 */
async function scrubClean() {
  const sheep = await button('양 문질러 씻기기');
  for (let i = 0; i < 5; i++) fireEvent.click(sheep);
}
const press = async (name: RegExp) => fireEvent.click(await button(name));

it('친구 양은 다 문질렀을 때만 씻겨주기를 부른다', async () => {
  room(2, 0);
  Object.assign(view.sheep[1], { state: 'dirty', canWash: true });
  replies['/wash'] = () => {
    Object.assign(view.sheep[1], { state: 'dusty', canWash: false });
    return json({ state: 'dusty' });
  };
  open(`/r/${CODE}`);
  await press(/^양1/);
  await userEvent.click(await button('그만'));
  expect(posts('/wash')).toHaveLength(0);

  await press(/^양1/);
  await scrubClean();
  expect(await screen.findByText('한결 깨끗해졌어요')).toBeTruthy();
  expect(posts('/wash')).toHaveLength(1);
  await userEvent.click(await button('들판으로 돌아가기'));
  expect(await screen.findByText('좀 살겠다')).toBeTruthy();
});

it('씻겨주기에 실패하면 들판으로 돌아와서 이유를 알려준다', async () => {
  room(2, 0);
  Object.assign(view.sheep[1], { state: 'dirty', canWash: true });
  replies['/wash'] = () => Promise.reject(new TypeError('offline'));
  open(`/r/${CODE}`);
  await press(/^양1/);
  await scrubClean();
  expect(await screen.findByText(/지금은 안 돼요/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: '그만' })).toBeNull();
});

it('더러운 내 양은 했는지 묻고, 했다고 할 때만 인증한다', async () => {
  room(2, 0);
  view.sheep[0].state = 'dirty';
  replies['/me/checkin'] = () => {
    room(2, 0, true);
    return json({ state: 'fluffy' });
  };
  open(`/r/${CODE}`);
  await press(/^내 양/);
  await userEvent.click(await button('아직...'));
  expect(await screen.findByText('하고 오면 씻겨줘!')).toBeTruthy();
  expect(posts('/me/checkin')).toHaveLength(0);

  await press(/^내 양/);
  await userEvent.click(await button('했어!'));
  await scrubClean();
  expect(await screen.findByText('양0 양이 뽀송해졌어요')).toBeTruthy();
  expect(posts('/me/checkin').map(({ body }) => body)).toEqual([
    { bath: true },
  ]);
  expect(posts('/wash')).toHaveLength(0);
  await userEvent.click(await button('들판으로 돌아가기'));
  expect(await screen.findByText('뽀송!')).toBeTruthy();
});

it('인증에 실패하면 욕탕이 열리지 않는다', async () => {
  room(2, 0);
  view.sheep[0].state = 'dirty';
  replies['/me/checkin'] = () => Promise.reject(new TypeError('offline'));
  open(`/r/${CODE}`);
  await press(/^내 양/);
  await userEvent.click(await button('했어!'));
  expect(await screen.findByText(/지금은 안 돼요/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: '그만' })).toBeNull();
});

it('소식을 열면 읽은 것이 되고 빨간 점이 사라진다. 선물은 입어볼 수 있다', async () => {
  room(2, 0);
  view.me!.unseenNews = 2;
  const from = { id: 'sheep-1', nickname: '지은' };
  replies['GET /api/rooms/' + CODE + '/me/news'] = () =>
    json({
      news: [
        {
          id: 'knit',
          from,
          daysAgo: 0,
          seen: false,
          knit: { kind: 'scarf', color: 'green', worn: false },
        },
        { id: 'wash', from, daysAgo: 1, seen: true, knit: null },
      ],
    });
  replies['/news/seen'] = () => {
    view.me!.unseenNews = 0;
    return new Response(null, { status: 204 });
  };
  replies['/worn'] = () => json({});
  open(`/r/${CODE}`);
  await userEvent.click(await button('메뉴, 새 소식이 있어요'));
  await userEvent.click(await button(/^소식, 새 소식이 두 개/));
  expect(
    await screen.findByText('지은이가 초록 목도리를 떠줬어요'),
  ).toBeTruthy();
  expect(screen.getByText('지은이가 내 양을 씻겨줬어요')).toBeTruthy();
  expect(posts('/news/seen')[0].body).toEqual({ ids: ['knit'] });
  await userEvent.click(await button('입어보기'));
  expect(await screen.findByText('따뜻해!')).toBeTruthy();
  expect(posts('/knit/worn').map(({ body }) => body)).toEqual([{ worn: true }]);
  expect(await button('메뉴')).toBeTruthy();
});

it('설정에서 이름과 목표를 바꾸고 되찾기 링크를 복사한다', async () => {
  const user = userEvent.setup();
  room(2, 0);
  replies['/me/recovery'] = () => json({ token: TOKEN });
  replies['PATCH /api/rooms/' + CODE + '/me'] = () => {
    view.sheep[0].nickname = '선장';
    return json({
      nickname: '선장',
      goal: '목표0',
      days: 127,
      restingToday: false,
    });
  };
  open(`/r/${CODE}`);
  await user.click(await button('메뉴'));
  await user.click(await button(/^설정/));
  await waitFor(() =>
    expect(
      screen
        .getByRole('button', { name: '되찾기 링크 복사' })
        .hasAttribute('disabled'),
    ).toBe(false),
  );
  await user.click(await button('되찾기 링크 복사'));
  expect(await navigator.clipboard.readText()).toBe(
    `${window.location.origin}/r/${CODE}#key=${TOKEN}`,
  );
  await user.clear(screen.getByLabelText(/이름/));
  await user.type(screen.getByLabelText(/이름/), '선장');
  await user.click(await button('저장'));
  expect(await button(/^내 양 선장/)).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
});

const closet = (change: Partial<Closet> = {}): Closet => ({
  wool: 1,
  shears: 1,
  fur: 0,
  medals: 0,
  colorMedals: COLOR_MEDALS,
  items: [],
  ...change,
});
const scarf = { id: 'k1', kind: 'scarf', color: 'mustard' } as const;

async function openHut() {
  open(`/r/${CODE}`);
  await userEvent.click(await button('메뉴'));
  await userEvent.click(await button(/^뜨개방/));
}

it('양털이 없으면 뜰 수 없고, 빈 옷장에서는 뜨러 간다', async () => {
  room(2, 0);
  replies['/me/closet'] = () => json(closet({ wool: 0, shears: 0, fur: 3 }));
  await openHut();
  expect(await screen.findByText('털 깎기까지 4번 더')).toBeTruthy();
  expect(screen.getByText('털이 자라면 뜰 수 있어')).toBeTruthy();
  expect((await button('아직 양털이 없어요')).hasAttribute('disabled')).toBe(
    true,
  );
  await userEvent.click(await button('내 옷장'));
  expect(screen.getByText('옷이 하나도 없네...')).toBeTruthy();
  await userEvent.click(await button('뜨러 가기'));
  expect(await button('아직 양털이 없어요')).toBeTruthy();
});

it('떠서 친구에게 선물한다', async () => {
  calm = true;
  room(2, 0);
  replies['/me/closet'] = () => json(closet());
  replies['/me/knits'] = () =>
    json(
      {
        id: 'k1',
        closet: closet({
          wool: 0,
          items: [{ ...scarf, worn: false, giftFrom: null }],
        }),
      },
      201,
    );
  replies['/k1/gift'] = () => json(closet({ wool: 0 }));
  await openHut();
  await userEvent.dblClick(await button('목도리 뜨기'));
  expect(await screen.findByText('겨자 목도리 완성!')).toBeTruthy();
  expect(posts('/me/knits').map(({ body }) => body)).toEqual([
    { kind: 'scarf', color: 'mustard', pattern: null, accent: null },
  ]);
  await userEvent.click(await button('선물하기'));
  expect(screen.getByText('누구한테 줄까?')).toBeTruthy();
  await userEvent.click(await button('양1'));
  expect(await screen.findByText('양1에게 겨자 목도리 선물!')).toBeTruthy();
  expect(posts('/k1/gift')[0].body).toEqual({ sheepId: 'sheep-1' });
});

it('뜨다가 실패하면 처음으로 돌아가고 다시 뜰 수 있다', async () => {
  calm = true;
  room(2, 0);
  replies['/me/closet'] = () => json(closet());
  replies['/me/knits'] = () => Promise.reject(new TypeError('offline'));
  await openHut();
  await userEvent.click(await button('목도리 뜨기'));
  expect(await screen.findByText(/지금은 안 돼요/)).toBeTruthy();
  expect((await button('목도리 뜨기')).hasAttribute('disabled')).toBe(false);
});

it('다 자란 털을 깎고, 옷을 입었다 벗는다', async () => {
  calm = true;
  room(2, 0);
  const item = { ...scarf, giftFrom: '지은' };
  replies['/me/closet'] = () =>
    json(closet({ wool: 0, fur: 8, items: [{ ...item, worn: false }] }));
  replies['/me/shear'] = () =>
    json(closet({ fur: 1, items: [{ ...item, worn: false }] }));
  replies['/k1/worn'] = () => {
    const { worn } = posts('/k1/worn').at(-1)!.body as { worn: boolean };
    return json(closet({ fur: 1, items: [{ ...item, worn }] }));
  };
  await openHut();
  await userEvent.click(await button('털 깎기'));
  expect(await screen.findByText('시원해! 양털 한 뭉치')).toBeTruthy();
  expect(screen.queryByRole('button', { name: '털 깎기' })).toBeNull();
  await userEvent.click(await button('내 옷장'));
  expect(screen.getByText('지은이가 떠줌')).toBeTruthy();
  await userEvent.click(await button('겨자 목도리, 입기'));
  expect(await screen.findByText('어때, 잘 어울려?')).toBeTruthy();
  await userEvent.click(await button('겨자 목도리, 입는 중'));
  expect(await button('겨자 목도리, 입기')).toBeTruthy();
  await userEvent.click(await button('나가기'));
  expect(await button('메뉴')).toBeTruthy();
});

it('색과 무늬를 골라 뜨고, 다 뜨면 서버가 준 옷을 쓴다. 뜨는 동안에는 티가 안 난다', async () => {
  room(2, 0);
  replies['/me/closet'] = () => json(closet({ medals: 6 }));
  const rainbow = { id: 'k1', kind: 'scarf', color: 'rainbow' } as const;
  replies['/me/knits'] = () =>
    json(
      {
        id: 'k1',
        closet: closet({
          wool: 0,
          medals: 7,
          items: [{ ...rainbow, worn: false, giftFrom: null }],
        }),
      },
      201,
    );
  replies['/k1/gift'] = () => json(closet({ wool: 0 }));
  await openHut();

  // 잠긴 색은 눌러도 안 골라지고 양이 알려준다
  const purple = await button('보라, 메달 10개 모으면 열려요');
  expect(purple.getAttribute('aria-disabled')).toBe('true');
  await userEvent.click(purple);
  expect(screen.getByText('메달 10개 모으면 열려!')).toBeTruthy();
  expect(purple.getAttribute('aria-pressed')).toBe('false');

  await userEvent.click(await button('분홍'));
  expect(screen.queryByRole('group', { name: '두 번째 색' })).toBeNull();
  await userEvent.click(await button('줄무늬'));
  const accents = within(screen.getByRole('group', { name: '두 번째 색' }));
  expect(
    accents.getAllByRole('button').map((one) => one.getAttribute('aria-label')),
  ).toEqual(['하양', '남색', '겨자', '초록', '하늘']);
  await userEvent.click(accents.getByRole('button', { name: '하늘' }));

  await userEvent.click(await button('목도리 뜨기'));
  await waitFor(() => expect(posts('/me/knits')).toHaveLength(1));
  expect(posts('/me/knits')[0].body).toEqual({
    kind: 'scarf',
    color: 'pink',
    pattern: 'stripe',
    accent: 'sky',
  });
  // 답은 벌써 왔지만 다 뜰 때까지 숨긴다
  for (let i = 0; i < 6; i++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(document.body.innerHTML).not.toMatch(/rainbow|무지개/);
  }
  expect(
    await screen.findByText('어? 무지개색이다!', {}, { timeout: 9000 }),
  ).toBeTruthy();
  expect(document.querySelector('.made')!.outerHTML).toContain('scarf_rainbow');
  await userEvent.click(await button('선물하기'));
  await userEvent.click(await button('양1'));
  expect(await screen.findByText('양1에게 무지개 목도리 선물!')).toBeTruthy();
}, 20_000);

it('깔맞춤을 새로 맞추면 옷장과 들판에서 한 번씩 자랑한다', async () => {
  calm = true;
  room(2, 0);
  const look = { color: 'navy', pattern: 'snow', accent: 'white' } as const;
  const items = (['scarf', 'hat', 'socks'] as const).map((kind) => ({
    id: kind,
    kind,
    ...look,
    worn: kind !== 'scarf',
    giftFrom: null,
  }));
  view.sheep[0].wearing = items.filter(({ worn }) => worn);
  replies['/me/closet'] = () => json(closet({ items }));
  replies['/scarf/worn'] = () => {
    items[0].worn = true;
    view.sheep[0].wearing = items;
    return json(closet({ items }));
  };
  const visit = async () => {
    await userEvent.click(await button('메뉴'));
    await userEvent.click(await button(/^뜨개방/));
    await userEvent.click(await button('내 옷장'));
  };
  open(`/r/${CODE}`);
  await visit();
  await userEvent.click(await button('남색 눈꽃 목도리, 입기'));
  expect(await screen.findByText('깔맞춤 완성!')).toBeTruthy();
  await userEvent.click(await button('나가기'));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(await screen.findByText('깔맞춤 완성!')).toBeTruthy();

  // 이미 맞춰 입고 다녀오면 말하지 않는다
  await waitFor(() => expect(screen.queryByText('깔맞춤 완성!')).toBeNull(), {
    timeout: 4000,
  });
  await visit();
  await userEvent.click(await button('나가기'));
  await new Promise((resolve) => setTimeout(resolve, 600));
  expect(screen.queryByText('깔맞춤 완성!')).toBeNull();
}, 20_000);

const STEPS = { shear: [1, 3, 5], checkin: [10, 20, 30] };
const seenMedals = () => posts('/badges/seen').map(({ body }) => body);
const noContent = () => new Response(null, { status: 204 });
const popup = { timeout: 3000 };

it('메달을 받으면 한 번 크게 알리고 배지 창으로 이어진다', async () => {
  room(2, 0);
  Object.assign(view.me!, {
    medals: 3,
    newMedals: [{ key: 'shear', tier: 2, step: 3 }],
  });
  view.me!.tiers.shear = 2;
  replies['/badges/seen'] = noContent;
  replies['GET /api/rooms/' + CODE + '/me/badges'] = () =>
    json({
      badges: [
        { key: 'checkin', count: 9, steps: STEPS.checkin, tier: 0 },
        { key: 'shear', count: 3, steps: STEPS.shear, tier: 2 },
      ],
    });
  open(`/r/${CODE}`);
  expect(await screen.findByText('은메달을 받았어요!', {}, popup)).toBeTruthy();
  expect(screen.getByText('내 양 털 깎기 3번')).toBeTruthy();
  // 메달 3개째라 분홍이 열렸다
  expect(screen.getByText('분홍 실이 열렸어요!')).toBeTruthy();
  expect(screen.getByText('나무에 은사과가 열렸어요!')).toBeTruthy();
  expect(seenMedals()).toEqual([]);
  await userEvent.click(await button('배지 보기'));
  expect(seenMedals()).toEqual([{ tiers: { shear: 2 } }]);
  expect(await screen.findByText('금메달까지 2번')).toBeTruthy();
  await userEvent.click(await button(/^오늘 했어요 ?9.10번/));
  expect(screen.getByText('동메달까지 1번')).toBeTruthy();
});

it('배지가 처음 생긴 날에는 받은 메달을 한 번에 알린다', async () => {
  room(2, 0);
  Object.assign(view.me!, {
    firstMedals: true,
    newMedals: [
      { key: 'checkin', tier: 1, step: 10 },
      { key: 'checkin', tier: 2, step: 20 },
      { key: 'shear', tier: 1, step: 1 },
    ],
  });
  replies['/badges/seen'] = noContent;
  open(`/r/${CODE}`);
  expect(
    await screen.findByText('메달 3개를 받았어요!', {}, popup),
  ).toBeTruthy();
  await userEvent.click(await button('좋아!'));
  expect(seenMedals()).toEqual([{ tiers: { checkin: 2, shear: 1 } }]);
  await new Promise((resolve) => setTimeout(resolve, 1700));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('들판을 처음부터 못 불러오면 없는 방이라고 하지 않고 다시 해보게 한다', async () => {
  const path = `GET /api/rooms/${CODE}`;
  replies[path] = () =>
    json({ code: 'SERVER_ERROR', message: '서버 오류' }, 500);
  room(2, 0);
  open(`/r/${CODE}`);
  expect(await screen.findByText('잠깐 문제가 생겼어요')).toBeTruthy();
  delete replies[path];
  await userEvent.click(await button('다시 해보기'));
  expect(await button('오늘 했어요')).toBeTruthy();
});

const comeBack = () => document.dispatchEvent(new Event('visibilitychange'));

it('들판을 보다가 끊기면 들판은 두고 알려주고, 돌아오면 사라진다', async () => {
  const path = `GET /api/rooms/${CODE}`;
  const offline = '인터넷이 끊겼어요. 다시 연결하는 중이에요';
  room(2, 0);
  open(`/r/${CODE}`);
  await button('오늘 했어요');
  replies[path] = () => Promise.reject(new TypeError('offline'));
  comeBack();
  expect(await screen.findByText(offline)).toBeTruthy();
  expect(screen.getByText('어? 안 들려...')).toBeTruthy();

  await userEvent.click(await button('오늘 했어요'));
  expect(await screen.findByText('잠깐만, 아직 안 돼!')).toBeTruthy();
  delete replies[path];
  comeBack();
  await waitFor(() => expect(screen.queryByText(offline)).toBeNull());
  // 끊겼을 때 누른 것을 나중에 보내지 않는다
  expect(posts('/me/checkin')).toHaveLength(0);
  expect(await button('오늘 했어요')).toBeTruthy();
});

it('혼자 있으면 버튼으로 바로 친구를 부른다. 두 명이면 없다', async () => {
  const user = userEvent.setup();
  room(1, 0);
  open(`/r/${CODE}`);
  expect(await screen.findByText('친구를 기다리는 중이에요')).toBeTruthy();
  await user.click(await button('친구 부르기'));
  expect(await button('링크를 복사했어요')).toBeTruthy();
  expect(await navigator.clipboard.readText()).toBe(
    `${window.location.origin}/r/${CODE}`,
  );
  room(2, 0);
  comeBack();
  await screen.findByText('두 명 중 아직 아무도 안 했어요');
  expect(screen.queryByRole('button', { name: /링크를 복사/ })).toBeNull();
});

it('다 같이 한 날은 하루에 한 번만 축하하고, 메달은 그다음에 보여준다', async () => {
  localStorage.clear();
  room(3, 0, true);
  for (const one of view.sheep) one.checkedInToday = true;
  view.me!.newMedals = [{ key: 'checkin', tier: 1, step: 10 }];
  open(`/r/${CODE}`);
  expect(await screen.findByText('다 했다!', {}, popup)).toBeTruthy();
  expect(await screen.findByText('우리 최고!')).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(
    await screen.findByText('동메달을 받았어요!', {}, { timeout: 5000 }),
  ).toBeTruthy();

  cleanup();
  open(`/r/${CODE}`);
  expect(await screen.findByText('동메달을 받았어요!', {}, popup)).toBeTruthy();
  expect(screen.queryByText('다 했다!')).toBeNull();
}, 12_000);

const mine = (code: string, name: string): MyRoom => ({
  code,
  name,
  nickname: '도요',
  state: 'fluffy',
  wearing: [],
  checkedInToday: false,
  restingToday: false,
  missedDays: 0,
});

it('내 양이 있는 방이 있으면 첫 화면에 목록이 나온다. 하나뿐이어도 넘어가지 않는다', async () => {
  myRooms = [mine(CODE, '새해 방')];
  room(2, 0);
  open('/');
  const link = await screen.findByRole('link', { name: /새해 방/ });
  expect(link.textContent).toContain('오늘 아직 안 했어요');
  expect(window.location.pathname).toBe('/');
  await userEvent.click(await button('새 방 만들기'));
  await userEvent.click(await button('처음으로'));
  await userEvent.click(await screen.findByRole('link', { name: /새해 방/ }));
  expect(await button('오늘 했어요')).toBeTruthy();
});

it('방 목록은 이 기기에서 최근에 들어간 순서다', async () => {
  room(2, 0);
  open(`/r/${CODE}`);
  await button('오늘 했어요');
  cleanup();
  myRooms = [mine('ZZZZZZ123456', '둘째 방'), mine(CODE, '새해 방')];
  open('/');
  const links = await screen.findAllByRole('link');
  expect(links.map(({ textContent }) => textContent)).toEqual([
    expect.stringContaining('새해 방'),
    expect.stringContaining('둘째 방'),
  ]);
});

it('방 목록을 못 받으면 원래 첫 화면이다', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
  open('/');
  expect(await button('양떼 방 만들기')).toBeTruthy();
});

async function openSettings() {
  await userEvent.click(await button('메뉴'));
  await userEvent.click(await button(/^설정/));
}

it('나가기는 한 번 더 묻고, 나가면 첫 화면으로 간다', async () => {
  room(2, 0);
  const leave = `DELETE /api/rooms/${CODE}/me`;
  replies[leave] = () => new Response(null, { status: 204 });
  open(`/r/${CODE}`);
  await openSettings();
  await userEvent.click(await button('방에서 나가기'));
  await userEvent.click(await button('그냥 있기'));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(posts(leave)).toHaveLength(0);

  await openSettings();
  await userEvent.click(await button('방에서 나가기'));
  await userEvent.click(await button('나가기'));
  expect(await button('양떼 방 만들기')).toBeTruthy();
  expect(posts(leave)).toHaveLength(1);
});

it('오래 안 온 친구가 있을 때만 설정에서 쉬게 할 수 있다', async () => {
  room(3, 0);
  replies['/rest'] = () => {
    view.sheep = view.sheep.filter(({ id }) => id !== 'sheep-1');
    view.me!.awayFriends = [];
    return new Response(null, { status: 204 });
  };
  open(`/r/${CODE}`);
  await openSettings();
  expect(screen.queryByText(/오래 안 온 친구/)).toBeNull();
  await userEvent.click(await button('닫기'));

  view.me!.awayFriends = [{ sheepId: 'sheep-1', days: 8 }];
  comeBack();
  await openSettings();
  expect(await screen.findByText(/양1, 8일째 안 왔어요/)).toBeTruthy();
  await userEvent.click(await button('양1 양 쉬게 하기'));
  await userEvent.click(await button('기다리기'));
  await userEvent.click(await button('양1 양 쉬게 하기'));
  expect(posts('/rest')).toHaveLength(0);
  await userEvent.click(await button('쉬게 하기'));
  expect(await screen.findByText('푹 쉬고 와~')).toBeTruthy();
  expect(posts('/sheep/sheep-1/rest')).toHaveLength(1);
  expect(screen.queryByRole('button', { name: /^양1/ })).toBeNull();
});

it('쉬다가 왔는데 자리가 없으면 기다리고, 자리가 나면 들판이 열린다', async () => {
  room(5);
  view.resting = { nickname: '현우', reason: 'ROOM_FULL' };
  open(`/r/${CODE}`);
  expect(await screen.findByText('지금은 자리가 없어요')).toBeTruthy();
  room(5, 0);
  comeBack();
  expect(await button('오늘 했어요')).toBeTruthy();
});

it('쉬는 동안 같은 이름이 생겼으면 이름만 새로 정한다', async () => {
  room(3);
  view.resting = { nickname: '현우', reason: 'NICKNAME_TAKEN' };
  replies['/me/return'] = () =>
    json({ code: 'NICKNAME_TAKEN', message: '이미 있는 이름이에요' }, 409);
  open(`/r/${CODE}`);
  await userEvent.type(await screen.findByLabelText('이름'), '현우2');
  await userEvent.click(await button('들판으로 돌아가기'));
  expect(await screen.findByText('이미 있는 이름이에요')).toBeTruthy();
  replies['/me/return'] = () => {
    room(3, 0);
    return new Response(null, { status: 204 });
  };
  await userEvent.click(await button('들판으로 돌아가기'));
  expect(await button('오늘 했어요')).toBeTruthy();
  expect(posts('/me/return').at(-1)!.body).toEqual({ nickname: '현우2' });
});

/** 더러운 내 양이 인증하고 취소할 수 있게 한다 */
function dirtyMe() {
  room(3, 0);
  view.sheep[0].state = 'dirty';
  for (const one of view.sheep.slice(1)) one.checkedInToday = true;
  replies['POST /api/rooms/' + CODE + '/me/checkin'] = () => {
    Object.assign(view.sheep[0], { state: 'fluffy', checkedInToday: true });
    view.me!.checkedInToday = true;
    view.me!.newMedals = [{ key: 'checkin', tier: 1, step: 10 }];
    return json({ state: 'fluffy' });
  };
  replies['DELETE /api/rooms/' + CODE + '/me/checkin'] = () => {
    Object.assign(view.sheep[0], { state: 'dirty', checkedInToday: false });
    view.me!.checkedInToday = false;
    view.me!.newMedals = [];
    return json({ state: 'dirty' });
  };
}

it('누른 뒤 키보드로 취소하면 원래대로 돌아가고, 다시 하면 축하도 다시 한다', async () => {
  const user = userEvent.setup();
  dirtyMe();
  open(`/r/${CODE}`);
  const done = await button('오늘 했어요');
  done.focus();
  await user.keyboard('{Enter}');
  await button('오늘 했어요 취소');
  // 다 같이 한 축하는 취소를 기다리지 않는다
  expect(await screen.findByText('다 했다!', {}, popup)).toBeTruthy();
  await user.tab();
  expect(document.activeElement?.textContent).toBe('취소');
  await user.keyboard('{Enter}');
  expect(await screen.findByText('앗, 아직이야?')).toBeTruthy();
  expect(await button(/^내 양 양0.*꼬질/)).toBeTruthy();
  expect(document.activeElement).toBe(await button('오늘 했어요'));
  expect(localStorage.getItem(`ewe:party:${CODE}`)).toBeNull();

  await user.keyboard('{Enter}');
  expect(await screen.findByText('다 했다!', {}, popup)).toBeTruthy();
}, 12_000);

it('취소는 5초 뒤에 사라지고, 메달은 그다음에 나온다', async () => {
  dirtyMe();
  open(`/r/${CODE}`);
  await userEvent.click(await button('오늘 했어요'));
  await button('오늘 했어요 취소');
  await new Promise((resolve) => setTimeout(resolve, 4500));
  expect(screen.getByRole('button', { name: '오늘 했어요 취소' })).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(
    await screen.findByText('동메달을 받았어요!', {}, { timeout: 5000 }),
  ).toBeTruthy();
  expect(screen.queryByRole('button', { name: '오늘 했어요 취소' })).toBeNull();
}, 15_000);

it('욕탕에서 했으면 취소가 없다', async () => {
  dirtyMe();
  open(`/r/${CODE}`);
  await press(/^내 양/);
  await userEvent.click(await button('했어!'));
  await scrubClean();
  await userEvent.click(await button('들판으로 돌아가기'));
  // 취소할 게 없으니 다 같이 한 날의 버튼이 바로 나온다
  await button('단체사진 찍기');
  expect(screen.queryByRole('button', { name: /취소/ })).toBeNull();
});

it('다 같이 하면 취소할 수 있는 5초가 지난 뒤에 단체사진을 찍을 수 있다', async () => {
  dirtyMe();
  view.me!.newMedals = [];
  open(`/r/${CODE}`);
  await userEvent.click(await button('오늘 했어요'));
  await button('오늘 했어요 취소');
  expect(await button('오늘은 끝!')).toBeTruthy();
  expect(screen.queryByRole('button', { name: '단체사진 찍기' })).toBeNull();
  expect(
    await screen.findByRole(
      'button',
      { name: '단체사진 찍기' },
      { timeout: 8000 },
    ),
  ).toBeTruthy();
}, 15_000);

it('켜둔 채 자정이 지나면 다시 받는다. 적던 이름은 그대로다', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  room(2, 0, true);
  view.untilTomorrow = 900;
  open(`/r/${CODE}`);
  await openSettings();
  const name = screen.getByLabelText(/이름/);
  await userEvent.clear(name);
  await userEvent.type(name, '새이름');
  expect(await button('오늘은 끝!')).toBeTruthy();
  room(2, 0);
  view.today = '2027-01-04';
  expect(await button('오늘 했어요')).toBeTruthy();
  expect((name as HTMLInputElement).value).toBe('새이름');
  vi.restoreAllMocks();
});

it('친구가 먼저 씻겼으면 누군지 알려주고 서버에 있는 상태로 보여준다', async () => {
  room(3, 0);
  Object.assign(view.sheep[1], { state: 'sulky', canWash: true });
  replies['/wash'] = () => {
    Object.assign(view.sheep[1], { state: 'dirty', canWash: false });
    return json(
      {
        code: 'ALREADY_WASHED',
        message: '이미 씻었어요',
        washedBy: { id: 'sheep-2', nickname: '지은' },
        state: 'dirty',
      },
      409,
    );
  };
  open(`/r/${CODE}`);
  await press(/^양1/);
  await scrubClean();
  expect(await screen.findByText('방금 지은이가 먼저 씻겨줬어요')).toBeTruthy();
  expect(screen.getByText('한결 깨끗해졌어요')).toBeTruthy();
  await userEvent.click(await button('들판으로 돌아가기'));
  expect(await screen.findByText('지은이가 씻겨줬어!')).toBeTruthy();
});

const day = (name: string) => screen.getByRole('button', { name });
const pressed = (name: string) => day(name).getAttribute('aria-pressed');

it('양을 만들 때 요일을 고른다. 다 고르면 매일이 되고, 하나는 꼭 남는다', async () => {
  const user = userEvent.setup();
  replies['/sheep'] = () => json({ sheepId: 'sheep-2', token: TOKEN }, 201);
  open(`/r/${CODE}`);
  await user.type(await screen.findByLabelText(/이름/), '도요');
  await user.type(screen.getByLabelText(/^목표/), '헬스');
  expect(pressed('매일')).toBe('true');
  expect(screen.getByText('하루라도 안 하면 양에 먼지가 묻어요')).toBeTruthy();
  expect(screen.queryByRole('button', { name: '월요일' })).toBeNull();

  await user.click(day('요일 고르기'));
  expect(screen.getByText('쉬는 날에는 안 해도 양이 깨끗해요')).toBeTruthy();
  expect(
    ['월', '화', '수', '목', '금', '토', '일'].map((d) => pressed(`${d}요일`)),
  ).toEqual(['true', 'false', 'true', 'false', 'true', 'false', 'false']);
  for (const d of ['화', '목', '토', '일']) await user.click(day(`${d}요일`));
  expect(pressed('매일')).toBe('true');
  expect(document.activeElement).toBe(day('매일'));
  expect(screen.queryByRole('button', { name: '월요일' })).toBeNull();

  await user.click(day('요일 고르기'));
  for (const d of ['월', '수', '금']) await user.click(day(`${d}요일`));
  expect(pressed('금요일')).toBe('true');
  await user.click(day('토요일'));
  await user.click(day('양 데려오기'));
  await waitFor(() => expect(posts('/sheep')).toHaveLength(1));
  expect(posts('/sheep')[0].body).toEqual({
    nickname: '도요',
    goal: '헬스',
    days: 16 + 32,
  });
});

it('설정에서 요일만 바꿔도 저장하고, 바로 보인다', async () => {
  const user = userEvent.setup();
  room(2, 0);
  replies['PATCH /api/rooms/' + CODE + '/me'] = () => {
    Object.assign(view.sheep[0], { days: 21, restingToday: true });
    const { nickname, goal, days, restingToday } = view.sheep[0];
    return json({ nickname, goal, days, restingToday });
  };
  open(`/r/${CODE}`);
  await user.click(await button('메뉴'));
  await user.click(await button(/^설정/));
  await user.click(await button('요일 고르기'));
  await user.click(await button('저장'));
  expect(await button('오늘은 쉬는 날')).toBeTruthy();
  expect(await button(/^내 양 양0, 목표0, 월수금/)).toBeTruthy();
  expect(posts('/me').at(-1)?.body).toMatchObject({ days: 21 });
});

function restingMe() {
  room(3, 0);
  Object.assign(view.sheep[0], { days: 21, restingToday: true });
  view.sheep[1].checkedInToday = true;
  const mine = (did: boolean) => {
    view.sheep[0].checkedInToday = did;
    view.sheep[0].restingToday = !did;
    view.me!.checkedInToday = did;
  };
  replies['POST /api/rooms/' + CODE + '/me/checkin'] = () => {
    mine(true);
    return json({ state: 'fluffy' });
  };
  replies['DELETE /api/rooms/' + CODE + '/me/checkin'] = () => {
    mine(false);
    return json({ state: 'fluffy', restingToday: true });
  };
}

it('쉬는 날에는 큰 버튼을 눌러도 아무 일이 없고, "했어요"는 취소할 수 있다', async () => {
  const user = userEvent.setup();
  restingMe();
  open(`/r/${CODE}`);
  await user.click(await button('오늘은 쉬는 날'));
  expect(posts('/me/checkin')).toHaveLength(0);
  expect(await screen.findByText('오늘은 쉬는 날~', {}, popup)).toBeTruthy();
  expect(
    screen.getByText('세 명 중 한 명 했어요. 한 명은 쉬는 날'),
  ).toBeTruthy();

  day('쉬는 날이지만 했어요').focus();
  await user.keyboard('{Enter}');
  expect(document.activeElement).toBe(await button('오늘은 끝!'));
  // 같은 자리를 두 번 눌러도 취소되지 않는다
  await user.click(await button('오늘 했어요 취소'));
  expect(posts('/me/checkin')).toHaveLength(1);
  await new Promise((resolve) => setTimeout(resolve, 700));
  await user.click(await button('오늘 했어요 취소'));
  expect(await button('오늘은 쉬는 날')).toBeTruthy();
  expect(posts('/me/checkin')).toHaveLength(2);
}, 10_000);

it('쉬는 친구를 뺀 나머지가 다 하면 축하한다. 모두 쉬면 하지 않는다', async () => {
  room(3, 0, true);
  view.sheep[0].checkedInToday = true;
  view.sheep[1].checkedInToday = true;
  view.sheep[2].restingToday = true;
  open(`/r/${CODE}`);
  expect(await screen.findByText('다 했다!', {}, popup)).toBeTruthy();

  cleanup();
  localStorage.removeItem(`ewe:party:${CODE}`);
  room(3, 0);
  for (const one of view.sheep) one.restingToday = true;
  open(`/r/${CODE}`);
  expect(await screen.findByText('오늘은 다 같이 쉬는 날')).toBeTruthy();
  await new Promise((resolve) => setTimeout(resolve, 1200));
  expect(screen.queryByText('다 했다!')).toBeNull();
}, 10_000);
