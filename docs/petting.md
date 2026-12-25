# 양 쓰다듬기

들판의 양을 좌우로 문지르면 반응한다. 귀여우라고 있는 기능이라 **양의 상태와 `clean_on`은 바뀌지 않고, 서버에 요청도 보내지 않는다.**

## 누르기와 문지르기
- 좌우로 10px 넘게 움직이면 쓰다듬기, 그보다 적으면 누르기
- 누르면 폴짝 뛴다. 삐진 양은 "흥". 씻길 수 있는 양이면 이어서 씻겨주기로 가고, 씻길 수 없으면 말풍선만 띄운다
- 쓰다듬고 손을 뗐을 때 누르기가 함께 실행되면 안 된다
- 양에 `touch-action: pan-y`를 줘서 위아래로 밀면 스크롤되게 한다
- Pointer Events와 `setPointerCapture`를 쓴다. `pointercancel`도 손을 뗀 것으로 본다
- 내 양, 친구 양 모두 쓰다듬을 수 있다
- 쓰다듬기는 장식이라 키보드로는 누르기만 된다

## 그림
`/sheep/pet_{상태}.webp` 한 장에 512px 3컷이 가로로 있다.

| 컷 | 뽀송, 먼지, 꼬질, 털 깎음 | 삐짐 |
|---|---|---|
| 1 | 손이 양 얼굴의 오른쪽에 있을 때 | 가만히 |
| 2 | 손이 왼쪽에 있을 때 | 귀 까딱 |
| 3 | 귀 파닥 | 고개를 살짝 |

- 얼굴 가운데는 이미지 너비의 38% 지점이다
- 모자는 고개를 따라 기울어야 해서 `/items/pet/hat_{상태}_{색}.webp`(같은 3컷)로 바꿔 끼운다
- 목도리와 양말은 평소 그림을 그대로 쓴다
- 목욕 중인 양은 쓰다듬을 수 없다

## 반응
| 상태 | 처음 | 오래 문지르면 | 날리는 것 |
|---|---|---|---|
| 뽀송 | 메에~ | 계속해줘 | `/fx/wool.webp` |
| 먼지 | 거기 거기 | 먼지 좀 털렸나? | `/fx/dust.webp` |
| 꼬질 | ...좋다 | 씻겨주면 더 좋고 | `/fx/dust.webp`, 네 번에 한 번 `/fx/fly.webp` |
| 털 깎음 | 시원해 | 간지러워 | 없음 |
| 삐짐 | 흥 | ...조금만 더 | 없음 |

- "오래"는 1.8초, 삐짐만 3초. 그때부터 0.26초마다 3컷(귀 파닥)과 번갈아 보여준다
- 삐진 양은 3초 전까지 1컷에 머문다
- 55px 문지를 때마다 하나씩 날린다. 화면에 최대 12개
- 손을 떼면 0.7초 뒤 원래대로 돌아온다
- 문지르는 동안 양 몸통: 1컷 `rotate(1.6deg) scale(1.03,.98)`, 2컷 `rotate(-1.6deg) scale(1.03,.98)`, `transition .18s`
- 움직임 줄이기 설정을 켠 사람에게는 표정과 말풍선만 바뀌고, 날리는 것과 몸통 기울이기는 없다

## CSS
```css
.pet { background-size: 300% 100%; } /* 1, 2, 3컷 = background-position-x 0%, 50%, 100% */
@keyframes up {
  from { transform: translate(-50%, -50%) scale(.4) rotate(-20deg); opacity: 1; }
  70%  { opacity: 1; }
  to   { transform: translate(calc(-50% + var(--dx)), -110px) scale(1) rotate(30deg); opacity: 0; }
} /* 털, 먼지: 1.1s, 크기 18~32px, --dx는 -45~45px */
@keyframes buzz {
  from { transform: translate(-50%, -50%); }
  25%  { transform: translate(20px, -60px); }
  50%  { transform: translate(-50px, -90px); }
  75%  { transform: translate(30px, -150px); }
  to   { transform: translate(calc(var(--dx) * 3), -260px); opacity: 0; }
} /* 파리: 1.8s, 크기 30px */
```
