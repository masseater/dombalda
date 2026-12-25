import { Blueprint, joined } from "#/forge/index.ts";
import type { Draft, Kit, Piece, V3 } from "#/forge/index.ts";
import { CAB, drum, lowerJaw, skull, upperJaw } from "./gear/railway/cab.ts";
import { carriage, shellOf } from "./gear/railway/carriage.ts";
import type { Car } from "./gear/railway/carriage.ts";
import { claws, paw, strut } from "./gear/railway/claw.ts";
import { SHELL } from "./gear/railway/coach.ts";
import { Berth, berths } from "./gear/railway/formation.ts";
import { roofNumber } from "./gear/railway/marks.ts";
import { morsel } from "./gear/railway/morsel.ts";
import { hornBase, hornBow, HORN_HIP, hornLower, hornUpper } from "./gear/railway/pantograph.ts";
import { railPaints } from "./gear/railway/paints.ts";
import type { RailPaints } from "./gear/railway/paints.ts";
import {
  arrester,
  boards,
  conduit,
  cooler,
  dome,
  fuseBox,
  louvre,
} from "./gear/railway/roofing.ts";
import type { Cooler } from "./gear/railway/roofing.ts";
import { strand } from "./gear/railway/strand.ts";
import {
  BOARD,
  crossing,
  gantry,
  nameBoard,
  railTail,
  signal,
  tailLamp,
  WINK,
  winker,
} from "./gear/railway/trophies.ts";

const HEAD: V3 = [2.2, 21.7, 0];
const BIG = 1.48;
const HORN = 1.26;
const CROWN = 1.15;
const BOUND = ["環状", "急行", "特急", "外回り", "回送", "非常"];
const GAPE = { up: 7, low: -15 };
const NAPE = { pitch: 36, size: 1.1, gap: 1.75 };
const CARS: readonly Car[] = [
  { name: "n3", long: 8.2, yaw: 0, ...NAPE, skin: "plain", neck: true },
  {
    name: "n2",
    long: 8.5,
    yaw: 0,
    pitch: 104,
    roll: 20,
    size: 1.06,
    gap: 1.75,
    skin: "ribbed",
    neck: true,
  },
  {
    name: "n1",
    long: 8.9,
    yaw: -75,
    pitch: 38,
    roll: 18,
    size: 1.06,
    gap: 1.75,
    skin: "banded",
    neck: true,
  },
  { name: "b1", long: 9.9, yaw: -30, pitch: 0, size: 1.1, gap: 1.8, skin: "ribbed" },
  { name: "b2", long: 9.9, yaw: 24, pitch: 0, size: 1.1, gap: 1.8, skin: "banded" },
  { name: "b3", long: 9.5, yaw: 76, pitch: 0, size: 1.05, gap: 1.7, skin: "ribbed" },
  { name: "t1", long: 8.4, yaw: 121, pitch: -5, size: 0.94, gap: 1.5, skin: "plain" },
  { name: "t2", long: 7.2, yaw: 159, pitch: -22, size: 0.8, gap: 1.3, skin: "banded", short: true },
  {
    name: "t3",
    long: 6.2,
    yaw: 186,
    pitch: -38,
    size: 0.67,
    gap: 1.05,
    skin: "plain",
    short: true,
  },
];
const SIDES = [
  ["R", 1],
  ["L", -1],
] as const;

const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const times = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const turned = (degrees: number) => {
  const a = (degrees * Math.PI) / 180;
  return [Math.cos(a), Math.sin(a)] as const;
};

interface Plan {
  b: Blueprint;
  k: Kit;
  p: RailPaints;
  berthOf: (name: string) => Berth;
}

const RING: readonly (readonly [number, number])[] = [
  [-1.35, 1.2],
  [-1.35, 1.75],
  [-0.9, 2.0],
  [1.2, 2.0],
  [1.75, 1.65],
  [2.05, 0.9],
];

