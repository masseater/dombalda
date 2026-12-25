import { Brain } from "#/brains/index.ts";
import { AKA, idle, KEY, POT } from "#/rules/index.ts";
import type { HeroId, Side, Slot, TemperId } from "#/rules/index.ts";
import type { Intent } from "#/rules/index.ts";
import { Bout } from "#/sim/index.ts";
import type { Scene } from "./session.ts";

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
  wits?: TemperId;
  lines?: readonly Line[];
}

export interface Drama {
  seed: number;
  parts: readonly Part[];
  you?: number;
  clock?: number;
  busy?: boolean;
  soup?: readonly { side: Side; x: number; z: number; size: number }[];
}

export class Rehearsal {
  readonly #drama: Drama;
  readonly #bout: Bout;
  readonly #brains: readonly (Brain | undefined)[];

  constructor(drama: Drama) {
    this.#drama = drama;
    this.#bout = new Bout({
      seed: drama.seed,
      seats: drama.parts.map(({ hero, side }) => ({ hero, side, human: false })),
    });
    this.#brains = drama.parts.map(
      (part, id) => part.wits && new Brain(part.wits, drama.seed + id),
    );
    const { world } = this.#bout;
    world.flow.phase = "boil";
    world.flow.clock = drama.clock ?? 0;
    if (!drama.busy) world.nextWave = world.nextHashi = world.nextAku = Infinity;
    for (const { side, x, z, size } of drama.soup ?? []) world.field.paint(side, x, z, size, 1);
    world.soup = world.field.pack();
    for (const [id, part] of drama.parts.entries()) {
      const hero = world.heroes[id]!;
      hero.x = part.x;
      hero.z = part.z;
      hero.face = part.face ?? hero.face;
      hero.level = part.level ?? hero.level;
      hero.done = part.done ?? hero.done;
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

  step(): Scene {
    const { world } = this.#bout;
    this.#bout.step(world.heroes.map((_, id) => this.#intent(id)));
    const you = this.#drama.you ?? 0;
    return { ...world, arena: POT, you, me: world.heroes[you] };
  }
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
          { at: 10, until: 34, toward: [2.5, 0], press: [slot] },
          ...(slot === "dive" ? [{ at: 10, until: 20, move: [1, 0] as const }] : []),
        ],
      },
      { hero: hero === "tofu" ? "mochi" : "tofu", side: 1, x: 2.5, z: 0, face: Math.PI, level: 5 },
    ],
  };
}
