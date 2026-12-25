import type { Frame, RoomCard } from "#/net/index.ts";
import { idle, POT, TICKS } from "#/rules/index.ts";
import type { Intent } from "#/rules/index.ts";
import { Foresight } from "./foresight.ts";
import type { Host } from "./host.ts";
import { Metronome } from "./metronome.ts";
import { Slate } from "./scene.ts";
import type { Scene } from "./scene.ts";
import { Timeline } from "./timeline.ts";

const STEP = 1000 / TICKS;
const STALL = 400;

export interface Lag {
  delay: number;
  ping: number;
  slip: number;
}

export class Session {
  readonly host: Host;
  readonly you: number;
  readonly #watching: boolean;
  readonly #sample: () => Intent;
  readonly #eager: () => boolean;
  readonly #foresight = new Foresight(POT);
  #timeline = new Timeline();
  #metronome = new Metronome();
  #slates: [Slate, Slate] = [new Slate(), new Slate()];
  #clock = 0;
  #length = STEP;
  #before = 0;
  #seq = -1;
  #epoch = -1;
  #over = false;
  #held = false;
  #seen: Scene | undefined;

  constructor(
    host: Host,
    card: RoomCard,
    sample: () => Intent,
    eager: () => boolean = () => false,
  ) {
    this.host = host;
    this.you = card.you;
    this.#watching = !card.seats[card.you]?.human;
    this.#held = card.held;
    this.#sample = sample;
    this.#eager = eager;
    host.onFrame((frame: Frame, at) => {
      this.#hear(frame, at);
    });
  }

  get lag(): Lag {
    return { delay: this.#timeline.delay, ping: this.host.delay(), slip: this.#foresight.slip };
  }

  #restart(): void {
    this.#timeline = new Timeline();
    this.#metronome = new Metronome();
    this.#foresight.forget();
    this.#seq = -1;
  }

  #hear(frame: Frame, at: number): void {
    if (frame.epoch !== this.#epoch) this.#restart();
    this.#epoch = frame.epoch;
    this.#timeline.push(frame, at);
    if (!frame.newest) return;
    const { sheet, note } = frame;
    this.#over = sheet.over;
    if (this.#watching) return;
    const seq = sheet.seq(this.you);
    if (this.#seq < 0) this.#seq = seq;
    else if (note.settled < 0xff) this.#metronome.hear((seq - note.settled) & 0xffff, note.early);
    this.#foresight.correct(frame, this.#share(at));
  }

  hold(on: boolean): void {
    if (this.#held && !on) {
      this.#timeline = new Timeline();
      this.#metronome = new Metronome();
    }
    this.#held = on;
  }

  #share(now: number): number {
    return Math.min(1, Math.max(0, (now - this.#clock) / Math.max(1, this.#length)));
  }

  #turn(share: number, wait: number): void {
    this.#seq = (this.#seq + 1) & 0xffff;
    const intent = { ...(this.#over ? idle() : this.#sample()), seq: this.#seq };
    this.#metronome.mark(this.#seq, wait);
    this.host.send(intent);
    this.#foresight.advance(intent, share);
    this.#length = this.#metronome.next();
  }

  #tick(now: number): void {
    if (this.#watching || this.#seq < 0) {
      this.#clock = now;
      return;
    }
    if (now - this.#clock > STALL) {
      const lost = Math.floor((now - this.#clock) / STEP);
      this.#seq = (this.#seq + lost) & 0xffff;
      this.#clock += lost * STEP;
      this.#foresight.forget();
    }
    while (now - this.#clock >= this.#length) {
      this.#clock += this.#length;
      this.#turn(1, now - this.#clock);
    }
    if (this.#eager() && this.#metronome.hurry(this.#clock + this.#length - now)) {
      const share = this.#share(now);
      this.#clock = now;
      this.#turn(share, 0);
    }
  }

  frame(now: number): Scene | undefined {
    const secs = (now - this.#before) / 1000;
    this.#metronome.frame(now - this.#before);
    this.#before = now;
    if (this.#held) this.#clock = now;
    else this.#tick(now);
    const moment = this.#held && this.#seen ? undefined : this.#timeline.at(now);
    if (!moment) return this.#seen && { ...this.#seen, cues: [] };
    const [slate, other] = this.#slates;
    this.#slates = [other, slate];
    const scene = slate.draw(moment, this.you);
    const mine = scene.heroes.findIndex((hero) => hero.id === this.you);
    if (this.#watching) {
      if (mine >= 0)
        scene.me = Object.assign(moment.to.own(this.you, slate.me), scene.heroes[mine]);
    } else {
      scene.me = this.#foresight.seen(this.#share(now), secs, slate.me);
      if (scene.me && mine >= 0) scene.heroes[mine] = scene.me;
      scene.cues = [
        ...this.#foresight.drain(),
        ...scene.cues.filter(
          (cue) => !((cue.kind === "act" || cue.kind === "release") && cue.by === this.you),
        ),
      ];
    }
    this.#seen = scene;
    return scene;
  }
}