function ring(x: number, wide: number, size: number): V3[] {
  const half = RING.map(([y, z]): V3 => [
    x * size,
    (0.25 + (y - 0.25) * wide) * size,
    z * wide * size,
  ]);
  return [...half, ...half.toReversed().map(([a, y, z]): V3 => [a, y, -z])];
}

const FOLDS = {
  front: [
    [0.35, 0.9],
    [0, 1.03],
    [-0.14, 0.9],
    [-0.28, 1.03],
    [-0.42, 0.9],
  ],
  waist: [
    [0.28, 1.03],
    [0.14, 0.9],
    [0, 1.03],
    [-0.14, 0.9],
    [-0.28, 1.03],
  ],
  rear: [
    [0.42, 0.9],
    [0.28, 1.03],
    [0.14, 0.9],
    [0, 1.03],
    [-0.35, 0.9],
  ],
} as const;
const PLAIN = [[0, 1]] as const;

function gangways({ b, k, p, berthOf }: Plan): void {
  const lead = { name: "head", size: BIG * 0.94, gap: 1.7 * BIG };
  const front = new Berth(plus(HEAD, [5, 0, 0]), { name: "head", long: 10, yaw: 0, pitch: 0 });
  CARS.forEach((car, n) => {
    const before = n ? CARS[n - 1]! : lead;
    const own = berthOf(car.name);
    const ahead = n ? berthOf(before.name) : front;
    const [a, c] = [`${car.name}a`, `${car.name}b`];
    const size = (before.size + car.size) / 2;
    const waist = ahead.halfway(own);
    const back = own.long / 2 - car.gap / 2;
    b.joint(a, "root", plus(own.front, ahead.turned([before.gap / 2, 0, 0])));
    b.joint(c, "root", own.front);
    b.spot(`${c}+`, c, waist.turned([1, 0, 0])).spot(`${c}^`, c, waist.turned([0, 1, 0]));
    const folds = (kind: keyof typeof FOLDS) => (k.fine ? FOLDS[kind] : PLAIN);
    const rings = [
      ...folds("front").map(([x, wide]) => ({
        bone: a,
        line: ring(x, wide, before.size).map((at) => ahead.turned(at)),
      })),
      ...folds("waist").map(([x, wide]) => ({
        bone: c,
        line: ring(x, wide, size).map((at) => waist.turned(at)),
      })),
      ...folds("rear").map(([x, wide]) => ({
        bone: car.name,
        line: ring(x, wide, car.size).map(([dx, y, z]) => own.turned([dx + back, y, z])),
      })),
    ];
    b.bellows(rings, p.pleat, 24);
  });
}

const at = (spot: V3): V3 => plus(HEAD, times(spot, BIG));

function swung(hinge: V3, degrees: number, [x, y, z]: V3): V3 {
  const [c, s] = turned(degrees);
  const [dx, dy] = [x - hinge[0], y - hinge[1]];
  return at([hinge[0] + dx * c - dy * s, hinge[1] + dx * s + dy * c, z]);
}

const up = (spot: V3) => swung(CAB.upper, GAPE.up, spot);
const low = (spot: V3) => swung(CAB.lower, GAPE.low, spot);

function mouth(plan: Plan): void {
  const { b, k } = plan;
  const hung = (hinge: V3, turn: number, piece: Piece) =>
    piece.at(-hinge[0], -hinge[1], -hinge[2]).turn(0, 0, turn).grow(BIG);
  b.put("head", skull(k).grow(BIG));
  b.joint("up", "head", at(CAB.upper)).joint("low", "head", at(CAB.lower));
  b.put("up", hung(CAB.upper, GAPE.up, upperJaw(k)));
  b.put("low", hung(CAB.lower, GAPE.low, lowerJaw(k)));
  b.joint("meal", "up", up([7.1, -0.6, 0]));
  b.put("meal", morsel(k).turn(9, 12, -8).grow(BIG));
  b.joint("drum", "up", up(CAB.drum));
  b.put("drum", drum(k, BOUND).turn(0, 0, GAPE.up).grow(BIG));
  b.spot("head", "up", less(up([8.6, 2.4, 0]), at(CAB.upper)));
  for (const [side, s] of SIDES)
    b.spot(`eye${side}`, "up", less(up([CAB.nose + 0.2, 0.78, s * 1.66]), at(CAB.upper)));
  b.spot("jaw", "low", less(low([8.6, 0.6, 0]), at(CAB.lower)));
  for (const [side, s] of SIDES) {
    horn(plan, side, s);
    hair(plan, side, s);
  }
}

