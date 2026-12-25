import { Brain, TEMPERS } from "#/brains/index.ts";
import type { TemperId } from "#/brains/index.ts";
import { blankOwn, blankSnapshot, packFrame, readFrame, SideFeed } from "#/net/index.ts";
import type { Frame } from "#/net/index.ts";
import { idle, OWN, TICKS } from "#/rules/index.ts";
import type { ArenaId, HeroId, Intent, OwnState, Side } from "#/rules/index.ts";
import { Bout } from "#/sim/index.ts";
import { Reader, Writer } from "#/wire/index.ts";
import { Teller } from "./host.ts";
import type { Host } from "./host.ts";

export interface KitchenSetup {
  arena: ArenaId;
  seed: number;
  you: number;
  seats: readonly { side: Side; hero: HeroId; temper: TemperId; human: boolean }[];
}

export class Kitchen extends Teller implements Host {
  readonly bout: Bout;
  readonly #setup: KitchenSetup;
  readonly #brains: Brain[];
  readonly #feed: SideFeed;
  #frame: Frame = { snapshot: blankSnapshot(), own: blankOwn() };
  #base: OwnState = blankOwn();
  #queue: Intent[] = [];
  #last = idle();
  #clock = 0;
  #timer = 0;

  constructor(setup: KitchenSetup) {
    super();
    this.#setup = setup;
    this.bout = new Bout(setup);
    this.#feed = new SideFeed(setup.seats[setup.you]!.side);
    this.#brains = setup.seats.map(
      (seat, at) => new Brain(TEMPERS[seat.temper], setup.arena, setup.seed * 31 + at * 7919),
    );
    this.card = {
      kind: "room",
      stage: "play",
      arena: setup.arena,
      code: "",
      you: setup.you,
      left: 0,
      seats: setup.seats.map((seat, id) => ({
        id,
        side: seat.side,
        hero: seat.hero,
        name: "",
        human: seat.human,
        ready: true,
        linked: true,
      })),
    };
  }

  choose(): void {}
  ready(): void {}
  name(): void {}

  send(intent: Intent): void {
    this.#queue.push(intent);
    if (this.#queue.length > 5) this.#queue.shift();
  }

  delay(): number {
    return 0;
  }

  run(): void {
    this.#clock = performance.now();
    this.#timer = window.setInterval(() => {
      const now = performance.now();
      if (now - this.#clock > 500) this.#clock = now - 1000 / TICKS;
      while (now - this.#clock >= 1000 / TICKS) {
        this.#clock += 1000 / TICKS;
        this.step(now);
      }
    }, 8);
  }

  step(now: number): void {
    const world = this.bout.world;
    const you = this.#setup.you;
    this.bout.step(
      world.heroes.map((hero, at) => {
        if (at !== you || !this.#setup.seats[at]!.human)
          return world.flow.phase === "ready" ? idle() : this.#brains[at]!.decide(world, hero);
        const next = this.#queue.shift();
        if (!next) return { ...this.#last, keys: this.#last.keys & 1, pick: 0 };
        this.#last = next;
        return next;
      }),
    );
    const own = world.heroes[you]!;
    this.#frame = readFrame(packFrame(this.#feed.next(world), own, this.#base), this.#frame);
    const out = new Writer(96);
    OWN.write(out, own);
    this.#base = OWN.read(new Reader(out.done()));
    this.toFrame(this.#frame, now);
  }

  close(): void {
    window.clearInterval(this.#timer);
  }
}
