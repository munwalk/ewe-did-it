// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Sheep, SheepState } from '../api';
import { slots } from './flock.fixture';
import { Stage } from './stage';

const sheep = (id: string, state: SheepState, canWash = false): Sheep => ({
  id,
  nickname: id,
  goal: '운동',
  days: 127,
  restingToday: false,
  state,
  canWash,
  checkedInToday: false,
  wearing: [],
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

it('씻길 수 있는 양을 들면 욕조가 나오고, 욕조에 놓으면 알려준다', () => {
  open([sheep('me', 'fluffy'), sheep('a', 'dirty', true)]);
  const brought: string[] = [];
  stage.whenBrought((id, thing) => brought.push(`${id} ${thing}`));
  const home = at('a');
  stage.hand.down('a', back('a'));
  vi.advanceTimersByTime(300);
  expect(stage.hint()).toBe('욕조에 넣어보세요');
  stage.hand.move('a', { x: 50, y: 30 });
  vi.advanceTimersByTime(1500);
  expect(stage.hand.held?.over).toBe('tub');
  expect(stage.hint()).toBe('놓으면 씻겨요');
  stage.hand.up('a');
  expect(brought).toEqual(['a tub']);
  // 양은 들기 전 자리로 돌아간다
  expect(at('a').x).toBeCloseTo(home.x, 0);
  expect(at('a').y).toBeCloseTo(home.y, 0);
});

it('더러운 내 양은 욕조로 가고, 깨끗하거나 이미 씻겨준 친구 양은 갈 곳이 없다', () => {
  open([
    sheep('me', 'dusty'),
    sheep('a', 'fluffy'),
    sheep('b', 'dirty', false),
  ]);
  expect(['me', 'a', 'b'].map((id) => stage.thingFor(id))).toEqual([
    'tub',
    null,
    null,
  ]);
});

it('키보드로 누르면 씻길 수 있는 양은 바로 욕조로 가고, 아니면 폴짝 뛴다', () => {
  open([sheep('me', 'fluffy'), sheep('a', 'dirty', true)]);
  const brought: string[] = [];
  stage.whenBrought((id) => brought.push(id));
  stage.press('a');
  stage.press('me');
  expect(brought).toEqual(['a']);
  expect(said('me')).toBe('왔어?');
});

it('깨끗한 내 양은 집으로 데려간다', () => {
  open([sheep('me', 'fluffy'), sheep('a', 'fluffy')]);
  const brought: string[] = [];
  stage.whenBrought((id, thing) => brought.push(`${id} ${thing}`));
  stage.hand.down('me', back('me'));
  vi.advanceTimersByTime(300);
  expect(stage.hint()).toBe('집에 데려가면 옷을 입혀요');
  stage.hand.move('me', { x: 50, y: 30 });
  vi.advanceTimersByTime(1500);
  expect(stage.hint()).toBe('놓으면 옷을 입혀요');
  stage.hand.up('me');
  expect(brought).toEqual(['me cottage']);
  // 키보드로는 폴짝 뛴다. 옷장은 메뉴로 간다
  stage.press('me');
  expect(brought).toHaveLength(1);
});

it('0.5초 넘게 문지르면 쓰다듬은 것으로 센다', () => {
  open([sheep('me', 'fluffy')]);
  const played = vi.fn();
  stage.whenPlayed(played);
  const rub = (ms: number) => {
    const { x, y } = back('me');
    stage.hand.down('me', { x, y });
    stage.hand.move('me', { x: x + 6, y });
    vi.advanceTimersByTime(ms);
    stage.hand.up('me');
    vi.advanceTimersByTime(1000);
  };
  rub(300);
  expect(played).not.toHaveBeenCalled();
  rub(600);
  expect(played.mock.calls).toEqual([['pet']]);
});

it('친구 양을 흔들면 장난으로 센다. 내 양은 세지 않는다', () => {
  open([sheep('me', 'fluffy'), sheep('a', 'fluffy')]);
  const played = vi.fn();
  stage.whenPlayed(played);
  const shake = (id: string) => {
    const { x, y } = back(id);
    stage.hand.down(id, { x, y });
    vi.advanceTimersByTime(300);
    for (let i = 0; i < 12; i++) {
      stage.hand.move(id, { x: x + (i % 2 ? -25 : 25), y });
      vi.advanceTimersByTime(130);
    }
    stage.hand.up(id);
  };
  shake('me');
  expect(played).not.toHaveBeenCalled();
  shake('a');
  expect(played).toHaveBeenCalledWith('shake');
});

const receive = (flock: Sheep[], calm = false) =>
  stage.update({
    sheep: flock,
    myId: 'me',
    slots: slots('phone', flock.length),
    layout: 'phone',
    calm,
  });

it('새 친구는 가까운 옆 화면 밖에서 걸어 들어와 인사한다', () => {
  const me = sheep('me', 'fluffy');
  open([me]);
  expect(stage.flock.find('me')!.path.ms).toBe(0);
  receive([me, sheep('a', 'fluffy')]);
  // 두 마리일 때 친구 자리는 왼쪽이다
  expect(at('a').x).toBeLessThan(0);
  expect(said('a')).toBeUndefined();
  for (let i = 0; i < 80 && !said('a'); i++) vi.advanceTimersByTime(100);
  expect(at('a')).toEqual(slots('phone', 2)[1]);
  expect([said('a'), said('me')]).toEqual(['안녕!', '왔다!']);
});

it('놀고 있을 때 새 친구가 와도 다른 양의 걸음을 끊지 않는다', () => {
  const flock = [sheep('me', 'fluffy'), sheep('a', 'fluffy')];
  open(flock);
  stage.flock.play();
  vi.advanceTimersByTime(1500);
  const paths = stage.flock.actors.map(({ path }) => path);
  receive([...flock, sheep('b', 'fluffy')]);
  expect(stage.flock.actors.slice(0, 2).map(({ path }) => path)).toEqual(paths);
  const { x } = at('b');
  expect(x < 0 || x > 100).toBe(true);
  for (let i = 0; i < 80 && !said('b'); i++) vi.advanceTimersByTime(100);
  expect(said('b')).toBe('안녕!');
  expect(at('b').x).toBeGreaterThan(0);
  expect(at('b').x).toBeLessThan(100);
});

it('움직임 줄이기에서는 새 친구가 바로 자리에 있다', () => {
  const me = sheep('me', 'fluffy');
  open([me], true);
  receive([me, sheep('a', 'fluffy')], true);
  expect(at('a')).toEqual(slots('phone', 2)[1]);
  expect(said('a')).toBe('안녕!');
});

it('혼자 있으면 4초 뒤에 친구를 한 번 찾는다', () => {
  localStorage.setItem('ewe:held', '1');
  open([sheep('me', 'fluffy')]);
  stage.enter();
  vi.advanceTimersByTime(3900);
  expect(said('me')).toBeUndefined();
  vi.advanceTimersByTime(200);
  expect(said('me')).toBe('친구들은 언제 와?');
  expect(stage.flock.mode).toBe('line');
  vi.advanceTimersByTime(4000);
  expect(said('me')).toBeUndefined();
  expect(stage.flock.mode).toBe('play');
});

it('다 같이 했으면 차례로 뛰고 털이 세 개씩 날린다', () => {
  open([sheep('me', 'fluffy'), sheep('a', 'fluffy'), sheep('b', 'shorn')]);
  stage.party();
  vi.advanceTimersByTime(300);
  expect(stage.bits).toHaveLength(9);
  expect([said('me'), said('a'), said('b')]).toEqual([
    '다 했다!',
    undefined,
    '우리 최고!',
  ]);
});

it('쉬는 날이면 들어왔을 때 한 번 말한다. 그새 했으면 말하지 않는다', () => {
  localStorage.setItem('ewe:held', '1');
  const me = { ...sheep('me', 'fluffy'), days: 21, restingToday: true };
  open([me, sheep('a', 'fluffy')]);
  stage.enter();
  vi.advanceTimersByTime(800);
  expect(said('me')).toBe('오늘은 쉬는 날~');
  stage.leave();

  open([me, sheep('a', 'fluffy')]);
  stage.enter();
  me.restingToday = false;
  vi.advanceTimersByTime(800);
  expect(said('me')).toBeUndefined();
});

it('다 같이 한 날에 쉬는 양은 다 했다고 하지 않는다', () => {
  const resting = { ...sheep('me', 'fluffy'), restingToday: true };
  open([resting, sheep('a', 'fluffy'), sheep('b', 'fluffy')]);
  stage.party();
  vi.advanceTimersByTime(300);
  expect([said('me'), said('a'), said('b')]).toEqual([
    undefined,
    '다 했다!',
    '우리 최고!',
  ]);
});