function horn({ b, k }: Plan, side: string, s: number): void {
  const shape = {
    knee: [1.9, 1.7, 0] as V3,
    tip: [-1.2, 4.3, 0] as V3,
    half: 1.45,
    broken: side === "L",
  };
  const lean = s * 32;
  const [c, n] = turned(lean);
  const spun = ([x, y, z]: V3): V3 => times([x, y * c - z * n, y * n + z * c], HORN);
  const set = (piece: Piece) =>
    piece
      .turn(lean, 0, 0)
      .turn(0, 0, GAPE.up)
      .grow(BIG * HORN);
  const place = (spot: V3) => up(plus([5.5, 2.32, s * 1.18], spun(spot)));
  const [hip, knee, bow] = [`hip${side}`, `knee${side}`, `bow${side}`];
  b.put("up", set(hornBase(k)).at(...less(place([0, 0, 0]), at(CAB.upper))));
  b.joint(hip, "up", place(HORN_HIP));
  b.joint(knee, hip, place(shape.knee));
  b.joint(bow, knee, place(shape.tip));
  b.put(hip, set(hornLower(k, shape)));
  b.put(knee, set(hornUpper(k, shape)));
  b.put(bow, set(hornBow(k, shape)));
  b.spot(`${bow}!`, bow, times(spun([0, 0.2, 0]), BIG));
}

function hair({ b, k, p }: Plan, side: string, s: number): void {
  const plug = () => (k.fine ? k.block(0.7, 0.42, 0.42, p.frame, 0, 0).at(0.2, 0, 0) : null);
  const whisker: V3[] = [
    [8.6, 0.05, s * 2.42],
    [9.4, 0.1, s * 4.0],
    [9.2, -0.6, s * 5.7],
    [8.0, -1.7, s * 6.8],
    [6.2, -2.6, s * 7.1],
    [4.3, -2.7, s * 6.7],
  ];
  const mane: V3[] = [
    [1.3, 2.05, s * 1.5],
    [-0.2, 3.0, s * 2.1],
    [-2.4, 2.7, s * 2.9],
    [-4.7, 1.0, s * 3.2],
  ];
  const lock: V3[] = [
    [1.2, 1.0, s * 2.42],
    [-0.2, 1.5, s * 3.4],
    [-2.0, 0.7, s * 4.1],
    [-3.6, -1.2, s * 4.1],
  ];
  strand(b, k, {
    name: `wis${side}`,
    parent: "up",
    path: whisker.map(up),
    links: 7,
    radius: 0.15,
    tip: 0.06,
    paint: p.rubber,
  });
  strand(b, k, {
    name: `mane${side}`,
    parent: "head",
    path: mane.map(at),
    links: 4,
    radius: 0.24,
    tip: 0.15,
    paint: p.rubber,
    plug: plug(),
  });
  strand(b, k, {
    name: `lock${side}`,
    parent: "head",
    path: lock.map(at),
    links: 4,
    radius: 0.2,
    tip: 0.12,
    paint: p.copper,
    plug: plug(),
  });
}

