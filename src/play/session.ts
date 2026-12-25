import type { Frame, RoomCard } from "#/net/index.ts";
import { idle, POT, TICKS } from "#/rules/index.ts";
import type {
  Arena,
  Cue,
  FlowState,
  HeroState,
  Intent,
  MobState,
  OwnState,
  PostState,
  ShotState,
  ZoneState,
} from "#/rules/index.ts";
import { Foresight } from "./foresight.ts";
import type { Host } from "./host.ts";
import { Timeline } from "./timeline.ts";

const STEP = 1000 / TICKS;

export interface Lag {
  delay: number;
  ping: number;
  slip: number;
}

export interface Scene {
  arena: Arena;
  tick: number;
  you: number;
  me: (HeroState & OwnState) | undefined;
  flow: FlowState;
  heroes: HeroState[];
  mobs: MobState[];
  shots: ShotState[];
  zones: ZoneState[];
  posts: PostState[];
  soup: Uint8Array;
  cues: Cue[];
}

export class Session {
  readonly host: Host;
  readonly you: number;
  readonly #watching: boolean;
  #timeline = new Timeline();
  readonly #foresight = new Foresight(POT);
  readonly #sample: () => Intent;
  #clock = -1;
  #seq = 0;
  #over = false;
  #own: OwnState | undefined;
  #held = false;
  #seen: Scene | undefined;

  constructor(host: Host, card: RoomCard, sample: () => Intent) {
    this.host = host;
    this.you = card.you;
    this.#watching = !card.seats[card.you]?.human;
    this.#sample = sample;
    host.onFrame((frame: Frame, at) => {
      this.#timeline.push(frame, at);
      this.#over = frame.snapshot.flow.phase === "over";
      this.#own = frame.own;
      if (!this.#watching) this.#foresight.correct(frame, this.you);
    });
  }

  get lag(): Lag {
    return { delay: this.#timeline.delay, ping: this.host.delay(), slip: this.#foresight.slip };
  }

  hold(on: boolean): void {
    if (this.#held && !on) this.#timeline = new Timeline();
    this.#held = on;
  }

  frame(now: number): Scene | undefined {
    if (this.#held) {
      this.#clock = now;
      return this.#seen && { ...this.#seen, cues: [] };
    }
    if (this.#clock < 0 || now - this.#clock > 400) this.#clock = now;
    while (!this.#watching && now - this.#clock >= STEP) {
      this.#clock += STEP;
      this.#seq = (this.#seq + 1) & 0xffff;
      const intent = { ...(this.#over ? idle() : this.#sample()), seq: this.#seq };
      this.host.send(intent);
      this.#foresight.advance(intent);
    }
    const moment = this.#timeline.at(now);
    if (!moment) return this.#seen && { ...this.#seen, cues: [] };
    const mine = this.#watching ? undefined : this.#foresight.seen((now - this.#clock) / STEP);
    const seen = moment.heroes.find((hero) => hero.id === this.you);
    const cues = moment.cues.filter(
      (cue) => !(mine && (cue.kind === "act" || cue.kind === "release") && cue.by === this.you),
    );
    this.#seen = {
      arena: POT,
      tick: moment.tick,
      you: this.you,
      me: mine ?? (seen && this.#own ? { ...seen, ...this.#own } : undefined),
      flow: moment.now.flow,
      heroes: mine
        ? moment.heroes.map((hero) => (hero.id === this.you ? mine : hero))
        : moment.heroes,
      mobs: moment.mobs,
      shots: moment.shots,
      zones: moment.now.zones,
      posts: moment.now.posts,
      soup: moment.now.soup,
      cues: [...this.#foresight.drain(), ...cues],
    };
    return this.#seen;
  }
}
