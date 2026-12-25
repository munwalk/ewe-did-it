# 우리 양떼 기획서

규칙, DB, API는 이 문서에 있다. 화면, 손동작, 움직임은 아래 문서를 따른다. 서로 다르면 아래 문서가 맞다.
- `docs/screens.md` 화면과 자리, `docs/roaming.md` 돌아다니기, `docs/petting.md` 쓰다듬기, `docs/badges.md` 배지
- `docs/extra.md` 처음, 빈 화면, 문제가 생겼을 때 (`screens.md`보다 우선)
- `docs/lines.json` 양이 하는 말, `docs/BUILD.md` 만드는 순서

## 흐름
1. 방을 만들면 링크가 나온다. 단톡방에 공유한다
2. 링크로 들어와 닉네임과 목표를 적으면 들판에 내 양이 생긴다
3. 매일 "오늘 했어요"를 누르면 양이 뽀송해진다
4. 안 누르면 점점 꼬질꼬질해진다. 방 사람 모두에게 보인다
5. 친구가 내 양을 씻겨줄 수 있고, 다음에 접속하면 누가 씻겨줬는지 뜬다
6. 인증 7번마다 털을 깎아 양털을 얻고, 목도리, 모자, 양말을 떠서 입히거나 친구에게 선물한다

## 규칙

### 양 상태
`빠진 날 = 오늘 - clean_on - 1` (한국 날짜, 일 단위)

| 빠진 날 | 상태 | 이미지 |
|---|---|---|
| 0 이하 | 뽀송 | fluffy |
| 1~2 | 먼지 | dusty |
| 3~6 | 꼬질 | dirty |
| 7 이상 | 삐짐 | sulky |

- 입장한 날의 `clean_on`은 오늘이다
- 인증하면 `clean_on = 오늘`. 같은 날 다시 눌러도 결과는 같다
- 목표는 매일 하는 것만 받는다. 1~7자

### 씻겨주기
한 단계만 깨끗해진다.

| 지금 상태 | 씻긴 뒤 | clean_on |
|---|---|---|
| 삐짐 | 꼬질 | 오늘 - 4일 |
| 꼬질 | 먼지 | 오늘 - 2일 |
| 먼지 | 뽀송 | 오늘 - 1일 |

- 한 번 씻겨주면 주인이 다시 인증할 때까지 누구도 못 씻긴다. 마지막 인증일 뒤에 씻긴 기록이 있으면 거절한다. 인증한 적이 없으면 입장한 날부터 본다
- 이 확인은 양 행을 잠근 뒤에 한다. 하루 한 번 유니크 제약도 그대로 둔다
- 자기 양, 뽀송한 양, 털 깎은 날의 양, 다른 방의 양은 씻길 수 없다
- 기록 추가와 `clean_on` 변경은 한 트랜잭션으로 한다
- 씻겨줘도 인증한 것으로 치지 않는다
- 더러운 내 양을 욕조에 넣으면 "오늘 할 일 했어?"를 묻는다. "했어!"를 누르면 씻기기가 아니라 인증 API를 부른다. 성공하면 욕탕이 열리고, 중간에 그만둬도 인증은 된 거라 뽀송하다

### 털 깎기
- 인증 7번마다 한 번 깎을 수 있다. 연속이 아니어도 된다
- 인증 1번에 1칸이 차고, 7칸이면 깎는다. 안 해도 칸은 줄지 않는다
- 응답에 `fur = 전체 인증 수 - 깎은 수 * 7`을 넣는다. 화면에는 최대 7칸으로 보여준다
- 깎을 수 있는 횟수 = `floor(전체 인증 수 / 7) - 지금까지 깎은 수`
- 뽀송할 때만, 하루 한 번. 깎으면 양털 한 뭉치. 못 깎고 지나간 칸은 계속 쌓인다
- 깎은 날은 상태와 상관없이 `shorn` 이미지를 보여준다. 다음 날부터는 원래 계산대로

### 뜨개
| 아이템 | 양털 |
|---|---|
| 목도리 `scarf` | 1뭉치 |
| 모자 `hat` | 2뭉치 |
| 양말 `socks` | 3뭉치 |

