import type { Actor, Flock } from './flock';
import { GROUND, type Place, thingCenter, UNIT } from './geometry';
import { moodOf } from './lines';
import { stay } from './roam';

/** 띠 대비 % */
export interface Point {
  x: number;
  y: number;
}

export type DropThing = 'tub' | 'cottage';

export interface HandEvents {
  onChange: () => void;
  /** 문지르기 시작했을 때, 그리고 오래 문질렀을 때 */
  onPet: (id: string, long: boolean) => void;
  /** 0.5초 넘게 문지르고 손을 뗐을 때 */
  onPetted: () => void;
  /** 55px 문지를 때마다 */
  onRub: (id: string, at: Point) => void;
  onHold: (id: string) => void;
  onShake: (id: string) => void;
  /** 들거나 문지르던 손을 뗐을 때 */
  onRelease: (id: string) => void;
  /** 잔디에 내려앉은 다음 */
  onLand: (id: string) => void;
  /** 욕조나 집에 놓았을 때. home은 들기 전 자리다 */
  onDrop: (id: string, thing: DropThing, home: Place) => void;
  /** 이 양을 데려갈 수 있는 곳 */
  thingFor: (id: string) => DropThing | null;
}

const HOLD_MS = 280;
const RUB_START = 10;
const RUB_STEP = 55;
const FLAP_MS = 260;
const PET_END_MS = 700;
const PET_MS = 500;
const LAND_MS = 190;
const MAX_TILT = 26;
const SHAKE_TILT = 11;
const SHAKE_MS = 900;
const FRAME = 1000 / 60;

interface Press {
  actor: Actor;
  at: Point;
  /** 양을 들기 전 자리 */
  home: Place;
  phase: 'press' | 'pet' | 'hold';
  /** 지금까지 움직인 거리(px) */
  moved: number;
  sideways: number;
  /** 문지르기 시작한 때 */
  petAt: number;
  rubbed: number;
}

/**
 * 손가락 하나가 양에게 하는 일. 280ms 안에 움직이면 쓰다듬기,
 * 가만히 누르고 있으면 들기, 그 전에 떼면 톡이다. 톡은 브라우저의 click이 맡는다.
 */
export class Hand {
  held?: { id: string; tilt: number; over: DropThing | null };
  petting?: { id: string; cell: number };
  /** 문지르거나 든 다음에 따라오는 click을 막는다 */
  private swallowClick = false;
  private press?: Press;
  private timer?: ReturnType<typeof setTimeout>;
  private flap?: ReturnType<typeof setInterval>;
  private frame = 0;
  private readonly flock: Flock;
  private readonly events: HandEvents;

  constructor(flock: Flock, events: HandEvents) {
    this.flock = flock;
    this.events = events;
  }

  down(id: string, at: Point) {
    const actor = this.flock.find(id);
    // 두 번째 손가락은 무시한다
    if (this.press || !actor) return;
    this.endPet();
    this.swallowClick = false;
    this.press = {
      actor,
      at,
      home: this.flock.where(actor),
      phase: 'press',
      moved: 0,
      sideways: 0,
      petAt: 0,
      rubbed: 0,
    };
    this.timer = setTimeout(() => this.hold(), HOLD_MS);
  }

  move(id: string, at: Point) {
    const press = this.press;
    if (!press || press.actor.id !== id) return;
    const dx = Math.abs(at.x - press.at.x) * UNIT.x;
    const dy = Math.abs(at.y - press.at.y) * UNIT.y;
    press.at = at;
    if (press.phase === 'hold') return;
    press.moved += Math.hypot(dx, dy);
    press.sideways += dx;
    if (press.phase === 'press') {
      if (press.moved < RUB_START) return;
      this.startPet(press);
    }
    // 귀를 파닥이는 컷은 끊지 않는다
    if (this.petting?.cell !== 2) this.face(press);
    if (press.sideways - press.rubbed > RUB_STEP) {
      press.rubbed = press.sideways;
      this.events.onRub(id, at);
    }
    this.events.onChange();
  }

  up(id: string) {
    const press = this.press;
    if (!press || press.actor.id !== id) return;
    clearTimeout(this.timer);
    this.press = undefined;
    if (press.phase === 'pet') {
      clearInterval(this.flap);
      this.timer = setTimeout(() => this.endPet(), PET_END_MS);
      if (Date.now() - press.petAt > PET_MS) this.events.onPetted();
    } else if (press.phase === 'hold') {
      this.letGo(press);
    }
  }

  /** click이 톡인지. 문지르거나 든 다음이면 아니다 */
  isTap() {
    const tapped = !this.swallowClick;
    this.swallowClick = false;
    return tapped;
  }

  dispose() {
    if (this.press) this.press.actor.busy = false;
    this.press = undefined;
    this.held = undefined;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    this.endPet();
  }

