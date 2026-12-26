import type { Album } from '../api';
import { topic } from '../ui/korean';

export interface AlbumPage {
  kind: 'checkins' | 'washer' | 'knits' | 'together' | 'photo';
  title: string;
  big?: string;
  below?: string;
}

/** 할 말이 없는 장은 뺀다. friends는 지금 들판에 있는 친구의 id다 */
export function albumPages(
  { checkins, bestMonth, washer, knits, togetherDays }: Album,
  myName: string,
  friends: string[],
): AlbumPage[] {
  const pages: AlbumPage[] = [
    {
      kind: 'checkins',
      title: `올해 ${topic(myName)}`,
      big: `${checkins}번`,
      below: `했어요. 제일 열심히 한 달은 ${bestMonth}월!`,
    },
  ];
  if (washer && friends.includes(washer.sheepId)) {
    pages.push({
      kind: 'washer',
      title: '제일 많이 씻겨준 친구',
      big: washer.nickname,
      below: `${washer.count}번이나 씻겨줬어요`,
    });
  }
  if (knits.total > 0) {
    pages.push({
      kind: 'knits',
      title: '올해 뜬 옷은',
      big: `${knits.total}벌`,
      below:
        knits.gifted > 0
          ? `그중 ${knits.gifted}벌은 친구한테 줬어요`
          : '전부 내 옷장에 있어요',
    });
  }
  if (togetherDays > 0 && friends.length > 0) {
    pages.push({
      kind: 'together',
      title: '다 같이 한 날은',
      big: `${togetherDays}일`,
      below: '우리 좀 멋진데?',
    });
  }
  return [...pages, { kind: 'photo', title: '내년에도 같이 하자' }];
}

const key = (code: string) => `ewe:album:${code}`;

/** 아직 한 번도 안 열어본 앨범이 있다. 이 기기에만 기억한다 */
export function isAlbumNew(code: string, year: number | null): boolean {
  if (year === null) return false;
  try {
    return localStorage.getItem(key(code)) !== String(year);
  } catch {
    // 기억할 수 없으면 점이 계속 남으니 찍지 않는다
    return false;
  }
}

export function markAlbumOpened(code: string, year: number) {
  try {
    localStorage.setItem(key(code), String(year));
  } catch {
    // 저장이 막힌 브라우저에서는 점을 찍지 않는다
  }
}
