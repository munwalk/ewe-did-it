export interface Cloud {
  image: string;
  /** 너비와 처음 자리. 폰 칸 너비 대비 % */
  width: number;
  left: number;
  /** 배경 높이 대비 % */
  top: number;
  /** 하늘을 한 번 지나가는 시간(초) */
  seconds: number;
}

const FIRST = '/fx/cloud1.webp';
const SECOND = '/fx/cloud2.webp';

/** 단체사진에도 이 자리 그대로 그린다 */
export const PHONE_CLOUDS: Cloud[] = [
  { image: FIRST, width: 26, left: 2.5, top: 3.2, seconds: 95 },
  { image: SECOND, width: 18, left: 56, top: 8.2, seconds: 130 },
  { image: FIRST, width: 13, left: 74, top: 1.8, seconds: 160 },
];

/** left는 화면 너비 대비 %. 나무 꼭대기에 닿지 않게 위쪽에만 둔다 */
export const PC_CLOUDS: Cloud[] = [
  { image: FIRST, width: 26, left: 6, top: 1.6, seconds: 260 },
  { image: SECOND, width: 18, left: 23, top: 3.5, seconds: 320 },
  { image: FIRST, width: 13, left: 38, top: 1, seconds: 380 },
  { image: SECOND, width: 26, left: 54, top: 1.4, seconds: 260 },
  { image: FIRST, width: 18, left: 71, top: 3, seconds: 320 },
  { image: SECOND, width: 13, left: 88, top: 1.2, seconds: 380 },
];

export const NIGHT_CLOUD = 0.28;
