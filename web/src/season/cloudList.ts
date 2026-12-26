export interface Cloud {
  image: string;
  /** 너비와 처음 자리. 폰 칸 너비 대비 % */
  width: number;
  left: number;
  /** 단체사진에서만 다른 자리. 하늘이 짧아서 그대로 두면 옆 구름과 나무에 겹친다 */
  photoLeft?: number;
  /** 배경 높이 대비 % */
  top: number;
  /** 하늘을 한 번 지나가는 시간(초) */
  seconds: number;
}

const FIRST = '/fx/cloud1.webp';
const SECOND = '/fx/cloud2.webp';

/** 처음 떠 있는 자리. 단체사진에도 쓴다 */
export const PHONE_CLOUDS: Cloud[] = [
  { image: FIRST, width: 33, left: 14, top: 3.4, seconds: 95 },
  { image: SECOND, width: 23, left: 62, photoLeft: 76, top: 8, seconds: 130 },
  { image: FIRST, width: 16, left: 58, top: 1.6, seconds: 160 },
];

/** left는 화면 너비 대비 %. 나무 꼭대기에 닿지 않게 위쪽에만 둔다 */
export const PC_CLOUDS: Cloud[] = [
  { image: FIRST, width: 33, left: 6, top: 1.2, seconds: 260 },
  { image: SECOND, width: 23, left: 23, top: 3, seconds: 320 },
  { image: FIRST, width: 16, left: 38, top: 0.5, seconds: 380 },
  { image: FIRST, width: 33, left: 54, top: 1, seconds: 260 },
  { image: SECOND, width: 23, left: 71, top: 2.6, seconds: 320 },
  { image: FIRST, width: 16, left: 88, top: 0.7, seconds: 380 },
];

export const NIGHT_CLOUD = 0.16;
