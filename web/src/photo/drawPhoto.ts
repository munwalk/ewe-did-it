import type { SheepState } from '../api';
import { type Cloud, NIGHT_CLOUD } from '../season/cloudList';
import { bodyImage, dressOrder, type Item, itemImage } from '../sheep/sprites';
import { SPOTS } from './seats';

export interface PhotoSheep {
  name: string;
  state: SheepState;
  wearing: Item[];
}

export interface PhotoInput {
  background: string;
  night: boolean;
  clouds: Cloud[];
  sheep: PhotoSheep[];
  /** 양마다 몇 번째 자리에 서는지 */
  seats: number[];
  title: string;
  line: string;
  date: string;
}

const WIDTH = 1080;
const HEIGHT = 1350;
/** 사진 칸의 왼쪽 위와 크기 */
const X = 54;
const Y = 54;
const S = 972;
/** 글자를 쓸 수 있는 너비 */
const TEXT = { left: 62, right: 1018 };
/** 이름표 자리. [x%, y%, 기울기]. 삐진 양은 이름표가 안 보인다 */
const TAG: Partial<Record<SheepState, [number, number, number]>> = {
  fluffy: [39.7, 57.1, 2.4],
  dusty: [39.7, 57.1, 2.4],
  dirty: [39.7, 57.6, 14],
  shorn: [41, 56.3, 2.4],
};
/** 사진에는 하늘이 짧게 들어가서 구름을 이만큼 위로 올린다. 그대로 두면 나무를 가린다 */
const SKY = 0.3;
const HAND = 'Gaegu';
const FONT_WAIT_MS = 4000;

const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });

const load = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => fail(new Error(`${src}를 못 받았다`));
    image.src = src;
  });

/** 글꼴이 안 오면 폰에 있는 글꼴로 찍는다 */
async function loadFonts(words: string) {
  // 구글 폰트는 글자마다 파일이 나뉘어 있다. 쓸 글자를 전부 넘겨야 빠지는 글자가 없다
  const fonts = Promise.all(
    [`700 40px ${HAND}`, "400 40px 'Gasoek One'"].map((font) =>
      document.fonts.load(font, words),
    ),
  );
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise((done) => (timer = setTimeout(done, FONT_WAIT_MS)));
  await Promise.race([fonts, late]).catch(() => {});
  clearTimeout(timer!);
}

const degrees = (angle: number) => (angle * Math.PI) / 180;

async function drawSheep(
  { name, state, wearing }: PhotoSheep,
  w: number,
  night: boolean,
) {
  // 무늬 옷은 바탕과 무늬 두 장이다
  const clothes = dressOrder(wearing).flatMap(
    (item) => itemImage(item, state, 'stand').srcs,
  );
  const [body, ...dress] = await Promise.all(
    [bodyImage(state, 'stand'), ...clothes].map(load),
  );
  const layer = document.createElement('canvas');
  layer.width = layer.height = w;
  const d = layer.getContext('2d')!;
  // 한 컷은 정사각형이고 첫 컷이 눈을 뜨고 서 있는 그림이다
  const put = (image: HTMLImageElement) =>
    d.drawImage(image, 0, 0, image.height, image.height, 0, 0, w, w);
  put(body);
  const tag = TAG[state];
  if (tag) {
    const [x, y, lean] = tag;
    const letters = Math.max(2, [...segmenter.segment(name)].length);
    d.save();
    d.translate((w * x) / 100, (w * y) / 100);
    if (state === 'dirty') d.rotate(degrees(lean));
    else d.transform(1, Math.tan(degrees(lean)), 0, 1, 0, 0);
    d.scale(0.92, 1);
    d.font = `700 ${Math.min(w * 0.07, (w * 0.172) / (letters * 0.92))}px ${HAND}`;
    d.fillStyle = '#4a2a1c';
    d.textAlign = 'center';
    d.textBaseline = 'middle';
    d.fillText(name, 0, 0);
    d.restore();
  }
  dress.forEach(put);
  if (night) {
    // ctx.filter는 사파리에서 안 되는 버전이 있어서 색을 덮는다
    d.globalCompositeOperation = 'source-atop';
    d.fillStyle = 'rgb(24 34 84 / 36%)';
    d.fillRect(0, 0, w, w);
  }
  return layer;
}

/** 1080×1350 단체사진. 배경이나 양 그림을 못 받으면 실패한다 */
export async function drawPhoto(input: PhotoInput): Promise<HTMLCanvasElement> {
  const { background, night, clouds, sheep, seats, title, line, date } = input;
  const words = `${title}${line}${date}우리 양떼${sheep.map(({ name }) => name).join('')}`;
  const spots = seats.map((seat) => SPOTS[sheep.length][seat]);
  const [field, sky, flock] = await Promise.all([
    load(background),
    Promise.all(clouds.map(({ image }) => load(image))),
    loadFonts(words).then(() =>
      Promise.all(
        sheep.map((one, i) =>
          drawSheep(one, Math.round((S * spots[i][2]) / 100), night),
        ),
      ),
    ),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#fffdf6';
  c.fillRect(0, 0, WIDTH, HEIGHT);
  c.save();
  c.beginPath();
  c.roundRect(X, Y, S, S, 28);
  c.clip();
  c.drawImage(field, 0, 290, 1170, 1170, X, Y, S, S);
  c.globalAlpha = night ? NIGHT_CLOUD : 1;
  clouds.forEach(({ left, photoLeft = left, top, width }, i) => {
    const w = (S * width) / 100;
    const h = (w * sky[i].height) / sky[i].width;
    c.drawImage(
      sky[i],
      X + (S * photoLeft) / 100,
      Y + (S * top * SKY) / 100,
      w,
      h,
    );
  });
  c.globalAlpha = 1;
  // 앞에 선 양이 뒤의 양을 가린다
  const order = spots
    .map((_, i) => i)
    .sort((a, b) => spots[a][1] - spots[b][1]);
  for (const i of order) {
    const [x, y] = spots[i];
    const w = flock[i].width;
    c.drawImage(
      flock[i],
      X + (S * x) / 100 - w * 0.5,
      Y + (S * y) / 100 - w * 0.76,
    );
  }
  c.restore();

  /** 자리보다 길면 글자를 줄인다 */
  const write = (text: string, y: number, size: number, font: string) => {
    c.font = font.replace('$', String(size));
    const wide = c.measureText(text).width;
    const room = TEXT.right - TEXT.left;
    if (wide > room) {
      c.font = font.replace('$', String(Math.floor((size * room) / wide)));
    }
    c.fillText(text, TEXT.left, y);
  };
  c.fillStyle = '#8b2e25';
  write(title, 1132, 60, "400 $px 'Gasoek One', 'IBM Plex Sans KR'");
  c.fillStyle = '#4a2a1c';
  write(line, 1214, 58, `700 $px ${HAND}`);
  c.fillStyle = 'rgb(74 42 28 / 62%)';
  write(date, 1282, 44, `700 $px ${HAND}`);
  c.textAlign = 'right';
  c.fillText('우리 양떼', TEXT.right, 1282);
  return canvas;
}
