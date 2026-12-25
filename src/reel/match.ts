import { Brain } from "#/brains/index.ts";
import { DAY, idle, KEY } from "#/rules/index.ts";
import type { Cue, HeroId, Intent, Side, Slot, Snapshot, TemperId } from "#/rules/index.ts";
import { Bout } from "#/sim/index.ts";

export interface Card {
  seed: number;
  heroes: readonly (readonly HeroId[])[];
  temper?: TemperId;
}

export interface Trial {
  hero: HeroId;
  slot: Slot;
  foe: HeroId;
  mass: number;
  far: number;
  x: number;
  z: number;
  step?: number;
  clock?: number;
}

export function still(world: Snapshot): Snapshot {
  return {
    tick: world.tick,
    flow: { ...world.flow },
    heroes: world.heroes.map((each) => ({ ...each })),
    mobs: world.mobs.map((each) => ({ ...each })),
    zones: world.zones.map((each) => ({ ...each })),
    posts: world.posts.map((each) => ({ ...each })),
    scraps: world.scraps.map((each) => ({ ...each })),
    town: world.town.slice(),
    cues: [...world.cues],
  };
}

export class Match {
  readonly #bout: Bout;
  readonly #think: (world: Bout["world"], tick: number) => Intent[];
  was: Snapshot;
  now: Snapshot;

  private constructor(bout: Bout, think: (world: Bout["world"], tick: number) => Intent[]) {
    this.#bout = bout;
    this.#think = think;
    this.was = this.now = still(bout.world);
  }

  static of({ seed, heroes, temper = "keen" }: Card): Match {
    const seats = heroes.flatMap((team, side) =>
      team.map((hero) => ({ side: side as Side, hero, human: false })),
    );
    const minds = seats.map((_, n) => new Brain(seed * 31 + n, temper));
    return new Match(new Bout({ seed, seats }), (world, tick) =>
      minds.map((mind, n) => mind.think(world, world.heroes[n]!, tick & 0xffff)),
    );
  }

  static trial({ hero, slot, foe, mass, far, x, z, step = 0, clock = 0 }: Trial): Match {
    const seats = [
      { side: 0 as Side, hero, human: true },
      { side: 1 as Side, hero: foe, human: true },
    ];
    const bout = new Bout({ seed: 7, seats });
    const { world } = bout;
    Object.assign(world.flow, { phase: "day", clock });
    const place = (id: number, at: number, face: number) =>
      Object.assign(world.heroes[id]!, { x: at, z, face, mass, cap: mass, calm: 9999 });
    place(0, x, 0);
    place(1, x + far, Math.PI);
    const from = 15;
    return new Match(bout, (_, tick) => {
      const own = { ...idle(tick), aim: 0, reach: far };
      const held = tick >= from && tick < from + 12 + step * 24;
      if (slot === "attack" ? held : tick === from) own.keys = KEY[slot];
      return [own, { ...idle(tick), aim: Math.PI, reach: far }];
    });
  }

  step(): readonly Cue[] {
    const { world } = this.#bout;
    this.was = this.now;
    this.#bout.step(this.#think(world, world.tick));
    this.now = still(world);
    return this.now.cues;
  }

  get over(): boolean {
    return this.now.flow.phase === "over" || this.now.flow.clock > DAY.end + 30;
  }
}