- 색은 남색 `navy`, 겨자 `mustard`, 초록 `green`
- 남은 양털 = 깎은 수 - 내가 뜬 아이템의 양털 합. 따로 저장하지 않는다
- 뜬 직후에는 옷장에 들어간다. 입힐지 선물할지는 그다음에 고른다
- 종류마다 하나씩만 입을 수 있다. 셋을 함께 입을 수 있다
- 이미 입은 종류를 새로 입으면 바꿔 입고, 벗은 것은 옷장으로 간다
- 같은 방 친구에게만 선물할 수 있다
- 내가 떴고 아직 안 준 것만 선물할 수 있다. 받은 것은 다시 넘길 수 없다
- 받은 사람이 그 종류를 안 입고 있으면 바로 입혀준다. 이미 입고 있으면 옷장에만 넣는다
- 선물을 받으면 씻김 소식처럼 다음에 접속할 때 알려준다
- 선물에는 "지은이가 떠줌"처럼 뜬 사람 이름이 계속 보인다
- 뽑기, 등급, 결제는 만들지 않는다

### 메달
- 횟수에서 계산하고 따로 저장하지 않는다. 기준과 세는 법은 `docs/badges.md`
- 축하는 한 번만 보여준다. 어디까지 봤는지만 `medals_seen`에 저장한다

### 이름과 목표 바꾸기
- 설정에서 언제든 바꿀 수 있다. 글자 수와 이름이 겹치면 안 되는 규칙은 입장할 때와 같다
- 인증 기록, 털 칸, 양털, 옷은 그대로 유지된다
- 바꾼 이름과 목표는 바로 보인다. 오늘 이미 인증했으면 인증은 유지되고, 새 목표는 내일부터 인증한다

### 방
- 최대 5명. 다 찬 방의 링크를 열면 이름을 적기 전에 바로 꽉 찼다고 알려준다
- 닉네임 1~10자, 방 이름 1~15자
- 방 코드는 추측하기 어려운 10자 이상의 무작위 문자열

### 로그인 없이 구분하기
- 입장하면 무작위 토큰을 만들어 httpOnly 쿠키에 넣는다. DB에는 해시만 저장한다
- 방마다 쿠키가 따로 있다. 한 사람이 여러 방에 들어갈 수 있다
- 입장 직후와 설정에서 "내 양 되찾기 링크"를 복사할 수 있다: `/r/{code}#key={token}`
  카카오톡 안에서 연 브라우저와 크롬, 사파리는 쿠키를 공유하지 않기 때문에 꼭 필요하다
- 이 링크를 가진 사람은 그 양의 주인이 된다고 안내한다

## DB
- `rooms` id, code(유니크), name, created_at
- `sheep` id, room_id, nickname, goal, token_hash(유니크), clean_on(date), medals_seen(jsonb), created_at
  - (room_id, nickname) 유니크
- `checkins` id, sheep_id, done_on(date), bathed, created_at
  - (sheep_id, done_on) 유니크
- `washes` id, sheep_id, washer_id, washed_on(date), seen_at, created_at
  - (sheep_id, washed_on) 유니크
- `shears` id, sheep_id, sheared_on(date), created_at
  - (sheep_id, sheared_on) 유니크
- `knits` id, maker_id, owner_id, kind, color, worn, gifted_at, seen_at, created_at
  - `worn = true`인 것만 (owner_id, kind) 유니크 (부분 유니크 인덱스)
- `plays` id, sheep_id, kind(`pet`, `shake`), done_on(date), created_at
  - (sheep_id, kind, done_on) 유니크

털 깎기와 뜨기는 내 양 행을 `FOR NO KEY UPDATE`로 잠근 뒤 남은 수를 계산한다.
선물하기는 받을 양, 입기는 내 양을 먼저 잠그고 그다음 아이템 행을 잠근 뒤 주인을 확인한다. 늘 양 먼저, 아이템 나중이다.

## API
모든 주소 앞에 `/api`가 붙는다. 화면과 API는 같은 도메인에 올린다.

