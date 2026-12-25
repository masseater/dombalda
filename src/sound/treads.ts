import { clamp, gap } from "#/math.ts";
import { LOTS, POST_BODY, POSTS_AT, sizeOf, TICKS } from "#/rules/index.ts";
import type { HeroId, HeroState } from "#/rules/index.ts";
import type { Ear, Tremor } from "#/stage/index.ts";
import { deepOf, spotOf, turned } from "./order.ts";
import type { Order, Rank } from "./order.ts";
import { bondOf } from "./orders.ts";
import type { Heard } from "./orders.ts";
import type { DishId } from "./pantry.ts";

const STEPS: Record<HeroId, readonly DishId[]> = {
  futo: ["futoStep0", "futoStep1", "futoStep2"],
  kanjo: ["kanjoStep0", "kanjoStep1"],
  kaitai: ["kaitaiStep0", "kaitaiStep1", "kaitaiStep2"],
};
const JOINTS = ["joint0", "joint1"] as const;
const QUAKES = ["quake0", "quake1"] as const;
const TRUSSES = ["truss0", "truss1", "truss2"] as const;
const CARS = ["car0", "car1"] as const;

const NEAR = { own: -3, mate: -11, foe: -6 } as const;
const STAMP = { from: 1.9, db: 2 } as const;
const HUGE = { from: 1.25, db: -11, per: 9, light: 0.6 } as const;
const RAIL = { every: 13, slow: 6, plain: 41 } as const;
const FALL = { high: 6.2, mid: 1.2 } as const;
const STEEL = { crash: 9.5, buckle: 5.5, small: 1, reach: 1.15, wreck: 25 } as const;

interface Ride {
  tick: number;
  x: number;
  z: number;
  far: number;
  turn: number;
}

export class Treads {
  readonly #rides = new Map<number, Ride>();
  #turn = 0;

  notice(scene: Heard, { tremors }: Ear): readonly Order[] {
    const { now } = scene;
    return [
      ...tremors.flatMap((tremor) => this.#felt(tremor, scene)),
      ...now.heroes
        .filter(({ hero, out }) => hero === "kanjo" && out === 0)
        .flatMap((hero) => this.#rolled(hero, scene)),
    ];
  }

  #felt(tremor: Tremor, scene: Heard): readonly Order[] {
    this.#turn += 1;
    if (tremor.from === "beast") return this.#stepped(tremor, scene);
    if (tremor.from === "city") return this.#landed(tremor);
    if (tremor.from === "post" && tremor.power >= STEEL.small) return this.#rang(tremor);
    const db = -8 + 8 * (tremor.power - 0.5);
    const dish = turned(CARS, this.#turn);
    return [{ dish, rank: "garnish", db, spot: spotOf(tremor), crowd: "car", echo: 0.1 }];
  }

  #stepped({ x, z, power }: Tremor, scene: Heard): readonly Order[] {
    const [hero] = scene.now.heroes.toSorted((a, b) => gap(a.x, a.z, x, z) - gap(b.x, b.z, x, z));
    if (!hero || hero.out > 0) return [];
    const near = bondOf(scene, hero.id);
    const size = sizeOf(hero.mass);
    const force = power / size;
    const rank: Rank = near === "own" ? "side" : "garnish";
    const db = NEAR[near] + 12 * Math.log10(clamp(force, 0.3, 1.6));
    const shift = deepOf(hero.mass);
    const spot = { x, z };
    if (force > STAMP.from)
      return [
        { dish: "land", rank: "side", db: NEAR[near] + STAMP.db, shift, spot, crowd: "step" },
      ];
    const dish = turned(STEPS[hero.hero], this.#turn);
    const step: Order = { dish, rank, db, shift, spot, crowd: "step", echo: 0.15 };
    if (size < HUGE.from || force < HUGE.light || near === "mate") return [step];
    const deep = HUGE.db + HUGE.per * (size - HUGE.from) + db - NEAR[near];
    return [step, { ...step, dish: turned(QUAKES, this.#turn), db: deep, crowd: "deep" }];
  }

  #landed({ x, z, power }: Tremor): readonly Order[] {
    if (power < FALL.mid) return [];
    const spot = { x, z };
    const source = LOTS.find((lot) => lot.x === x && lot.z === z);
    if (source?.kind === "gas" || source?.kind === "rail") return [];
    const shift = 1.5 - 0.5 * power;
    if (power > FALL.high)
      return [{ dish: "highLand", rank: "main", db: 0, shift, spot, carry: 170, echo: 0.6 }];
    const db = -7 + power;
    return [
      { dish: "midLand", rank: "side", db, shift, spot, carry: 90, crowd: "town", echo: 0.4 },
    ];
  }

  #rang({ x, z, power }: Tremor): readonly Order[] {
    const spot = { x, z };
    const near = POSTS_AT.find(
      (post) => gap(post.x, post.z, x, z) < POST_BODY[post.post].high * STEEL.reach,
    );
    if (!near)
      return [{ dish: turned(CARS, this.#turn), rank: "garnish", db: -6, spot, crowd: "car" }];
    const tower = near.post === "tower";
    const base = { spot, carry: tower ? 190 : 100, echo: 0.6 } as const;
    if (power >= STEEL.crash)
      return tower
        ? [{ ...base, dish: "towerLand", rank: "star", db: 2, blow: true }]
        : [
            { ...base, dish: "midLand", rank: "main", db: 0 },
            { ...base, dish: turned(TRUSSES, this.#turn), rank: "main", db: 0 },
          ];
    if (power >= STEEL.buckle)
      return [{ ...base, dish: "buckle", rank: "main", db: tower ? 0 : -5 }];
    const dish = turned(TRUSSES, this.#turn);
    return [{ ...base, dish, rank: "side", db: -11 + 3 * power, crowd: "post", echo: 0.3 }];
  }

  #rolled({ id, x, z, mass, lift }: HeroState, scene: Heard): readonly Order[] {
    const { tick } = scene.now;
    const ride = this.#rides.get(id) ?? { tick, x, z, far: 0, turn: 0 };
    const went = gap(ride.x, ride.z, x, z);
    const speed = (went * TICKS) / Math.max(1, tick - ride.tick);
    const every = RAIL.every * sizeOf(mass);
    const far = ride.far + (lift < 1 && went < every ? went : 0);
    const met = far >= every;
    this.#rides.set(id, {
      tick,
      x,
      z,
      far: met ? far - every : far,
      turn: ride.turn + Number(met),
    });
    if (!met || speed < RAIL.slow) return [];
    const near = bondOf(scene, id);
    const quick = 6 * Math.log2(clamp(speed / RAIL.plain, 0.6, 1.8));
    return [
      {
        dish: turned(JOINTS, ride.turn),
        rank: near === "own" ? "side" : "garnish",
        db: NEAR[near] - 1,
        shift: deepOf(mass) + quick,
        spot: { x, z },
        crowd: "step",
        echo: 0.15,
      },
    ];
  }
}
