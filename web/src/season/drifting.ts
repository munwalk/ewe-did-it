import type { Amount, LookKey } from './backdrops';
import type { Season } from './sky';

/** 폭 390px 기준 개수. 겨울은 두 배, PC는 폭에 맞춰 늘리되 세 배까지 */
export const COUNT: Record<Amount, number> = { none: 0, some: 9, more: 16 };
/** 여름 개수: [나비, 민들레 씨, 반딧불이] */
export const SUMMER: Record<Amount, [number, number, number]> = {
  none: [0, 0, 0],
  some: [1, 5, 14],
  more: [2, 10, 26],
};

const COLORS: Record<Exclude<Season, 'summer'>, (look: LookKey) => string[]> = {
  spring: () => ['#f9c4d2', '#fbdde5', '#f4a9bf'],
  autumn: (look) =>
    ({
      a: ['#d9553a', '#e8923a', '#efc04a'],
      b: ['#c8433a', '#de6a45', '#b5383a'],
      c: ['#f3cf4f', '#e9b93a', '#f8df80'],
      d: ['#b9683c', '#d39550', '#9a5238'],
    })[look],
  winter: () => ['#ffffff'],
};

const BUTTERFLY = '/fx/butterfly.webp';
/** 가로 7컷의 날개 각도. 날개를 내린 것부터 접은 것까지. 세로는 세 가지 색 */
const WING_ANGLES = [-18, 2, 22, 42, 60, 76, 88];
/** 한 컷을 그리는 크기(px) */
const FLY_SIZE = 40;

export interface Spot {
  x: number;
  y: number;
}

/** 나비가 앉을 양 머리의 자리(px). 서 있는 양이 없으면 null */
export type Perch = () => Spot | null;

export interface FallingOptions {
  /** 양 뒤에 그리는 캔버스 */
  back: HTMLCanvasElement;
  /** 양 앞에 그리는 캔버스 */
  front: HTMLCanvasElement;
  season: Season;
  look: LookKey;
  amount: Amount;
  isNight: () => boolean;
  perch?: Perch;
  /** 나비가 앉았을 때 */
  onSit?: () => void;
}

type Pen = CanvasRenderingContext2D;
/** 한 번 그릴 때 쓰는 것. d는 지난 시간(초), W와 H는 화면 크기(px) */
interface Frame {
  pens: Pen[];
  d: number;
  W: number;
  H: number;
}

const between = (a: number, b: number) => a + Math.random() * (b - a);

/** 캔버스를 화면 크기에 맞추고 매번 다시 그린다. 멈추는 함수를 돌려준다 */
function run(
  { back, front }: FallingOptions,
  start: (W: number, H: number) => (frame: Frame) => void,
) {
  const layers = [back, front];
  const pens = layers.flatMap((canvas) => canvas.getContext('2d') ?? []);
  // 캔버스를 못 쓰는 브라우저에서는 날리지 않는다
  if (pens.length < layers.length) return () => {};
  let W = 0;
  let H = 0;
  const fit = () => {
    const ratio = Math.min(2, devicePixelRatio || 1);
    W = back.clientWidth;
    H = back.clientHeight;
    layers.forEach((canvas, i) => {
      canvas.width = W * ratio;
      canvas.height = H * ratio;
      pens[i].setTransform(ratio, 0, 0, ratio, 0, 0);
    });
  };
  const observer = new ResizeObserver(fit);
  observer.observe(back);
  fit();
  const paint = start(W, H);
  let last = performance.now();
  let frame = 0;
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    const d = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    pens.forEach((pen) => pen.clearRect(0, 0, W, H));
    paint({ pens, d, W, H });
  };
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    pens.forEach((pen) => pen.clearRect(0, 0, W, H));
  };
}

/** 날리는 꽃잎, 낙엽, 눈과 여름의 나비, 민들레 씨, 반딧불이 */
export function startFalling(options: FallingOptions): () => void {
  if (options.amount === 'none') return () => {};
  return options.season === 'summer'
    ? startSummer(options)
    : startBits(options, options.season);
}

// ---------- 나비 ----------

export interface Butterfly extends Spot {
  vx: number;
  vy: number;
  to: Spot;
  /** 그림에서 몇 번째 색인지 */
  row: number;
  beat: number;
  glide: number;
  wing: number;
  face: number;
  /** 앉아 있을 남은 시간(초) */
  sit: number;
  /** 앉으러 가기까지 남은 시간(초) */
  wait: number;
  drift: number;
  lift: number;
}