| 요청 | 하는 일 |
|---|---|
| `POST /api/rooms` | 방 만들기 |
| `GET /api/rooms/:code` | 방, 양 전체, 내 정보. 자세한 건 아래 "방 보기" |
| `POST /api/rooms/:code/sheep` | 입장. 토큰을 한 번만 돌려준다. 이미 내 양이 있으면 `ALREADY_JOINED` |
| `PATCH /api/rooms/:code/me` | 이름과 목표 바꾸기 (`nickname`, `goal`). 보낸 것만 바꾼다. 이름이 겹치면 `NICKNAME_TAKEN` |
| `POST /api/rooms/:code/me/checkin` | 오늘 했어요. 욕조에 넣고 "했어!"를 눌렀으면 `bath: true` |
| `POST /api/rooms/:code/me/recovery` | 되찾기 링크에 넣을 내 토큰 |
| `POST /api/rooms/:code/sheep/:id/wash` | 씻겨주기 |
| `GET /api/rooms/:code/me/news` | 소식. 씻겨준 것과 선물을 최근 순으로 20개 |
| `POST /api/rooms/:code/me/news/seen` | 소식 읽음 처리 (본 소식의 `ids`) |
| `POST /api/rooms/:code/recover` | 토큰으로 쿠키 되살리기 (`token`, `replace`) |
| `POST /api/rooms/:code/me/shear` | 털 깎기 |
| `GET /api/rooms/:code/me/closet` | 남은 양털, 깎은 수, 털 칸, 내 아이템 |
| `POST /api/rooms/:code/me/knits` | 뜨기 (kind, color) |
| `POST /api/rooms/:code/me/knits/:id/gift` | 선물하기 (받을 양 id) |
| `PUT /api/rooms/:code/me/knits/:id/worn` | 입기, 벗기 |
| `GET /api/rooms/:code/me/badges` | 배지마다 횟수, 기준 셋, 받은 단계 |
| `POST /api/rooms/:code/me/badges/seen` | 축하를 본 메달 (`tiers`, 키마다 본 단계) |
| `POST /api/rooms/:code/me/plays` | 쓰다듬기, 흔들기 (`kind`). 오늘 이미 했어도 성공 |

- 털 깎기, 선물하기, 입기는 바뀐 옷장을 돌려준다. 뜨기는 새 아이템 `id`와 옷장(`closet`)
- 거절하는 이유: `NOT_FLUFFY`, `NOT_ENOUGH_FUR`, `ALREADY_SHEARED`, `NOT_ENOUGH_WOOL`, `KNIT_NOT_FOUND`, `CANNOT_GIFT`

### 방 보기
- 쿠키가 없어도 볼 수 있다. 이때 `me`는 `null`이고 `canWash`는 모두 `false`다
- 상태는 서버에서 계산해서 준다. 털 깎은 날은 `shorn`
- 양마다: 상태, 내가 지금 씻길 수 있는지(`canWash`), 오늘 인증했는지(`checkedInToday`), 입은 옷(`wearing`: kind, color)
- `me`: 내 양 id, 오늘 인증했는지, 털이 자란 칸(`fur`), 안 본 소식 수(`unseenNews`), 받은 메달 수(`medals`), 아직 축하를 안 본 메달(`newMedals`), 축하를 한 번도 안 봤는지(`firstMedals`)
- 옷을 누가 떴는지는 옷장에서만 보여준다

### 쿠키
- 방마다 따로. httpOnly, SameSite=Lax, 배포 환경에서만 Secure
- 유효기간은 1년. `GET /api/rooms/:code`로 들어올 때마다 다시 1년으로 늘린다
- 토큰은 입장 응답과 `me/recovery` 응답에만 있다. `me/recovery`는 내 쿠키에 있는 값을 그대로 돌려줄 뿐 저장하지 않는다. 다른 응답과 로그에는 토큰도 해시도 남기지 않는다

### 되찾기
- 그 방에 이미 다른 양의 유효한 쿠키가 있으면 `HAS_OTHER_SHEEP`으로 거절한다. `replace: true`를 보내면 바꾼다
- 같은 양이면 그냥 성공한다

### 에러
- `{ code, message }`로 준다. `message`는 화면에 그대로 띄울 한국어 문구다. 예: `ALREADY_WASHED` "이미 씻었어요. 이제 주인 차례예요"
- 글자 수는 앞뒤 공백을 지우고 센다. 이모지도 한 글자다

