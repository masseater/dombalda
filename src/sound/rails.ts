import { clamp } from "#/math.ts";
import { RAIL, TICKS, TRAIN_LONG, TRAIN_RULE } from "#/rules/index.ts";
import type { TrainState } from "#/rules/index.ts";
import type { Ear } from "#/stage/index.ts";
import type { Order, Spot } from "./order.ts";
import type { Heard } from "./orders.ts";

const TOLL = { every: 0.52, loud: -5, calm: -12, calms: 4, carry: 150 } as const;
const AXLES = { apart: 4.5, near: 0.05, wide: 0.2, slow: 3, carry: 55 } as const;
const BRAKES = { within: 1.05, secs: 2.5 } as const;

export function besides({ x, way, line }: TrainState, ear: Pick<Ear, "x">): Spot {
  const tail = x - way * TRAIN_LONG;
  return { x: clamp(ear.x, Math.min(x, tail), Math.max(x, tail)), z: line * RAIL.z };
}

interface Ride {
  tolled: number;
  tick: number;
  far: number;
  braked: boolean;
}

export class Rails {
  readonly #rides = new Map<number, Ride>();

  notice({ now }: Heard, ear: Ear): readonly Order[] {
    return now.trains.flatMap((train) => {
      const known = this.#rides.get(train.id);
      const ride = known ?? { tolled: 0, tick: now.tick, far: 0, braked: false };
      this.#rides.set(train.id, ride);
      const secs = clamp((now.tick - ride.tick) / TICKS, 0, 0.3);
      ride.tick = now.tick;
      return [
        ...this.#tolls(train, ride, ear, now.tick),
        ...this.#axles(train, ride, ear, secs),
        ...this.#brakes(train, ride, ear),
      ];
    });
  }

  *#tolls({ run, line, born }: TrainState, ride: Ride, ear: Ear, tick: number): Generator<Order> {
    if (run !== "due" && run !== "come") return;
    const since = (tick - born) / TICKS + (run === "come" ? TRAIN_RULE.bell : 0);
    if (since < ride.tolled * TOLL.every) return;
    const turn = ride.tolled;
    ride.tolled = Math.floor(since / TOLL.every) + 1;
    yield {
      dish: turn % 2 ? "toll1" : "toll0",
      rank: "side",
      db: turn < TOLL.calms ? TOLL.loud : TOLL.calm,
      spot: { x: ear.x, z: line * RAIL.z },
      carry: TOLL.carry,
      echo: 0.5,
    };
  }

  *#axles(train: TrainState, ride: Ride, ear: Ear, secs: number): Generator<Order> {
    const { pace, run } = train;
    if (run === "due" || run === "wreck" || pace < AXLES.slow) return;
    ride.far += pace * secs;
    if (ride.far < TRAIN_RULE.car) return;
    ride.far %= TRAIN_RULE.car;
    const spot = besides(train, ear);
    const shift = -4 + 4 * (pace / TRAIN_RULE.pace);
    const quiet = 8 * (1 - pace / TRAIN_RULE.pace);
    const shared = { rank: "garnish", shift, spot, carry: AXLES.carry, echo: 0.3 } as const;
    const late = clamp(AXLES.apart / pace, AXLES.near, AXLES.wide);
    yield { ...shared, dish: "axle0", db: -4 - quiet, crowd: "axle" };
    yield { ...shared, dish: "axle1", db: -2 - quiet, late, crowd: "axle" };
  }

  *#brakes({ x, way, line, run, pace }: TrainState, ride: Ride, ear: Ear): Generator<Order> {
    if (ride.braked || run !== "come") return;
    const left = (way * TRAIN_LONG) / 2 - x;
    const brakes = TRAIN_RULE.pace ** 2 / 2 / TRAIN_RULE.brake;
    if (left * way > brakes * BRAKES.within || pace < 1) return;
    ride.braked = true;
    const spot = { x: clamp(ear.x, x - 60, x + 60), z: line * RAIL.z };
    const until = Math.min(BRAKES.secs, pace / TRAIN_RULE.brake) + 0.1;
    yield { dish: "trainBrake", rank: "side", db: -4, spot, carry: 110, until, echo: 0.6 };
  }
}
