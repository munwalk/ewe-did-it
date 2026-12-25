import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Sheep, SheepState } from '../api';
import { slots } from './flock.fixture';
import { Stage } from './stage';

const sheep = (id: string, state: SheepState, canWash = false): Sheep => ({
  id,
  nickname: id,
  goal: '운동',
  state,
  canWash,
  checkedInToday: false,
});

let stage: Stage;

function open(flock: Sheep[], calm = false) {
  stage = new Stage();
  stage.update({
    sheep: flock,
    myId: 'me',
    slots: slots('phone', flock.length),
    layout: 'phone',
    calm,
  });
}

const said = (id: string) => stage.says.get(id)?.text;
const at = (id: string) => stage.flock.where(stage.flock.find(id)!);
/** 양의 등을 잡는 자리 */
const back = (id: string) => ({ x: at(id).x, y: at(id).y - 12 });

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: 1_000_000 });
});
afterEach(() => {
  stage.leave();
  vi.useRealTimers();
});

it('짧게 눌렀다 떼면 톡이다', () => {
  open([sheep('me', 'fluffy')]);
  stage.hand.down('me', back('me'));
  vi.advanceTimersByTime(200);
  stage.hand.up('me');
  expect(stage.hand.isTap()).toBe(true);
  vi.advanceTimersByTime(1000);
  expect(stage.hand.held).toBeUndefined();
});

it('280ms 동안 가만히 누르면 들리고, 놓으면 톡으로 치지 않는다', () => {
  open([sheep('me', 'fluffy'), sheep('a', 'dusty', true)]);
  stage.hand.down('a', back('a'));
  vi.advanceTimersByTime(270);
  expect(stage.hand.held).toBeUndefined();
  vi.advanceTimersByTime(20);
  expect(stage.hand.held?.id).toBe('a');
  expect(said('a')).toBe('목욕이야?');
  stage.hand.up('a');
  expect(stage.hand.held).toBeUndefined();
  expect(stage.hand.isTap()).toBe(false);
  vi.advanceTimersByTime(200);
  expect(said('a')).toBe('안 씻겨줘?');
});

it('조금 떨린 손은 들기를 막지 않는다', () => {
  open([sheep('me', 'fluffy')]);
  const { x, y } = back('me');
  stage.hand.down('me', { x, y });
  stage.hand.move('me', { x: x + 1.5, y });
  vi.advanceTimersByTime(300);
  expect(stage.hand.held?.id).toBe('me');
});

it('바로 움직이면 쓰다듬기고, 오래 눌러도 들기로 바뀌지 않는다', () => {
  open([sheep('me', 'fluffy')]);
  const { x, y } = back('me');
  stage.hand.down('me', { x, y });
  stage.hand.move('me', { x: x + 4, y });
  expect(stage.hand.petting).toEqual({ id: 'me', cell: 0 });
  expect(said('me')).toBe('거기 좋아~');
  stage.hand.move('me', { x: x - 20, y });
  expect(stage.hand.petting?.cell).toBe(1);
  expect(stage.bits).toHaveLength(1);
  vi.advanceTimersByTime(1850);
  expect(said('me')).toBe('계속해줘');
  expect(stage.hand.held).toBeUndefined();
  stage.hand.up('me');
  expect(stage.hand.isTap()).toBe(false);
  vi.advanceTimersByTime(710);
  expect(stage.hand.petting).toBeUndefined();
});

it('삐진 양은 3초를 문질러야 고개를 돌린다', () => {
  open([sheep('me', 'fluffy'), sheep('a', 'sulky', true)]);
  const { x, y } = back('a');
  stage.hand.down('a', { x, y });
  for (let i = 1; i <= 10; i++) {
    stage.hand.move('a', { x: x + (i % 2) * 20, y });
  }
  vi.advanceTimersByTime(2900);
  expect(stage.hand.petting?.cell).toBe(0);
  expect(stage.bits).toHaveLength(0);
  vi.advanceTimersByTime(400);
  expect(stage.hand.petting?.cell).toBe(2);
});

