import type { Sheep } from '../api';
import { counted } from '../ui/korean';

const people = (count: number) => counted(count, '명');

/** 오늘 한 양과 쉬는 양의 수. 쉬는 날에 했으면 한 것으로 친다 */
export const countToday = (
  sheep: Pick<Sheep, 'checkedInToday' | 'restingToday'>[],
) => ({
  total: sheep.length,
  done: sheep.filter(({ checkedInToday }) => checkedInToday).length,
  resting: sheep.filter(({ restingToday }) => restingToday).length,
});

type Today = ReturnType<typeof countToday>;

/** 쉬는 친구를 뺀 나머지가 모두 했다. 한 사람이 두 명은 되어야 한다 */
export const isTogether = ({ total, done, resting }: Today) =>
  done >= 2 && done + resting === total;

/** 들판 위쪽 글. "네 명 중 두 명 했어요" */
export function headText({ total, done, resting }: Today): string {
  if (total === 0) return '아직 아무도 없어요';
  if (total === 1) {
    return done ? '오늘 할 일을 했어요' : '친구를 기다리는 중이에요';
  }
  if (resting === total) return '오늘은 다 같이 쉬는 날';
  if (done === total) return '오늘은 다 같이 했어요!';
  const result =
    done === 0 ? '아직 아무도 안 했어요' : `${people(done)} 했어요`;
  const rest = resting > 0 ? `. ${people(resting)}은 쉬는 날` : '';
  return `${people(total)} 중 ${result}${rest}`;
}