function arms({ b, k, berthOf }: Plan): void {
  const chest = berthOf("n2");
  for (const [side, s] of SIDES) {
    const shoulder = chest.point([-1.2, -0.9, s * 2.6]);
    const elbow = plus(shoulder, [-1.4, -2.7, s * 3]);
    const wrist = plus(elbow, [4.6, -1, s * -0.7]);
    const [upper, lower] = [less(elbow, shoulder), less(wrist, elbow)];
    b.joint(`arm${side}`, "n2", shoulder).joint(`fore${side}`, `arm${side}`, elbow);
    b.joint(`paw${side}`, `fore${side}`, wrist);
    b.joint(`claw${side}`, `paw${side}`, plus(wrist, [1.2, 0, 0]));
    b.put(`arm${side}`, strut(k, Math.hypot(...upper), 0.66).aim([0, 0, 0], upper));
    b.put(`fore${side}`, strut(k, Math.hypot(...lower), 0.56).aim([0, 0, 0], lower));
    b.put(`paw${side}`, paw(k)).put(`claw${side}`, claws(k));
    b.spot(`fist${side}`, `claw${side}`, [2.2, 0, 0]);
  }
}

function crest(k: Kit, p: RailPaints, shape: Cooler, tilt: number): Piece {
  const { long, wide } = shape;
  const rise = long * Math.sin((tilt * Math.PI) / 180);
  const duct = k.prism(
    [
      [0, -0.08],
      [-long * 0.94, -0.08],
      [-long * 0.94, rise + 0.05],
    ],
    wide * 0.78,
    p.vent,
    { bevel: 0, wear: 0 },
  );
  return joined(
    cooler(k, shape)
      .at(-long / 2, 0, 0)
      .turn(0, 0, -tilt),
    duct,
    louvre(k, wide * 0.7, rise * 0.86).at(-long * 0.94 - 0.02, rise * 0.46, 0),
  );
}

type Fin = readonly [host: string, x: number, tilt: number, shape: Cooler];
const FINS: readonly Fin[] = [
  ["n3", 0.4, 27, { long: 2.9, wide: 3.4, high: 1, fans: 1 }],
  ["n2", 2.8, 28, { long: 2.7, wide: 3.6, high: 1.05, fans: 1 }],
  ["n2", 0, 26, { long: 2.8, wide: 3.7, high: 1.15, fans: 1 }],
  ["n1", 2.7, 19, { long: 4.4, wide: 3.7, high: 1.1, fans: 2 }],
  ["b1", 2.9, 13, { long: 4.4, wide: 3.5, high: 1, fans: 2 }],
  ["b2", 2.9, 18, { long: 3, wide: 3.5, high: 1.05, fans: 1 }],
  ["b3", 2.9, 12, { long: 4.4, wide: 3.5, high: 0.95, fans: 2 }],
  ["t1", 2.6, 17, { long: 3, wide: 3.3, high: 0.95, fans: 1 }],
  ["t2", 2.2, 19, { long: 2.9, wide: 3.1, high: 0.9, fans: 1 }],
];
const PIPE: readonly V3[] = [
  [-3, 0.05, 0.4],
  [-1.8, 0.12, 0.3],
  [-1.4, 0.1, 1.5],
];