it('든 양은 손을 늦게 따라오고, 놓은 곳 가까이에 내려앉는다', () => {
  open([sheep('me', 'fluffy'), sheep('a', 'fluffy')]);
  stage.hand.down('a', back('a'));
  vi.advanceTimersByTime(300);
  const from = at('a').x;
  stage.hand.move('a', { x: 78, y: 45 });
  vi.advanceTimersByTime(17);
  expect(at('a').x).toBeGreaterThan(from);
  expect(at('a').x).toBeLessThan(60);
  expect(stage.hint()).toBe('흔들흔들');
  vi.advanceTimersByTime(1500);
  expect(at('a').x).toBeCloseTo(78, 0);
  stage.hand.up('a');
  expect(at('a').x).toBeCloseTo(78, 0);
  expect(stage.hint()).toBeNull();
});

it('깨끗한 양을 좌우로 빠르게 흔들면 어지러워한다', () => {
  open([sheep('me', 'fluffy'), sheep('a', 'fluffy')]);
  stage.hand.down('a', back('a'));
  vi.advanceTimersByTime(300);
  for (let i = 0; i < 8; i++) {
    stage.hand.move('a', { x: i % 2 ? 20 : 85, y: 50 });
    vi.advanceTimersByTime(300);
  }
  expect(said('a')).toMatch(/어지러워~|그만 흔들어!|멀미 나.../);
});

it('손이 끊겨도(pointercancel) 양이 공중에 남지 않는다', () => {
  open([sheep('me', 'fluffy')]);
  stage.hand.down('me', back('me'));
  vi.advanceTimersByTime(400);
  stage.hand.up('me');
  vi.advanceTimersByTime(300);
  expect(stage.flock.find('me')?.busy).toBe(false);
});

it('처음 온 사람에게만 "나 꾹 눌러봐"라고 한다', () => {
  open([sheep('me', 'fluffy')]);
  stage.enter();
  vi.advanceTimersByTime(800);
  expect(said('me')).toBe('나 꾹 눌러봐');
  stage.hand.down('me', back('me'));
  vi.advanceTimersByTime(300);
  stage.leave();

  open([sheep('me', 'fluffy')]);
  stage.enter();
  vi.advanceTimersByTime(800);
  expect(said('me')).toBeUndefined();
});

it('이미 씻겨줘서 주인을 기다리는 양은 다르게 말한다', () => {
  open([sheep('me', 'fluffy'), sheep('a', 'dirty', false)]);
  stage.tap('a');
  expect(said('a')).toBe('아까 고마웠어');
  stage.hand.down('a', back('a'));
  vi.advanceTimersByTime(300);
  expect(said('a')).toBe('이제 주인이 와야 해...');
});

it('놀던 양들은 내 양이 맨 앞에 선 다음에 축하한다', async () => {
  open([sheep('me', 'dirty'), sheep('a', 'fluffy')]);
  stage.toggle();
  vi.advanceTimersByTime(6000);
  let gathered = false;
  const done = stage.gatherAround().then(() => (gathered = true));
  await vi.advanceTimersByTimeAsync(100);
  expect(gathered).toBe(false);
  await vi.advanceTimersByTimeAsync(7000);
  await done;
  stage.cheer();
  expect(said('me')).toBe('오늘은 끝!');
  expect(stage.moves.get('me')?.move).toBe('puff');
});

it('움직임 줄이기를 켜도 들고 문지를 수 있다. 폴짝과 털은 없다', () => {
  open([sheep('me', 'fluffy')], true);
  stage.tap('me');
  expect(stage.moves.size).toBe(0);
  expect(said('me')).toBe('왔어?');
  const { x, y } = back('me');
  stage.hand.down('me', { x, y });
  stage.hand.move('me', { x: x + 20, y });
  expect(stage.hand.petting).toBeDefined();
  expect(stage.bits).toHaveLength(0);
});
