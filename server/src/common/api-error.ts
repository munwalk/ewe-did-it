import { HttpException } from '@nestjs/common';

const API_ERRORS = {
  INVALID_INPUT: [400, '입력한 내용을 다시 봐 주세요'],
  NOT_JOINED: [401, '아직 이 방에 내 양이 없어요'],
  INVALID_TOKEN: [401, '되찾기 링크가 맞지 않아요'],
  NOT_FOUND: [404, '길을 잃었어요'],
  ROOM_NOT_FOUND: [404, '없는 방이에요'],
  SHEEP_NOT_FOUND: [404, '이 방에 없는 양이에요'],
  ROOM_FULL: [409, '다섯 마리가 다 찼어요'],
  NICKNAME_TAKEN: [409, '이미 있는 이름이에요'],
  ALREADY_JOINED: [409, '이 방엔 이미 내 양이 있어요'],
  HAS_OTHER_SHEEP: [409, '이 방에 다른 내 양이 있어요. 바꿀까요?'],
  OWN_SHEEP: [409, '내 양은 친구가 씻겨줘야 해요'],
  ALREADY_FLUFFY: [409, '이미 뽀송해요'],
  ALREADY_WASHED: [409, '이미 씻었어요. 이제 주인 차례예요'],
  TOO_MANY_REQUESTS: [429, '너무 빨라요. 조금 쉬었다 해 주세요'],
  SERVER_ERROR: [500, '앗, 뭔가 엉켰어요. 잠시 뒤에 다시 해 주세요'],
} as const satisfies Record<string, readonly [number, string]>;

export type ApiErrorCode = keyof typeof API_ERRORS;

export class ApiException extends HttpException {
  constructor(code: ApiErrorCode, message: string = API_ERRORS[code][1]) {
    super({ code, message }, API_ERRORS[code][0]);
  }
}
