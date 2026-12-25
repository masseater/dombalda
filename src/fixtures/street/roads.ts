import { clamp, wrapTurn } from "#/math.ts";
import { POST_BODY, POSTS_AT, STREETS } from "#/rules/index.ts";
import type { Dice } from "#/rules/index.ts";
import { CLOSED, SIDES } from "./layout.ts";
import type { Stand } from "./layout.ts";

export interface Spot {
  x: number;
  z: number;
}

export interface Route {
  readonly spots: readonly Spot[];
  readonly pace: readonly number[];
}

interface Arrival {
  stand: Stand;
  route: Route;
}

interface Node extends Spot {
  next: number[];
}

interface Leg extends Spot {
  long: number;
  dx: number;
  dz: number;
  lane: number;
}

type Ends = readonly [from: number, to: number];

const COLUMNS = STREETS.x.flatMap((x) => [x, -x]).toSorted((a, b) => a - b);
const CROSS = STREETS.z[1];
const [LAST, OUT, LINE] = [168, 332, 30];
const LANE = { avenue: 9.75, street: 1.3, against: 11.5 } as const;
const HALF = { avenue: 16, street: 5 } as const;
const BEND = 6.5;
const JOINS = [5, 12] as const;
const [GRIP, BRAKES, FAST] = [7.5, 8, 22];
const LOOKS = { near: 34, far: 60, away: 150 } as const;
const RUNS = 190;
const SHUT = 12;
const PASSES = 24;
const WAVERS = { first: 24, more: 40, tries: 4 } as const;

const isClosed = (x: number, side: number): boolean =>
  CLOSED.some(([u, w]) => u === x && w === side);

function laid(): readonly Node[] {
  const nodes: Node[] = [];
  const at = (x: number, z: number): number => {
    const known = nodes.findIndex((one) => one.x === x && one.z === z);
    return known < 0 ? nodes.push({ x, z, next: [] }) - 1 : known;
  };
  const road = (spots: readonly (readonly [x: number, z: number])[]): void => {
    const row = spots.map(([x, z]) => at(x, z));
    row.slice(1).forEach((here, n) => {
      nodes[row[n]!]!.next.push(here);
      nodes[here]!.next.push(row[n]!);
    });
  };
  road(COLUMNS.map((x) => [x, 0]));
  for (const x of COLUMNS)
    for (const side of SIDES)
      road([isClosed(x, side) ? LINE : 0, CROSS, LAST].map((z) => [x, side * z]));
  for (const side of SIDES)
    for (const z of [CROSS, -CROSS]) road([...STREETS.x, OUT].map((x) => [side * x, z]));
  return nodes;
}

const NODES = laid();
const ENDS: readonly Ends[] = NODES.flatMap(({ next }, a) => next.map((b) => [a, b] as const));

const isAvenue = ([a, b]: Ends): boolean => NODES[a]!.z === 0 && NODES[b]!.z === 0;

function legOf(ends: Ends): Leg {
  const [a, b] = ends.map((n) => NODES[n]!) as [Node, Node];
  const long = Math.hypot(b.x - a.x, b.z - a.z);
  const [dx, dz] = [(b.x - a.x) / long, (b.z - a.z) / long];
  return { x: a.x, z: a.z, long, dx, dz, lane: LANE[isAvenue(ends) ? "avenue" : "street"] };
}

const along = ({ x, z, dx, dz }: Leg, spot: Spot): number => (spot.x - x) * dx + (spot.z - z) * dz;

const inLane = ({ x, z, dx, dz, lane }: Leg, far: number): Spot => ({
  x: x + dx * far + dz * lane,
  z: z + dz * far - dx * lane,
});

const isShut = (a: number, b: number, c: number): boolean => {
  const [from, here, to] = [a, b, c].map((n) => NODES[n]!) as [Node, Node, Node];
  if (here.z !== 0 || from.z * to.z >= 0) return false;
  return POSTS_AT.some(({ x }) => Math.abs(x - here.x) < SHUT);
};

const clearOf = (x: number, z: number, threats: readonly Spot[]): number =>
  Math.min(LOOKS.away, ...threats.map((each) => Math.hypot(each.x - x, each.z - z)));