### 요청 횟수 제한
IP마다 센다. 넘으면 `TOO_MANY_REQUESTS`
- 방 만들기: 1시간에 10번
- 입장: 10분에 30번
- 되찾기: 10분에 20번

## 화면
`docs/screens.md`를 따른다.

링크를 단톡방에 붙였을 때 방 이름과 `web/public/og.jpg`가 미리보기로 뜨게 한다.

### 들판에 양 놓기
- 자리는 `web/public/sheep/sheep.json`의 `slots`(폰)와 `slotsWide`(PC)에 있다. 양들이 **모였을 때**의 자리다
- 첫 번째 자리는 항상 보는 사람의 양이고 나머지는 입장한 순서다. 내 양이 없으면 모두 입장한 순서다
- `y`가 큰 양이 앞에 온다. 양 아래 글자는 모든 양보다 위에 둔다
- `x`, `y`는 양의 발 위치, `size`는 양 이미지의 너비. 가운데 폰 너비 띠 대비 %라 PC에서는 0보다 작거나 100보다 클 수 있다
- 양 이미지 안에서 발의 위치는 `footAnchor`(이미지 대비 %)
- 배경은 비율을 유지한다. 폰 화면이 배경보다 짧으면 하늘을 잘라서 스크롤 없이 보여준다. 너무 짧으면 스크롤한다

### 다시 불러오기
- 화면이 보일 때 30초마다, 다른 앱에 갔다 돌아왔을 때 방 정보를 다시 받는다. 끊겼으면 5초마다 다시 해본다
- 끊긴 동안 "오늘 했어요"는 보내지 않고, 나중에 몰래 보내지도 않는다
- 다 같이 한 날의 축하를 봤는지는 이 기기에만 저장한다 (localStorage, 방마다)

### PC 화면
- 가로가 세로의 1.2배 이상이고 높이가 500px 이상이면 PC용으로 보여준다. 아니면 폰 화면을 가운데에 둔다. 높이 조건은 가로로 눕힌 폰을 빼려고 둔다
- 방 안의 배경은 `meadow_open_wide.webp`, 첫 화면만 `meadow_wide.webp`. 가운데 1/6이 폰 너비 띠다. 폰에서는 내려받지 않는다
- 배경 높이를 화면 높이에 맞추고 가로는 가운데 정렬한다. 스크롤은 없다. 배경보다 화면이 넓으면 배경을 키워서 채운다
- 버튼과 창의 너비는 시안을 따른다

### 아이템 겹치기
- 양 이미지 위에 같은 크기, 같은 위치로 `양 → 양말 → 목도리 → 모자` 순서로 겹친다
- 상태마다 자세가 달라서 `items/{상태}/`에서 맞는 그림을 쓴다
- 욕탕에서는 아이템을 그리지 않는다. 이름은 양 바로 위, 옷 아래에 그려서 목도리를 하면 자연스럽게 가려진다
- 자세한 경로는 `sheep.json`의 `itemPaths`

### 움직임
- 가만히 있을 때 숨쉬기, 깜빡임, 귀 털기는 `docs/motion.css`를 쓴다
- 양을 누르면 폴짝 뛰고 한마디 한다. 삐진 양은 "흥". 씻겨주기는 양을 들어서 욕조에 넣는다
- 인증하면 퐁 부풀며 뽀송해진다
- 움직임 줄이기 설정을 켠 사람에게는 멈춘다

### 디자인
- 모양과 움직임은 `docs/prototype/index.html`(컴퓨터에만 있음)을 따른다. `docs/design/`은 예전 시안이다
- 색: 버튼 #8C2F24, 글자 #1B270B, 씻기기 화면 #24508C
- 글꼴(Google Fonts): 첫 화면 제목만 Gasoek One, 방 이름과 본문은 IBM Plex Sans KR, 이름표 Gaegu

## 안 만드는 것
회원가입, 사진 인증, 푸시 알림, 랜덤 방, 랭킹.
단체 이불도 만들지 않는다.

## 순서
1. 새 화면과 기능은 `docs/BUILD.md`의 단계를 따른다
2. 배포 (AWS 서버 한 대에 Docker로 화면, API, DB)
3. 공유 미리보기
4. 친구 방 2~3개로 베타
