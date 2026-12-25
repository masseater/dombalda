import { Brain } from "#/brains/index.ts";
import { Feed } from "#/net/index.ts";
import { Guest, Session } from "#/play/index.ts";
import { AKA, idle, KEY, TICKS } from "#/rules/index.ts";
import type { Cue, HeroId, Intent, Side, Slot, TemperId } from "#/rules/index.ts";
import { Bout } from "#/sim/index.ts";
import type { Shown } from "./shown.ts";

interface Line {
  at: number;
  until?: number;
  move?: readonly [number, number];
  toward?: readonly [number, number];
  press?: readonly Slot[];
}

interface Part {
  hero: HeroId;
  side: Side;
  x: number;
  z: number;
  face?: number;
  level?: number;
  done?: number;
  health?: number;
  price?: number;
  wits?: TemperId;
  lines?: readonly Line[];
}

export interface Drama {
  seed: number;
  parts: readonly Part[];
  you?: number;
  clock?: number;
  busy?: boolean;
  hashi?: number;
  soup?: readonly { side: Side; x: number; z: number; size: number }[];
}

const STEP = 1000 / TICKS;
const PATIENCE = 40 * TICKS;

export class Rehearsal implements Shown {
  readonly session: Session;
  readonly side: Side;
  readonly #drama: Drama;
  readonly #bout: Bout;
  readonly #brains: readonly (Brain | undefined)[];
  readonly #feed: Feed;
  readonly #guest: Guest;
  #now = 0;

  constructor(drama: Drama) {
    const you = drama.you ?? 0;
    this.#drama = drama;
    this.side = drama.parts[you]!.side;
    this.#feed = new Feed(this.side);
    this.#guest = new Guest(() => this.#now);
    this.#bout = new Bout({
      seed: drama.seed,
      seats: drama.parts.map(({ hero, side }) => ({ hero, side, human: false })),
    });
    this.#brains = drama.parts.map(
      (part, id) => part.wits && new Brain(part.wits, drama.seed + id),
    );
    this.#stage();
    this.session = new Session(
      this.#guest,
      {
        stage: "play",
        temper: "keen",
        you,
        host: you,
        seats: [],
        held: false,
        bill: [],
      },
      () => idle(),
    );
  }

  #stage(): void {
    const { world } = this.#bout;
    const { parts, clock = 0, busy = false, hashi, soup = [] } = this.#drama;
    world.flow.phase = "boil";
    world.flow.clock = clock;
    if (!busy) world.nextWave = world.nextHashi = world.nextAku = Infinity;
    if (hashi !== undefined) world.nextHashi = hashi;
    for (const { side, x, z, size } of soup) world.field.paint(side, x, z, size, 1);
    world.soup = world.field.pack();
    for (const [id, part] of parts.entries()) {
      const hero = world.heroes[id]!;
      hero.x = part.x;
      hero.z = part.z;
      hero.face = part.face ?? hero.face;
      hero.level = part.level ?? hero.level;
      hero.done = part.done ?? hero.done;
      hero.price = part.price ?? hero.price;
      hero.hp = hero.hpMax * (part.health ?? 1);
    }
  }

  #intent(id: number): Intent {
    const { world } = this.#bout;
    const hero = world.heroes[id]!;
    const brain = this.#brains[id];
    if (brain) return brain.decide(world, hero);
    const intent = { ...idle(world.tick & 0xffff), aim: hero.face };
    for (const line of this.#drama.parts[id]!.lines ?? []) {
      if (world.tick < line.at || world.tick > (line.until ?? line.at)) continue;
      if (line.move) [intent.moveX, intent.moveZ] = line.move;
      if (line.toward) {
        const dx = line.toward[0] - hero.x;
        const dz = line.toward[1] - hero.z;
        intent.aim = Math.atan2(dz, dx);
        intent.reach = Math.hypot(dx, dz);
      }
      for (const slot of line.press ?? []) intent.keys |= KEY[slot];
    }
    return intent;
  }

  beat(now: number): void {
    this.#now = now;
    const { world } = this.#bout;
    while (world.tick < Math.floor(now / STEP + 1e-6)) {
      this.#bout.step(world.heroes.map((_, id) => this.#intent(id)));
      this.#feed.put(world, world.tick * STEP);
      this.#guest.hear(this.#feed.whole(this.session.you));
    }
  }
}

export function tickOf(drama: Drama, awaited: (cue: Cue) => boolean): number {
  const rehearsal = new Rehearsal(drama);
  for (let tick = 1; tick < PATIENCE; tick++) {
    rehearsal.beat(tick * STEP);
    if (rehearsal.session.frame(tick * STEP)?.cues.some(awaited)) return tick;
  }
  throw new Error("待っていた出来事が起きない");
}

export function trialOf(hero: HeroId, slot: Slot): Drama {
  return {
    seed: 3,
    soup: [{ side: AKA, x: 0, z: 0, size: 26 }],
    parts: [
      {
        hero,
        side: AKA,
        x: -2.5,
        z: 0,
        face: 0,
        done: 90,
        level: 5,
        lines: [
          { at: 60, until: 84, toward: [2.5, 0], press: [slot] },
          ...(slot === "dive" ? [{ at: 60, until: 70, move: [1, 0] as const }] : []),
        ],
      },
      { hero: hero === "tofu" ? "mochi" : "tofu", side: 1, x: 2.5, z: 0, face: Math.PI, level: 5 },
    ],
  };
}
