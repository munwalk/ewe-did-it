import { HttpException } from '@nestjs/common';

const API_ERRORS = {
  INVALID_INPUT: [400, '입력한 내용을 다시 봐 주세요'],
  NOT_JOINED: [401, '아직 이 방에 내 양이 없어요'],
  INVALID_TOKEN: [401, '되찾기 링크가 맞지 않아요'],
  NOT_FOUND: [404, '길을 잃었어요'],
  ROOM_NOT_FOUND: [404, '없는 방이에요'],
  SHEEP_NOT_FOUND: [404, '이 방에 없는 양이에요'],
  SHEEP_LEFT: [409, '이미 떠난 양이에요'],
  RESTING: [409, '쉬고 있는 양이에요. 들판을 다시 열어 주세요'],
  NOT_AWAY: [409, '최근에 온 친구라서 쉬게 할 수 없어요'],
  CANNOT_UNDO: [409, '이제는 취소할 수 없어요'],
  ROOM_FULL: [409, '다섯 마리가 다 찼어요'],
  NICKNAME_TAKEN: [409, '이미 있는 이름이에요'],
  ALREADY_JOINED: [409, '이 방엔 이미 내 양이 있어요'],
  HAS_OTHER_SHEEP: [409, '이 방에 다른 내 양이 있어요. 바꿀까요?'],
  OWN_SHEEP: [409, '내 양은 친구가 씻겨줘야 해요'],
  ALREADY_FLUFFY: [409, '이미 뽀송해요'],
  ALREADY_WASHED: [409, '이미 씻었어요. 이제 주인 차례예요'],
  ALREADY_SHEARED: [409, '오늘은 벌써 깎았어요'],
  NOT_FLUFFY: [409, '뽀송할 때만 깎을 수 있어요'],
  NOT_ENOUGH_FUR: [409, '털이 아직 덜 자랐어요'],
  NOT_ENOUGH_WOOL: [409, '양털이 모자라요'],
  COLOR_LOCKED: [409, '아직 안 열린 색이에요'],
  KNIT_NOT_FOUND: [404, '내 옷장에 없는 옷이에요'],
  NO_ALBUM: [404, '아직 앨범을 볼 수 없어요'],
  CANNOT_GIFT: [409, '선물 받은 옷은 다시 줄 수 없어요'],
  TOO_MANY_REQUESTS: [429, '너무 빨라요. 조금 쉬었다 해 주세요'],
  SERVER_ERROR: [500, '앗, 뭔가 엉켰어요. 잠시 뒤에 다시 해 주세요'],
} as const satisfies Record<string, readonly [number, string]>;

export type ApiErrorCode = keyof typeof API_ERRORS;

export class ApiException extends HttpException {
  /** more는 화면이 더 자세히 알려줄 때 쓰는 것. code, message 옆에 붙는다 */
  constructor(
    code: ApiErrorCode,
    message: string = API_ERRORS[code][1],
    more: object = {},
  ) {
    super({ code, message, ...more }, API_ERRORS[code][0]);
  }
}