function roadAt(spot: Spot): Ends {
  const off = (ends: Ends): number => {
    const leg = legOf(ends);
    const far = clamp(along(leg, spot), 0, leg.long);
    const [u, w] = [leg.x + leg.dx * far, leg.z + leg.dz * far];
    return Math.hypot(spot.x - u, spot.z - w) - HALF[isAvenue(ends) ? "avenue" : "street"];
  };
  return ENDS.toSorted((p, q) => off(p) - off(q))[0]!;
}

function onward(
  way: readonly number[],
  threats: readonly Spot[],
  wavers: () => number,
): number | undefined {
  const [was, here] = way.slice(-2) as [number, number];
  return NODES[here]!.next.filter((to) => !way.includes(to) && !isShut(was, here, to))
    .map((to) => {
      const { x, z, dx, dz, long } = legOf([here, to]);
      const by = Math.min(LOOKS.far, long);
      return { to, safe: clearOf(x + dx * by, z + dz * by, threats) + wavers() };
    })
    .toSorted((p, q) => q.safe - p.safe)[0]?.to;
}

const stepsOf = (from: Spot, to: Spot): number[] => {
  const count = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z)) + 1;
  return Array.from({ length: count }, (_, n) => (n + 1) / count);
};

function bent(from: Spot, k: Spot, to: Spot): Spot[] {
  return stepsOf(from, to).map((s) => {
    const [p, q, r] = [(1 - s) * (1 - s), 2 * s * (1 - s), s * s];
    return { x: from.x * p + k.x * q + to.x * r, z: from.z * p + k.z * q + to.z * r };
  });
}

function slipped(from: Spot, to: Spot): Spot[] {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  return stepsOf(from, to).map((s) => {
    const late = s * s * (3 - 2 * s);
    const [u, w] = Math.abs(dx) > Math.abs(dz) ? [s, late] : [late, s];
    return { x: from.x + dx * u, z: from.z + dz * w };
  });
}

function evened(rough: readonly Spot[]): Spot[] {
  const out: Spot[] = [rough[0]!];
  let left = 1;
  rough.slice(1).forEach((to, n) => {
    const from = rough[n]!;
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    let gone = left;
    for (; gone <= long; gone += 1)
      out.push({
        x: from.x + ((to.x - from.x) * gone) / long,
        z: from.z + ((to.z - from.z) * gone) / long,
      });
    left = gone - long;
  });
  return out;
}

function paced(spots: readonly Spot[]): number[] {
  const turns = spots.slice(1).map((to, n) => Math.atan2(to.z - spots[n]!.z, to.x - spots[n]!.x));
  const pace = spots.map((_, n) => {
    const bend = n > 0 && n < turns.length ? Math.abs(wrapTurn(turns[n]! - turns[n - 1]!)) : 0;
    return Math.min(FAST, Math.sqrt(GRIP / Math.max(bend, 0.01)));
  });
  pace[pace.length - 1] = 0;
  for (let n = pace.length - 2; n >= 0; n--)
    pace[n] = Math.min(pace[n]!, Math.sqrt(pace[n + 1]! ** 2 + 2 * BRAKES));
  return pace;
}

function sided(leg: Leg, { x, z }: Spot): Leg {
  const left = (x - leg.x) * leg.dz - (z - leg.z) * leg.dx;
  return leg.lane === LANE.avenue && left < 0 ? { ...leg, lane: -LANE.against } : leg;
}

