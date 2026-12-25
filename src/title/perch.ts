import type { RoomCard } from "#/net/index.ts";
import type { HeroId, Snapshot } from "#/rules/index.ts";
import { createWorld } from "#/sim/index.ts";
import type { Stage } from "#/stage/index.ts";

const CLOCKS = { day: 72, dusk: 206, night: 300 } as const;
type Sky = keyof typeof CLOCKS;

interface Pose {
  mass: number;
  faces: number;
  far: number;
  side: number;
}

const POSES: Record<HeroId, Pose> = {
  futo: { mass: 1550, faces: 16, far: 2.2, side: -0.38 },
  kanjo: { mass: 1280, faces: 30, far: 2.6, side: -0.52 },
  kaitai: { mass: 1550, faces: 36, far: 2.25, side: -0.44 },
};
const GONE = 99;
const GROWS = { from: 0.45, to: 0.94, waits: 0.35, takes: 1.5 } as const;
const VIEW = { turn: 171, swings: 13, takes: 48, tilt: -8.5 } as const;
const WIDE = { aim: 0.42, wide: 42 } as const;
const TALL = { aim: 0.44, wide: 58, side: 0 } as const;

function hourNow(now = new Date()): Sky {
  const hour = now.getHours() + now.getMinutes() / 60;
  if (hour >= 6 && hour < 16) return "day";
  return hour >= 4.5 && hour < 18.5 ? "dusk" : "night";
}

export class Perch {
  readonly #stage: Stage;
  readonly #sky: Sky;
  #world: Snapshot | undefined;
  #you = 0;
  #age = 0;
  #clock = 0;

  constructor(stage: Stage, sky: Sky = hourNow()) {
    this.#stage = stage;
    this.#sky = sky;
  }

  stand({ seats, you }: RoomCard): void {
    const world = createWorld({ seed: 1, seats });
    world.flow = { ...world.flow, phase: "day", clock: CLOCKS[this.#sky] };
    for (const hero of world.heroes)
      if (hero.id === you) {
        const { mass, faces } = POSES[hero.hero];
        const face = ((VIEW.turn + faces) * Math.PI) / 180;
        Object.assign(hero, { x: 0, z: 0, face, cap: Math.round(mass / GROWS.to) });
      } else hero.out = GONE;
    this.#world = world;
    this.#you = you;
    this.#age = 0;
    this.#stage.reset(world);
  }

  draw(secs: number, tall: boolean): void {
    const world = this.#world;
    if (!world) return;
    this.#age += secs;
    this.#clock += secs;
    const own = world.heroes[this.#you]!;
    const grown = Math.min(1, Math.max(0, (this.#age - GROWS.waits) / GROWS.takes));
    own.mass = own.cap * (GROWS.from + (GROWS.to - GROWS.from) * grown);
    const sway = Math.sin((this.#clock / VIEW.takes) * Math.PI * 2);
    const { far, side } = POSES[own.hero];
    this.#stage.chase.orbit = {
      turn: VIEW.turn + sway * VIEW.swings,
      tilt: VIEW.tilt,
      far,
      side,
      ...(tall ? TALL : WIDE),
    };
    this.#stage.show({ was: world, now: world, share: 1 }, secs, this.#you, null);
    this.#stage.render();
  }

  close(): void {
    this.#stage.chase.orbit = null;
  }
}