  private startPet(press: Press) {
    clearTimeout(this.timer);
    const { actor } = press;
    press.phase = 'pet';
    press.petAt = Date.now();
    this.swallowClick = true;
    this.flock.stop(actor);
    actor.busy = true;
    const sulky = actor.state === 'sulky';
    this.petting = { id: actor.id, cell: 0 };
    this.events.onPet(actor.id, false);
    this.timer = setTimeout(
      () => {
        this.events.onPet(actor.id, true);
        let flapping = false;
        this.flap = setInterval(() => {
          flapping = !flapping;
          if (flapping) this.petting = { id: actor.id, cell: 2 };
          else if (sulky) this.petting = { id: actor.id, cell: 1 };
          else this.face(press);
          this.events.onChange();
        }, FLAP_MS);
      },
      sulky ? 3000 : 1800,
    );
  }

  /** 손이 얼굴의 어느 쪽에 있는지에 따라 고개를 돌린다. 삐진 양은 가만히 있다 */
  private face({ actor, at }: Press) {
    if (actor.state === 'sulky') return;
    const { x, size } = this.flock.where(actor);
    // 얼굴 가운데는 그림의 38%, 발은 52%에 있다
    const faceX = x - size * 0.14;
    this.petting = { id: actor.id, cell: at.x > faceX ? 0 : 1 };
  }

  private endPet() {
    clearInterval(this.flap);
    this.flap = undefined;
    if (!this.petting) return;
    clearTimeout(this.timer);
    const actor = this.flock.find(this.petting.id);
    this.petting = undefined;
    if (actor) {
      actor.busy = false;
      this.flock.rest(actor);
      this.events.onRelease(actor.id);
    }
    this.events.onChange();
  }

  private hold() {
    const press = this.press;
    if (!press) return;
    const { actor } = press;
    press.phase = 'hold';
    this.swallowClick = true;
    this.flock.stop(actor);
    actor.busy = true;
    this.held = { id: actor.id, tilt: 0, over: null };
    this.events.onHold(actor.id);
    this.swing(press);
  }

  /** 손을 조금 늦게 따라오면서 등을 잡힌 채로 흔들린다 */
  private swing(press: Press) {
    const { actor } = press;
    const follow = actor.state === 'sulky' ? 0.1 : 0.28;
    let last = performance.now();
    let speed = 0;
    let turning = 0;
    let shakes = 0;
    let side = 0;
    let shookAt = 0;
    const step = (now: number) => {
      if (this.press !== press || !this.held) return;
      // 수치가 60fps 기준이라 실제로 지난 시간만큼 보정한다
      const frames = Math.min(6, Math.max(0, now - last) / FRAME);
      last = now;
      if (frames > 0) {
        const at = actor.path.to;
        const reach = 1 - (1 - follow) ** frames;
        const dx = (press.at.x - at.x) * reach;
        // 발은 손보다 양 그림 너비의 140/300만큼 아래에 있다
        const footY = press.at.y + (at.size * UNIT.x * (140 / 300)) / UNIT.y;
        const x = at.x + dx;
        const y = at.y + (footY - at.y) * reach;
        const wanted = this.flock.sizeAt(Math.max(40, Math.min(86, y + 3.5)));
        const size = at.size + (wanted - at.size) * (1 - 0.8 ** frames);
        actor.path = stay({ x, y, size });
        actor.shown = { x, y, size, ms: 0 };

        const keep = 0.7 ** frames;
        speed = speed * keep + ((dx * UNIT.x) / frames) * (1 - keep);
        const lean = Math.max(-MAX_TILT, Math.min(MAX_TILT, speed * 3.2));
        turning += (lean - this.held.tilt) * 0.07 * frames;
        turning *= 0.88 ** frames;
        const tilt = Math.max(
          -MAX_TILT,
          Math.min(MAX_TILT, this.held.tilt + turning * frames),
        );
        this.held = { id: actor.id, tilt, over: this.over(actor) };

        if (Math.abs(tilt) > SHAKE_TILT && Math.sign(tilt) !== side) {
          shakes = now - shookAt < SHAKE_MS ? shakes + 1 : 1;
          shookAt = now;
          side = Math.sign(tilt);
          if (shakes >= 3 && moodOf(actor.state) === 'clean') {
            shakes = 0;
            this.events.onShake(actor.id);
          }
        }
        this.events.onChange();
      }
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  /** 든 양의 몸통이 데려갈 곳에 가까운지 */
  private over(actor: Actor): DropThing | null {
    const thing = this.events.thingFor(actor.id);
    const { things, zoom } = GROUND[this.flock.layout];
    const place = thing && things[thing];
    if (!thing || !place) return null;
    const { x, y, size } = actor.path.to;
    const center = thingCenter(thing, place);
    const far = Math.hypot(
      x * UNIT.x - center.x,
      y * UNIT.y - size * UNIT.x * 0.3 - center.y,
    );
    return far < 66 * zoom ? thing : null;
  }

  private letGo({ actor, home }: Press) {
    cancelAnimationFrame(this.frame);
    const over = this.held?.over;
    this.held = undefined;
    actor.busy = false;
    this.events.onRelease(actor.id);
    if (over) {
      this.events.onDrop(actor.id, over, home);
      return;
    }
    const { x, y } = actor.path.to;
    this.flock.land(actor, { x, y: y + 3.5 }, LAND_MS);
    this.timer = setTimeout(() => this.events.onLand(actor.id), LAND_MS);
  }
}