const flySpot = (W: number, H: number): Spot => ({
  x: between(0.1, 0.9) * W,
  y: between(0.34, 0.86) * H,
});

/** 처음에는 화면 밖에서 날아 들어온다 */
export const makeButterfly = (i: number, W: number, H: number): Butterfly => ({
  x: i % 2 ? W + 30 : -30,
  y: between(0.35, 0.7) * H,
  vx: 0,
  vy: 0,
  to: flySpot(W, H),
  row: (i + 1) % 3,
  beat: between(0, 6),
  glide: 0,
  wing: 40,
  face: 1,
  sit: 0,
  wait: between(5, 9),
  drift: between(0, 9),
  lift: 0,
});

/** d초만큼 난다. perch가 없는 나비는 앉지 않는다. 막 앉았으면 true */
export function flyButterfly(
  one: Butterfly,
  d: number,
  W: number,
  H: number,
  perch?: Perch,
): boolean {
  one.wait -= d;
  one.drift += d;
  if (one.sit > 0) {
    const head = perch?.();
    one.sit -= d;
    if (head && one.sit > 0) {
      one.x += (head.x - one.x) * Math.min(1, d * 12);
      one.y += (head.y - one.y) * Math.min(1, d * 12);
      one.vx = one.vy = 0;
      one.lift = 0;
      // 앉으면 날개를 접고 있다가 천천히 한 번씩 폈다 접는다
      const breath = Math.sin(one.drift * 1.5);
      const rest = breath > 0.2 ? 84 - 52 * ((breath - 0.2) / 0.8) : 84;
      one.wing += (rest - one.wing) * Math.min(1, d * 7);
      return false;
    }
    one.sit = 0; // 양이 움직이거나 시간이 되면 날아간다
    one.to = flySpot(W, H);
    one.wait = between(12, 20);
    one.vy = -70;
    one.glide = 0;
  }
  const head = one.wait <= 0 ? (perch?.() ?? null) : null;
  const to = head ?? one.to;
  const dx = to.x - one.x,
    dy = to.y - one.y,
    far = Math.hypot(dx, dy) || 1;
  if (head && far < 4) {
    one.sit = between(4, 7);
    return true;
  }
  if (!head && far < 24) one.to = flySpot(W, H);
  // 곧장 가지 않고 이리저리 흔들리며 간다. 앉을 때는 점점 느려지고 덜 흔들린다
  const near = head ? Math.min(1, far / 90) : 1;
  const speed = 14 + 34 * near;
  const wander = near * 46;
  const wantX =
    (dx / far) * speed +
    Math.sin(one.drift * 1.9) * wander * 0.6 +
    Math.sin(one.drift * 4.3 + 1) * wander * 0.5;
  const wantY =
    (dy / far) * speed +
    Math.sin(one.drift * 2.7 + 2) * wander * 0.6 +
    Math.sin(one.drift * 5.9) * wander * 0.45;
  one.vx += (wantX - one.vx) * Math.min(1, d * 4);
  one.vy += (wantY - one.vy) * Math.min(1, d * 5);
  // 몇 번 팔락이고 잠깐 미끄러진다. 미끄러질 때는 날개를 펴고 살짝 내려간다
  one.glide -= d;
  if (one.glide < -between(0.7, 2.2) && near === 1)
    one.glide = between(0.18, 0.42);
  if (one.glide > 0) {
    one.wing += (24 - one.wing) * Math.min(1, d * 14);
    one.vy += 34 * d;
    one.lift += (0 - one.lift) * Math.min(1, d * 6);
  } else {
    one.beat += d * (40 + 7 * Math.sin(one.drift * 3.1));
    one.wing = 33 + 51 * Math.sin(one.beat);
    // 날개를 내려칠 때 몸이 톡 떠오른다
    one.lift = 2.4 * Math.sin(one.beat + 1.4) * near;
  }
  one.x += one.vx * d;
  one.y += one.vy * d;
  if (Math.abs(one.vx) > 7)
    one.face += (Math.sign(one.vx) - one.face) * Math.min(1, d * 9);
  return false;
}

