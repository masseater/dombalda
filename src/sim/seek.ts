import { atan2, cos, gap, sin, wrapTurn } from "#/math.ts";
import {
  BODY,
  inside,
  lotsNear,
  MOB_BODY,
  nearestIn,
  NOBODY,
  POST_BODY,
  sizeOf,
  TRAIN_RULE,
} from "#/rules/index.ts";
import type { Area, HeroState, Move, Side, Snapshot, Spot } from "#/rules/index.ts";
import type { Body, Found } from "./body.ts";
import { besideTrain, running } from "./trains.ts";

export type Sight = Pick<Snapshot, "heroes" | "mobs" | "posts" | "town" | "trains">;

const PRESS = 2;
const ALERT = 34;
const wideOf = ({ mass }: { mass: number }) => BODY.radius * sizeOf(mass);

function alone(world: Sight, body: Body): boolean {
  return !world.heroes.some(
    (foe) =>
      foe.side !== body.side &&
      foe.mass > 0 &&
      gap(foe.x, foe.z, body.x, body.z) < ALERT + wideOf(foe) + wideOf(body),
  );
}

export function sought(world: Sight, body: Body, face: number, move: Move): Found | undefined {
  const own = wideOf(body);
  const size = sizeOf(body.mass);
  const far = Math.max(BODY.contact * size, (move.lunge ?? 0) + move.reach / 2) + BODY.lean * size;
  let best: Found | undefined;
  let least = Infinity;
  let meal = false;
  const weigh = (
    x: number,
    z: number,
    radius: number,
    bias: number,
    id: number,
    rest = 3 * size,
  ) => {
    const out = Math.max(0, gap(x, z, body.x, body.z) - radius - own);
    if (out > far) return;
    const turn = atan2(z - body.z, x - body.x);
    const off = Math.abs(wrapTurn(turn - face));
    if (off > BODY.wide && out > 4 * size) return;
    const cost = out * 0.6 + off * 26 + bias;
    if (cost >= least) return;
    least = cost;
    best = { face: turn, far: Math.max(0, out - rest), x, z, meal };
    body.prey = id;
  };
  body.prey = NOBODY;
  for (const hero of world.heroes) {
    if (hero.side === body.side || hero.mass <= 0) continue;
    const wide = wideOf(hero);
    weigh(hero.x, hero.z, wide, 0, hero.id, (own + wide) * (BODY.apart - 1) - PRESS * size);
  }
  for (const post of world.posts)
    if (post.side !== body.side && post.hp > 0 && !post.shut)
      weigh(post.x, post.z, POST_BODY[post.post].radius, 14, post.id);
  for (const train of world.trains) {
    const spot = besideTrain(train, body.x);
    if (running(train)) weigh(spot.x, spot.z, TRAIN_RULE.wide, 10, train.id);
  }
  for (const mob of world.mobs)
    if (mob.side !== body.side) weigh(mob.x, mob.z, MOB_BODY[mob.mob].radius, 22, mob.id);
  if (best) return best;
  meal = alone(world, body);
  const ahead = 14 * size;
  for (const lot of lotsNear(body.x + cos(face) * ahead, body.z + sin(face) * ahead, 26 * size)) {
    if (world.town[lot.id] === 0) continue;
    const near = nearestIn(lot, body.x, body.z);
    weigh(near.x, near.z, 0, 40, NOBODY);
  }
  return best;
}

export function nearestFoe<T extends HeroState>(
  heroes: readonly T[],
  by: Spot & { side: Side },
  area: Area,
  open: (hero: T) => boolean,
): { foe: T; far: number } | undefined {
  let best: { foe: T; far: number } | undefined;
  for (const foe of heroes) {
    if (foe.side === by.side || foe.mass <= 0 || !open(foe)) continue;
    if (!inside(area, by, foe.x, foe.z, wideOf(foe))) continue;
    const far = gap(foe.x, foe.z, by.x, by.z);
    if (!best || far < best.far) best = { foe, far };
  }
  return best;
}
