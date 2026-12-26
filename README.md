<div align="center">

<a href="docs/readme/intro.mp4"><img src="docs/readme/banner.webp" width="840" alt="눈 덮인 들판에 양 다섯 마리가 서 있는 우리 양떼 소개 화면. 누르면 소개 영상이 열려요"></a>

<br>

**친구들과 새해 목표를 하나씩 걸어요. 안 지키면 내 양만 꼬질꼬질해져요.**

[**양 키우러 가기**](https://ewe-did-it.onrender.com) · [소개 영상](docs/readme/intro.mp4) · [기획서](docs/SPEC.md)

![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![NestJS](https://img.shields.io/badge/NestJS_12-E0234E?logo=nestjs&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_7-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_17-4169E1?logo=postgresql&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript_6-3178C6?logo=typescript&logoColor=white)

</div>

> 무료 서버라서 15분 동안 아무도 안 오면 잠들어요. 첫 화면이 1분쯤 늦게 떠도 양들은 잘 있어요.

## 왜 양인가요

새해 목표는 혼자 세우면 혼자 조용히 포기하게 됩니다. 그래서 포기한 게 **티가 나게** 만들었어요.

벌금도 순위도 없습니다. 그냥 친구들이 다 보는 들판에서 내 양만 더러워져요.

<img src="docs/readme/states.webp" alt="밀린 날에 따라 뽀송, 먼지, 꼬질, 삐짐으로 변하는 양">

## 이렇게 놀아요

<table>
<tr>
<td width="50%" valign="top"><img src="docs/readme/dirty.webp" alt="날이 지날수록 양이 더러워지다가 등을 돌리는 모습"><br><b>안 지키면 꼬질꼬질</b><br>하루만 밀려도 먼지가 묻고, 일주일이면 삐져서 등을 돌려요.</td>
<td width="50%" valign="top"><img src="docs/readme/wash.webp" alt="더러운 양을 욕조에 넣고 문질러 씻기는 모습"><br><b>친구가 씻겨줘요</b><br>양을 들어 욕조에 넣고 문질러요. 누가 씻겨줬는지는 나중에 알려줘요.</td>
</tr>
<tr>
<td valign="top"><img src="docs/readme/knit.webp" alt="양이 여러 가지 옷을 입고 무지개 목도리를 받는 모습"><br><b>털로 옷을 떠요</b><br>일곱 번 지키면 털을 한 번 깎아요. 목도리, 모자, 양말을 떠서 입거나 선물해요. 가끔 무지개색이 나와요.</td>
<td valign="top"><img src="docs/readme/seasons.webp" alt="봄, 여름, 가을, 겨울과 밤으로 바뀌는 들판"><br><b>들판에도 시간이 흘러요</b><br>달이 바뀌면 계절이 바뀌고, 밤에는 할 일을 했거나 쉬는 날인 깨끗한 양만 잠들어요.</td>
</tr>
<tr>
<td valign="top"><img src="docs/readme/photo.webp" alt="밤 들판에서 찍은 단체사진. 도요의 양만 꼬질하다"><br><b>지금 모습 그대로 찰칵</b><br>꼬질하면 꼬질한 채로 찍혀요. 한 명만 안 했으면 "도요만 빼고 다 했다"라고 적혀요.</td>
<td valign="top"><img src="docs/readme/album.webp" alt="달력에 도장이 찍히고 12월 앨범이 펼쳐지는 모습"><br><b>도장이 모이면 앨범</b><br>한 날마다 양 도장이 찍혀요. 12월엔 며칠 했는지, 누가 제일 많이 씻겨줬는지 돌아봐요.</td>
</tr>
</table>

<img src="docs/readme/screens.webp" alt="밤 들판, 뜨개방, 배경 고르기, 도장 달력, 12월 앨범 화면">

- **가입 없이 링크 하나로.** 방을 만들고 단톡방에 링크만 보내면 끝이에요. 한 방에 다섯 명까지 들어와요.
- **요일 고르기.** 매일이 부담스러우면 하는 요일만 정해요. 뽀송한 양은 쉬는 날에 안 해도 그대로예요.
- **메달 24개.** 씻겨주기, 선물하기, 쓰다듬기까지 여덟 가지를 동, 은, 금으로 모아요.

## 어떻게 만들었나요

```mermaid
flowchart LR
  A["폰 · PC 브라우저"] -->|"화면, API"| B["Render 무료 서버<br/>NestJS + React 빌드"]
  B -->|"Prisma"| C[("Neon<br/>PostgreSQL")]
  D["main에 푸시"] -->|"빌드 → 마이그레이션 → 배포"| B
```

서버 한 대가 화면과 API를 같이 줍니다. 도메인이 하나라 쿠키가 단순하고, 한 달 비용은 0원이에요.

### 신경 쓴 것

**양의 상태를 저장하지 않아요.**
밤 12시마다 양을 더럽히는 배치 작업이 없습니다. 다음에 해야 하는 날(`due_on`)만 저장하고, 볼 때마다 `오늘 - due_on`으로 계산해요. 서버가 잠들어 있어도 상태가 틀리지 않습니다. 양털, 메달, 열린 색도 기록에서 계산해요.

**둘이 동시에 씻겨도 한 번만 씻겨요.**
양 행을 `FOR NO KEY UPDATE`로 잠근 다음에 상태를 읽습니다. `FOR UPDATE`를 쓰면 외래 키가 거는 잠금과 부딪혀 데드락이 날 수 있어서 피했어요. 늦은 사람에게는 누가 먼저 씻겼는지 알려줘요.

**하루 한 번은 DB가 지켜요.**
인증, 씻기기, 털 깎기는 `(양, 날짜)` 유니크 제약으로 막습니다. 버튼을 두 번 누르거나 창을 두 개 열어도 한 번만 남아요.

**로그인 없이도 내 양이에요.**
입장할 때 만든 무작위 토큰을 `httpOnly` 쿠키에 넣고, DB에는 해시만 저장합니다. 로그에 섞여 나가지 않게 가리고, 다른 폰에서는 되찾기 링크로 이어서 키워요.

**날짜는 전부 서울 기준이에요.**
폰 시계를 믿지 않습니다. 계산하는 함수는 오늘 날짜를 인자로 받아서 자정, 월말, 쉬는 요일을 그대로 테스트할 수 있어요.

<details>
<summary><b>DB 구조</b></summary>

<br>

```mermaid
erDiagram
  rooms ||--o{ sheep : "최대 5마리"
  sheep ||--o{ checkins : "하루 한 번"
  sheep ||--o{ washes : "하루 한 번"
  sheep ||--o{ shears : "하루 한 번"
  sheep ||--o{ knits : "만든 사람, 가진 사람"
  sheep ||--o{ plays : "쓰다듬기, 흔들기"
  rooms {
    string code UK
    string name
  }
  sheep {
    string nickname
    string goal
    int days "하는 요일 비트마스크"
    date due_on "다음에 해야 하는 날"
    string token_hash UK
  }
  checkins {
    date done_on
    date prev_due_on "취소할 때 되돌릴 값"
  }
  knits {
    enum kind
    enum color
    enum pattern
    enum accent
    boolean worn "종류마다 하나만"
  }
```

</details>

### 테스트

| | 확인하는 것 |
|---|---|
| 서버 단위 | 상태 계산, 씻기기, 요일, 무지개 규칙 |
| DB | 진짜 PostgreSQL에서 동시에 씻기기, 뜨기, 입장하기 |
| 화면 단위 | 양이 겹치지 않고 돌아다니는지, 말과 옷 규칙 |
| 브라우저 | 방 만들기부터 선물까지 실제로 눌러보기 |

들판은 화면을 띄우지 않고 20분 분량을 돌려봐요. 양이 자주 겹치거나 화면 밖으로 나가면 테스트가 실패합니다.

## 내 컴퓨터에서 돌려보기

Node 24와 Docker가 필요해요.

```bash
docker compose up -d --wait

cd server
cp .env.example .env
npm ci
npx prisma migrate deploy
npm run start:dev
```

새 터미널에서

```bash
cd web
npm ci
npm run dev
```

http://localhost:5173 을 열면 됩니다.

<details>
<summary><b>테스트 돌리기</b></summary>

<br>

```bash
# server
npm test
npm run test:db

# web
npm test
npm run test:e2e   # 크롬이 필요해요
```

DB 테스트는 이름이 `_test`로 끝나는 DB에서만 돌아갑니다.

</details>

## 폴더

```
server/   NestJS, Prisma
web/      React, Vite
docs/     기획서와 화면 규칙
```

| 문서 | 내용 |
|---|---|
| [SPEC](docs/SPEC.md) | 규칙, DB, API |
| [screens](docs/screens.md) | 화면과 손동작 |
| [roaming](docs/roaming.md) | 양이 돌아다니는 법 |
| [knit-looks](docs/knit-looks.md) | 뜨개 옷의 색과 무늬 |
| [season-photo](docs/season-photo.md) | 계절, 밤, 단체사진, 앨범 |

## 만든 사람

[@munwalk](https://github.com/munwalk) · 기획, 그림, 코드는 Claude와 함께 만들었어요.

<div align="center">
<br>
<b>올해는 같이 해보자. 메에~</b>
</div>