function drawn(from: Spot, way: readonly number[], short: number): Route {
  const rough: Spot[] = [from];
  const legs = way.slice(1).map((to, n) => legOf([way[n]!, to]));
  legs[0] = sided(legs[0]!, from);
  legs.forEach((leg, n) => {
    const next = legs[n + 1];
    const across = next ? next.dz * leg.dx - next.dx * leg.dz : 0;
    const corner = leg.long + across * (next?.lane ?? 0);
    const stop = next ? corner - Math.abs(across) * BEND : leg.long - short;
    const gone = () => along(leg, rough.at(-1)!);
    if (n === 0) rough.push(...slipped(from, inLane(leg, gone() + clamp(stop - gone(), ...JOINS))));
    if (stop > gone() + 0.5) rough.push(...slipped(rough.at(-1)!, inLane(leg, stop)));
    if (!next || across === 0) return;
    const k = inLane(leg, corner);
    const out = { x: k.x + next.dx * BEND, z: k.z + next.dz * BEND };
    rough.push(...bent(rough.at(-1)!, k, out));
  });
  const spots = evened(rough);
  return { spots, pace: paced(spots) };
}

const touches = ({ spots }: Route): boolean =>
  spots.some(({ x, z }) =>
    POSTS_AT.some((post) => Math.hypot(post.x - x, post.z - z) < POST_BODY[post.post].radius + 1),
  );

export function escape(from: Spot, threats: readonly Spot[], dice: Dice): Route {
  let route = fled(from, threats, dice, WAVERS.first);
  for (let n = 1; n < WAVERS.tries && touches(route); n++)
    route = fled(from, threats, dice, WAVERS.first + n * WAVERS.more);
  return route;
}

function fled(from: Spot, threats: readonly Spot[], dice: Dice, wavers: number): Route {
  const safe = (ends: Ends): number => {
    const { dx, dz } = legOf(ends);
    return clearOf(from.x + dx * LOOKS.near, from.z + dz * LOOKS.near, threats);
  };
  const [a, b] = roadAt(from);
  const way = safe([a, b]) >= safe([b, a]) ? [a, b] : [b, a];
  const first = NODES[way[1]!]!;
  let long = Math.hypot(first.x - from.x, first.z - from.z);
  while (long < RUNS || NODES[way.at(-1)!]!.z === 0) {
    const to = onward(way, threats, () => dice.between(0, wavers));
    if (to === undefined) break;
    long += legOf([way.at(-1)!, to]).long;
    way.push(to);
  }
  return drawn(from, way, dice.between(4, 18));
}

const nodeAt = (x: number, z: number): number =>
  NODES.findIndex((one) => one.x === x && one.z === z);

interface Mouth {
  x: number;
  side: number;
}

const MOUTHS: readonly Mouth[] = COLUMNS.flatMap((x) =>
  SIDES.filter((side) => !isClosed(x, side)).map((side) => ({ x, side })),
);

const inFrom = ({ x, side }: Mouth): number[] => [LAST, CROSS, 0].map((z) => nodeAt(x, side * z));

function entered(mouth: Mouth, way: readonly number[]): Arrival | null {
  const { x, side } = mouth;
  const from = { x: x - side * LANE.street, z: side * LAST };
  const route = drawn(from, [...inFrom(mouth), ...way], 12);
  return touches(route) ? null : { stand: { ...from, face: (-side * Math.PI) / 2 }, route };
}

export function arrival(toward: Spot, dice: Dice): Arrival | null {
  const far = ({ x }: Mouth): number => Math.abs(x - toward.x);
  const mouth = dice.pick(MOUTHS.toSorted((a, b) => far(a) - far(b)).slice(0, 4));
  const beyond = COLUMNS[COLUMNS.indexOf(mouth.x) + (mouth.x < toward.x ? 1 : -1)];
  return entered(mouth, beyond === undefined ? [] : [nodeAt(beyond, 0)]);
}

export function dash(past: Spot, dice: Dice): Arrival | null {
  const way = dice.pick(SIDES);
  const off = ({ x }: Mouth): number => (x - past.x) * way;
  const line = MOUTHS.toSorted((a, b) => off(a) - off(b) || dice.next() - 0.5);
  const from = line.findLast((mouth) => off(mouth) < -PASSES);
  const to = line.find((mouth) => off(mouth) > PASSES);
  if (!from || !to) return null;
  const between = COLUMNS.filter((x) => (x - from.x) * way > 0 && (to.x - x) * way > 0);
  const along = between.toSorted((a, b) => (a - b) * way).map((x) => nodeAt(x, 0));
  return entered(from, [...along, ...inFrom(to).toReversed()]);
}
