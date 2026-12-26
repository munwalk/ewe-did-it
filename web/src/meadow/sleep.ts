import type { Sheep } from '../api';

/** 잘 때 하는 말과 깨웠을 때 하는 말 */
export const SLEEP_TALK = ['쿨쿨...', '음냐...'];
export const WAKE_TALK = ['으응...?', '아직 밤인데...'];
/** 밤에 오늘 할 일을 안 한 양이 평소 말에 섞는 말 */
export const LATE_TALK = ['나 아직 안 자...', '다들 자네'];

type Day = Pick<Sheep, 'state' | 'checkedInToday' | 'restingToday'>;

/** 오늘 했거나 쉬는 날인 깨끗한 양은 밤에 잔다 */
export const isSleepy = (sheep: Day, night: boolean) =>
  night &&
  (sheep.checkedInToday || sheep.restingToday) &&
  (sheep.state === 'fluffy' || sheep.state === 'shorn');

/** 밤인데 오늘 할 일이 남았다 */
export const isUpLate = (sheep: Day, night: boolean) =>
  night && !sheep.checkedInToday && !sheep.restingToday;
