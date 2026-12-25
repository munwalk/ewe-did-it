import type { SheepState } from '../api';
import lines from './lines.json';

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
  ) {
    const said = lines[mine ? 'me' : 'fr'];
    const choices =
      when === 'shake'
        ? said.shake
        : when === 'tap'
          ? said.tap[state]
          : said[when][moodOf(state)];
    const turn = this.turns.get(choices) ?? 0;
    this.turns.set(choices, turn + 1);
    return choices[turn % choices.length];
  }
}
