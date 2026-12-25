import { readFileSync } from 'node:fs';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from './App';
import type { RoomView, Sheep } from './api';

const CODE = 'AbCdEf123456';
const TOKEN = 'k'.repeat(43);
const publicFile = (path: string) => readFileSync(`public${path}`, 'utf8');

const sheep = (n: number): Sheep => ({
  id: `sheep-${n}`,
  nickname: `양${n}`,
  goal: `목표${n}`,
  state: 'fluffy',
  canWash: false,
  checkedInToday: false,
});

let view: RoomView;
let calls: { path: string; body: unknown }[];
/** 'POST /recover'처럼 끝이 맞는 요청의 응답을 바꾼다 */
let replies: Record<string, () => Promise<Response> | Response>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

function room(count: number, me: number | null = null, checkedIn = false) {
  view = {
    room: { code: CODE, name: '새해 방' },
    sheep: Array.from({ length: count }, (_, i) => sheep(i)),
    me:
      me === null
        ? null
        : { sheepId: `sheep-${me}`, checkedInToday: checkedIn, fur: 0 },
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
  calls = [];
  replies = {};
  // jsdom에는 dialog를 여는 기능이 없다
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal('fetch', async (path: string, init: RequestInit = {}) => {
    if (path.startsWith('/sheep/')) return new Response(publicFile(path));
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    calls.push({ path: `${init.method} ${path}`, body });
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

it('5명이 넘는 옛날 방도 열린다. 자리가 있는 양까지만 보인다', async () => {
  room(7);
  open(`/r/${CODE}`);
  expect(await screen.findByText(/구경만 할 수 있어요/)).toBeTruthy();
  expect(screen.getAllByRole('listitem')).toHaveLength(5);
});

it('5명이 넘는 옛날 방에서도 내 양은 꼭 보인다', async () => {
  room(7, 6);
  open(`/r/${CODE}`);
  expect(await button(/^내 양 양6/)).toBeTruthy();
  expect(screen.getAllByRole('listitem')).toHaveLength(5);
});

it('5명이 차면 구경만 할 수 있다', async () => {
  room(5);
  open(`/r/${CODE}`);
  expect(await screen.findByText(/구경만 할 수 있어요/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: '나도 양 넣기' })).toBeNull();
});

it('방이 꽉 차도 내 양이 있으면 인증할 수 있다', async () => {
  room(5, 3);
  open(`/r/${CODE}`);
  expect(await button('오늘 했어요')).toBeTruthy();
  expect(await button(/^내 양 양3/)).toBeTruthy();
});

it('양은 서버가 준 순서대로 자리에 놓인다', async () => {
  room(5);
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
  expect((await button('오늘은 끝!')).hasAttribute('disabled')).toBe(true);
  expect(posts('/me/checkin')).toHaveLength(1);
});

it('인증에 실패하면 이유를 알려주고 다시 누를 수 있다', async () => {
  room(2, 0);
  replies['/me/checkin'] = () => Promise.reject(new TypeError('offline'));
  open(`/r/${CODE}`);
  await userEvent.click(await button('오늘 했어요'));
  expect(await screen.findByText(/연결이 끊겼어요/)).toBeTruthy();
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

it('없는 방이면 첫 화면으로 가는 길을 준다', async () => {
  replies[`/rooms/${CODE}`] = () =>
    json({ code: 'ROOM_NOT_FOUND', message: '없는 방이에요' }, 404);
  open(`/r/${CODE}`);
  expect(await screen.findByText('없는 방이에요')).toBeTruthy();
  expect(screen.getByRole('link', { name: /첫 화면/ })).toBeTruthy();
});

it('다섯 명이 다 차면 메뉴에 친구 부르기가 없다', async () => {
  room(5, 0);
  open(`/r/${CODE}`);
  await button('오늘 했어요');
  expect(screen.queryByRole('button', { name: '메뉴' })).toBeNull();
});

it('다른 앱에 갔다 돌아오면 들판을 다시 불러온다', async () => {
  open(`/r/${CODE}`);
  await userEvent.click(await button('구경만 할래요'));
  await button(/양0/);
  view.sheep[0].nickname = '새이름';
  document.dispatchEvent(new Event('visibilitychange'));
  expect(await button(/새이름/)).toBeTruthy();
});