function drawButterfly(pen: Pen, sheet: HTMLImageElement, one: Butterfly) {
  if (!sheet.complete || !sheet.naturalWidth) return;
  let cell = 0;
  WING_ANGLES.forEach((angle, i) => {
    if (Math.abs(angle - one.wing) < Math.abs(WING_ANGLES[cell] - one.wing))
      cell = i;
  });
  const size = FLY_SIZE;
  const cut = sheet.naturalWidth / WING_ANGLES.length;
  if (!one.sit) {
    pen.fillStyle = 'rgb(40 60 20 / 13%)'; // 풀밭에 비친 그림자
    pen.beginPath();
    pen.ellipse(one.x + 7, one.y + 40, 8, 2.6, 0, 0, 7);
    pen.fill();
  }
  pen.save();
  pen.translate(one.x, one.y + one.lift);
  pen.scale(
    Math.abs(one.face) < 0.3 ? 0.3 * (Math.sign(one.face) || 1) : one.face,
    1,
  );
  if (!one.sit) pen.rotate(Math.max(-0.45, Math.min(0.4, one.vy / 130)));
  // 몸의 발끝(47%, 54%)이 (x, y)에 온다
  pen.drawImage(
    sheet,
    cell * cut,
    one.row * cut,
    cut,
    cut,
    -size * 0.47,
    -size * 0.54,
    size,
    size,
  );
  pen.restore();
}

function drawSeed(
  pen: Pen,
  { x, y }: Spot,
  z: number,
  tilt: number,
  fade: number,
) {
  pen.save();
  pen.globalAlpha = fade * 0.9;
  pen.translate(x, y);
  pen.rotate(tilt);
  pen.scale(z, z);
  pen.strokeStyle = '#ffffff';
  pen.lineWidth = 0.75;
  pen.beginPath();
  for (let i = -3; i <= 3; i++) {
    pen.moveTo(0, 0);
    pen.lineTo(Math.sin(i * 0.38) * 5.6, -Math.cos(i * 0.38) * 5.6);
  }
  pen.stroke();
  pen.strokeStyle = '#a98f62';
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.lineTo(0, 6.5);
  pen.stroke();
  pen.restore();
}

function startSummer(options: FallingOptions) {
  const { amount, isNight, perch, onSit } = options;
  const sheet = new Image();
  sheet.src = BUTTERFLY;
  return run(options, (startW, startH) => {
    const wide = Math.min(3, Math.max(1, startW / 390));
    const [flies, seedCount, glowCount] = SUMMER[amount];
    const butterflies = Array.from(
      { length: Math.round(flies * Math.min(2, wide)) },
      (_, i) => makeButterfly(i, startW, startH),
    );
    const seeds = Array.from({ length: Math.round(seedCount * wide) }, () => ({
      x: between(0, 1),
      y: between(0.2, 0.95),
      z: between(0.7, 1.2),
      sway: between(0, 6.3),
      pace: between(0.4, 0.9),
    }));
    const glows = Array.from({ length: Math.round(glowCount * wide) }, () => ({
      x: between(0, 1),
      y: between(0.4, 0.93),
      a: between(0, 6.3),
      b: between(0, 6.3),
      beat: between(0.7, 1.5),
      z: between(0.7, 1.25),
    }));
    let time = 0;
    return ({ pens, d, W, H }) => {
      time += d;
      if (isNight()) {
        for (const glow of glows) {
          glow.a += d * 0.35;
          glow.b += d * 0.27;
          const x =
            glow.x * W + Math.sin(glow.a) * 34 + Math.sin(glow.b * 2.1) * 10;
          const y = glow.y * H + Math.cos(glow.b) * 24;
          const light =
            0.12 + 0.88 * Math.max(0, Math.sin(time * glow.beat + glow.a * 3));
          const pen = pens[glow.z > 1 ? 1 : 0];
          const r = 13 * glow.z;
          const halo = pen.createRadialGradient(x, y, 0, x, y, r);
          halo.addColorStop(0, `rgb(255 250 190 / ${light})`);
          halo.addColorStop(0.22, `rgb(240 240 120 / ${light * 0.75})`);
          halo.addColorStop(1, 'rgb(215 235 90 / 0%)');
          pen.fillStyle = halo;
          pen.fillRect(x - r, y - r, r * 2, r * 2);
        }
        return;
      }
      for (const seed of seeds) {
        seed.sway += seed.pace * d;
        seed.x +=
          ((0.026 * seed.z + Math.sin(seed.sway) * 0.016) * d * 390) / W;
        seed.y += (-0.012 + Math.sin(seed.sway * 0.8) * 0.02) * d;
        if (seed.x > 1.05 || seed.y < 0.05)
          Object.assign(seed, { x: -0.05, y: between(0.35, 0.95) });
        const fade = Math.min(
          1,
          (seed.x + 0.05) * 9,
          (1.05 - seed.x) * 9,
          (seed.y - 0.05) * 9,
        );
        drawSeed(
          pens[seed.z > 0.95 ? 1 : 0],
          { x: seed.x * W, y: seed.y * H },
          seed.z,
          0.35 + Math.sin(seed.sway) * 0.3,
          Math.max(0, fade),
        );
      }
      for (const one of butterflies) {
        const sat = flyButterfly(
          one,
          d,
          W,
          H,
          one === butterflies[0] ? perch : undefined,
        );
        if (sat) onSit?.();
        drawButterfly(pens[1], sheet, one);
      }
    };
  });
}

