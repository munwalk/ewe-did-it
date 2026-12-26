import type { SheepState } from '../api';
import lines from './lines.json';
import { LATE_TALK } from './sleep';

type Mood = 'clean' | 'dirty' | 'sulky';

export function moodOf(state: SheepState): Mood {
  if (state === 'sulky') return 'sulky';
  return state === 'dusty' || state === 'dirty' ? 'dirty' : 'clean';
}

/** 모여!를 눌렀을 때의 대답 */
export const ANSWER: Record<SheepState, string> = {
  fluffy: '메에~',
  shorn: '메에~',
  dusty: '가요 가요',
  dirty: '어... 가는 중',
  sulky: '흥',
};

export const WASHED = lines.washed;
/** 셋을 맞춰 입은 깨끗한 양의 자랑 */
export const MATCHING = '오늘 깔맞춤이야';

export const rubLine = (mine: boolean, state: SheepState, long: boolean) =>
  lines[mine ? 'me' : 'fr'].rub[state][long ? 1 : 0];

/** 목욕하고 나왔을 때 */
export const afterBath = (state: SheepState) =>
  state === 'dusty' || state === 'dirty'
    ? lines.after[state]
    : lines.after.fluffy;

/** 여러 말을 순서대로 돌려 쓴다 */
export class Lines {
  private readonly turns = new Map<string[], number>();

  next(
    mine: boolean,
    when: 'tap' | 'held' | 'shake' | 'down',
    state: SheepState,
    matching = false,
    /** 밤인데 오늘 할 일을 안 했다 */
    late = false,
  ) {
    const said = lines[mine ? 'me' : 'fr'];
    const choices =
      when === 'shake'
        ? said.shake
        : when === 'tap'
          ? said.tap[state]
          : said[when][moodOf(state)];
    const all = [...choices];
    if (when === 'tap') {
      if (late) all.push(...LATE_TALK);
      if (matching && moodOf(state) === 'clean') all.push(MATCHING);
    }
    const turn = this.turns.get(choices) ?? 0;
    this.turns.set(choices, turn + 1);
    return all[turn % all.length];
  }
}