function rooftop({ b, k, p, berthOf }: Plan): void {
  const { top } = SHELL;
  const sizeOf = (host: string) => CARS.find((car) => car.name === host)!.size;
  const add = (name: string, host: string, spot: V3, piece: Piece) => {
    const berth = berthOf(host);
    b.joint(name, host, berth.point(spot));
    b.put(name, berth.set(piece));
  };
  FINS.forEach(([host, x, tilt, shape], n) => {
    const size = sizeOf(host);
    add(`fin${n + 1}`, host, [x, top * size - 0.04, 0], crest(k, p, shape, tilt).grow(size));
  });
  const still = (host: string, ...pieces: (Piece | null | undefined)[]) => {
    if (!k.fine) return;
    const own = joined(...pieces).at(0, top - 0.02, 0);
    b.put(host, berthOf(host).set(own.grow(sizeOf(host))));
  };
  still("b1", dome(k).at(-2.1, 0, 0.9), arrester(k)?.at(-2.2, 0, -1.4));
  still("b2", roofNumber(k, "環6", 2.6)?.at(-1.45, -top + 0.02, 0));
  const fuses = [-0.8, 0.8].map((z) => fuseBox(k).at(-2.3, 0, z));
  still("b3", ...fuses, conduit(k, PIPE, 0.07));
  still("t1", roofNumber(k, "環8", 2.4)?.at(-1.95, -top + 0.02, 0));
  still("t2", dome(k).at(-1.6, 0, 0.7), boards(k, 2)?.at(-1.7, 0, -0.7));
  still("t3", ...[1.4, 0, -1.4].map((x) => dome(k).at(x, 0, 0)));

  const tilt = -24;
  const [c, n] = turned(tilt);
  const stood = (piece: Piece) => piece.turn(0, 180, 0).turn(0, 0, tilt).grow(CROWN);
  const nape = berthOf("n3");
  const root: V3 = [2.5, top - 0.1, 0];
  add("crown", "n3", root, stood(crossing(k)));
  const hung = (name: string, aside: number, piece: Piece) => {
    const spot = times([-WINK.high * n, WINK.high * c, aside], CROWN);
    b.joint(name, "crown", plus(nape.point(root), nape.turned(spot)));
    b.put(name, nape.set(stood(piece)));
  };
  hung("tag", 0, drum(k, BOUND).grow(BOARD.size));
  for (const [side, s] of SIDES) hung(`wink${side}`, s * WINK.side, winker(k));
  add("mast", "b1", [-3.1, top + 0.1, 0], gantry(k));
  add("lights", "b2", [-2.9, top, -1.7], signal(k, 3).turn(0, 180, 0).at(0, 2.6, 0));
  add(
    "board",
    "b3",
    [0.2, 0.75, 2.86],
    nameBoard(k, "環状台", "かんじょうだい", ["環六橋", "外苑裏"]),
  );
}

function stern({ b, k, berthOf }: Plan): void {
  const car = CARS.at(-1)!;
  const end = -shellOf(car) / 2;
  const lamps = [-1, 1].map((s) => tailLamp(k).at(end - 0.05, 0.4, s * 1.75));
  const rails = railTail(k)
    .grow(1.05 / car.size)
    .at(end + 0.5, 0, 0);
  const own = berthOf(car.name);
  b.put(car.name, own.set(joined(...lamps, rails).grow(car.size)));
  for (const [side, s] of SIDES)
    b.spot(`stop${side}`, car.name, own.turned(times([end - 0.3, 0.4, s * 1.75], car.size)));
}

const draft: Draft = (k) => {
  const b = new Blueprint("kanjo", k);
  b.wear = 0.42;
  b.hollow = true;
  const train = berths(HEAD, CARS);
  const berthOf = (name: string): Berth => train.find((each) => each.name === name)!;
  const plan: Plan = { b, k, p: railPaints(k), berthOf };

  b.joint("head", "root", HEAD);
  b.spot("head+", "head", [CAB.nose * BIG, 0, 0]).spot("head-", "head", [0, 0, 0]);
  b.spot("head^", "head", [(CAB.nose * BIG) / 2, 1, 0]);
  CARS.forEach((car, n) => {
    const berth = berthOf(car.name);
    b.joint(car.name, "root", berth.middle);
    b.put(car.name, berth.set(carriage(k, car, n)));
    berth.mark(b);
  });
  stern(plan);
  gangways(plan);
  mouth(plan);
  arms(plan);
  rooftop(plan);

  b.spot("chest", "n2", berthOf("n2").turned([0, -2.6, 0]));
  b.spot("back", "n1", berthOf("n1").turned([0, 3, 0]));
  for (const [side, s] of SIDES)
    b.spot(`foot${side}`, "b1", berthOf("b1").turned([2, SHELL.rail, s * 1.6]));
  b.spot("tail", "t3", berthOf("t3").turned([-3, 0, 0]));

  const car = (name: string, ...more: string[]) => [name, `${name}a`, `${name}b`, ...more];
  b.stage("crown", "fin1");
  b.stage(...car("b1"));
  b.stage("armR", "fin2");
  b.stage(...car("b2"));
  b.stage("armL", "fin3");
  b.stage(...car("b3"));
  b.stage(...car("t1"), "fin4");
  b.stage(...car("t2"));
  b.stage(...car("t3"));
  return b.stage("mast", "lights", "board");
};

export default draft;