// ---------- 꽃잎, 낙엽, 눈 ----------

function startBits(options: FallingOptions, season: Exclude<Season, 'summer'>) {
  const { look, amount, isNight } = options;
  const colors = COLORS[season](look);
  const snow = season === 'winter';
  const make = (top: boolean) => ({
    x: between(-0.1, 1.05),
    y: top ? -0.05 : between(-0.05, 1),
    z: between(0.6, 1.25),
    turn: between(0, 6.3),
    pace: between(0.5, 1.4),
    sway: between(0, 6.3),
    color: colors[Math.floor(between(0, colors.length))],
  });
  return run(options, (startW) => {
    const many = Math.round(
      COUNT[amount] * (snow ? 2 : 1) * Math.min(3, Math.max(1, startW / 390)),
    );
    const bits = Array.from({ length: many }, () => make(false));
    return ({ pens, d, W, H }) => {
      for (const bit of bits) {
        bit.y += (snow ? 0.05 : season === 'autumn' ? 0.075 : 0.06) * bit.z * d;
        bit.sway += bit.pace * d;
        // 가로 움직임은 폰 폭 기준이라 넓은 화면에서 빨라지지 않는다
        bit.x +=
          (((snow ? 0.006 : 0.022) * bit.z +
            Math.sin(bit.sway) * (snow ? 0.012 : 0.035)) *
            d *
            390) /
          W;
        bit.turn += (season === 'autumn' ? 0.9 : 0.7) * bit.pace * d;
        if (bit.y > 1.04 || bit.x > 1.12) Object.assign(bit, make(true));
        const pen = pens[bit.z > 0.95 ? 1 : 0];
        const fade = Math.max(
          0,
          Math.min(1, (1.02 - bit.y) * 6, (bit.y + 0.05) * 12),
        );
        pen.save();
        pen.globalAlpha = fade * (snow ? 0.9 : 0.95) * (isNight() ? 0.72 : 1);
        pen.translate(bit.x * W, bit.y * H);
        pen.fillStyle = bit.color;
        pen.beginPath();
        if (snow) {
          pen.shadowColor = 'rgb(111 143 176 / 33%)';
          pen.shadowBlur = 2;
          pen.arc(0, 0, 2.3 * bit.z, 0, 7);
          pen.fill();
        } else {
          pen.rotate(bit.turn);
          pen.scale(
            bit.z,
            bit.z * (0.45 + 0.55 * Math.abs(Math.cos(bit.sway * 1.3))),
          );
          if (season === 'spring') {
            pen.moveTo(0, 5);
            pen.bezierCurveTo(-6, 1, -4.5, -5, -1.2, -5);
            pen.lineTo(0, -3.6);
            pen.lineTo(1.2, -5);
            pen.bezierCurveTo(4.5, -5, 6, 1, 0, 5);
            pen.fill();
          } else {
            pen.moveTo(0, -7.5);
            pen.bezierCurveTo(5.5, -3, 4.5, 4, 0, 6.5);
            pen.bezierCurveTo(-4.5, 4, -5.5, -3, 0, -7.5);
            pen.fill();
            pen.strokeStyle = 'rgb(90 42 24 / 40%)';
            pen.lineWidth = 0.8;
            pen.beginPath();
            pen.moveTo(0, -5);
            pen.lineTo(0, 9);
            pen.stroke();
          }
        }
        pen.restore();
      }
    };
  });
}
