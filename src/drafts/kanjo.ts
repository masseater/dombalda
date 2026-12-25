import { Blueprint, joined } from "#/forge/index.ts";
import type { Draft, Kit, Piece, V3 } from "#/forge/index.ts";
import { grids, inverter, scute, tank } from "./gear/belly.ts";
import { bogie } from "./gear/bogie.ts";
import { CAB, drum, lowerJaw, skull, upperJaw } from "./gear/cab.ts";
import { claws, paw, strut } from "./gear/claw.ts";
import { coach, SHELL } from "./gear/coach.ts";
import type { Bay, Skin } from "./gear/coach.ts";
import { stump } from "./gear/coupler.ts";
import { Berth, berths } from "./gear/formation.ts";
import type { Link } from "./gear/formation.ts";
import { hornBase, hornBow, HORN_HIP, hornLower, hornUpper } from "./gear/pantograph.ts";
import { railPaints } from "./gear/rail-paints.ts";
import type { RailPaints } from "./gear/rail-paints.ts";
import { arrester, boards, conduit, cooler, dome, fuseBox } from "./gear/roofing.ts";
import type { Cooler } from "./gear/roofing.ts";
import { strand } from "./gear/strand.ts";
import { crossing, gantry, nameBoard, signal, tailLamp } from "./gear/trophies.ts";

interface Car extends Link {
  size: number;
  gap: number;
  skin: Skin;
  neck?: boolean;
}

const HEAD: V3 = [2.6, 21.1, 0];
const BIG = 1.14;
const GAPE = { up: 7, low: -15 };
const CARS: readonly Car[] = [
  { name: "n3", long: 8, yaw: 0, pitch: 36, size: 0.92, gap: 1.6, skin: "plain", neck: true },
  {
    name: "n2",
    long: 8.4,
    yaw: 0,
    pitch: 104,
    roll: 20,
    size: 0.96,
    gap: 1.65,
    skin: "ribbed",
    neck: true,
  },
  {
    name: "n1",
    long: 8.8,
    yaw: -75,
    pitch: 38,
    roll: 18,
    size: 1,
    gap: 1.7,
    skin: "coat",
    neck: true,
  },
  { name: "b1", long: 9.8, yaw: -30, pitch: 0, size: 1, gap: 1.7, skin: "ribbed" },
  { name: "b2", long: 9.8, yaw: 24, pitch: 0, size: 1, gap: 1.7, skin: "coat" },
  { name: "b3", long: 9.4, yaw: 76, pitch: 0, size: 0.97, gap: 1.6, skin: "ribbed" },
  { name: "t1", long: 8.4, yaw: 121, pitch: -5, size: 0.86, gap: 1.45, skin: "plain" },
  { name: "t2", long: 7.2, yaw: 159, pitch: -22, size: 0.74, gap: 1.25, skin: "coat" },
  { name: "t3", long: 6.2, yaw: 186, pitch: -38, size: 0.62, gap: 1, skin: "plain" },
];
const SIDES = [
  ["R", 1],
  ["L", -1],
] as const;

const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const times = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const shellOf = ({ long, gap, size }: Car) => (long - gap) / size;

interface Plan {
  b: Blueprint;
  k: Kit;
  p: RailPaints;
  berthOf: (name: string) => Berth;
}

function baysOf(shell: number, neck: boolean): Bay[] {
  const body = shell - SHELL.fold * 2;
  const door = 1.5;
  const middle = neck ? 1.9 : 2.4;
  const end = (body - door * 2 - middle) / 2;
  return [
    { wide: end, glass: "dark" },
    { wide: door, glass: "lit", door: true },
    { wide: middle, glass: "lit" },
    { wide: door, glass: "lit", door: true },
    { wide: end, glass: "dark" },
  ];
}

function carBody(k: Kit, car: Car, seed: number): Piece {
  const shell = shellOf(car);
  const { neck = false } = car;
  const spread = shell / 2 - 1.75;
  const under = neck
    ? [
        bogie(k, true).at(0, SHELL.rail, 0),
        ...[-1, 1].map((s) => scute(k, 1.2, 3.6).at(s * (shell / 2 - 1.05), SHELL.floor, 0)),
      ]
    : [
        bogie(k).at(spread, SHELL.rail, 0),
        bogie(k).at(-spread, SHELL.rail, 0),
        inverter(k, 1.8).at(0, -1.95, 1.4),
        grids(k, 1.6).at(0, -1.9, -1.4),
        tank(k, 1.7, 0.36)?.at(0, -2.2, 0),
      ];
  return joined(
    coach(k, { long: shell, skin: car.skin, right: baysOf(shell, neck), seed }),
    ...under,
    stump(k)
      .flip("x")
      .at(-shell / 2 + 0.3, -0.5, 0),
  ).grow(car.size);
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

function mouth({ b, k, p }: Plan): void {
  const at = (spot: V3): V3 => plus(HEAD, times(spot, BIG));
  const swung = (hinge: V3, turn: number, [x, y, z]: V3): V3 => {
    const a = (turn * Math.PI) / 180;
    const [dx, dy] = [x - hinge[0], y - hinge[1]];
    return [
      hinge[0] + dx * Math.cos(a) - dy * Math.sin(a),
      hinge[1] + dx * Math.sin(a) + dy * Math.cos(a),
      z,
    ];
  };
  const hung = (hinge: V3, turn: number, piece: Piece) =>
    piece.at(-hinge[0], -hinge[1], -hinge[2]).turn(0, 0, turn).grow(BIG);
  const up = (spot: V3): V3 => at(swung(CAB.upper, GAPE.up, spot));
  const low = (spot: V3): V3 => at(swung(CAB.lower, GAPE.low, spot));

  b.put("head", skull(k).grow(BIG));
  b.joint("up", "head", at(CAB.upper)).joint("low", "head", at(CAB.lower));
  b.put("up", hung(CAB.upper, GAPE.up, upperJaw(k)));
  b.put("low", hung(CAB.lower, GAPE.low, lowerJaw(k)));
  b.joint("drum", "up", up(CAB.drum));
  b.put(
    "drum",
    drum(k, ["環状", "急行", "特急", "外回り", "回送", "非常"]).turn(0, 0, GAPE.up).grow(BIG),
  );
  b.spot("head", "up", less(up([8.6, 2.4, 0]), at(CAB.upper)));
  b.spot("jaw", "low", less(low([8.6, 0.6, 0]), at(CAB.lower)));

  for (const [side, s] of SIDES) {
    const horn = {
      knee: [1.9, 1.7, 0] as V3,
      tip: [-1.2, 4.3, 0] as V3,
      half: 1.45,
      broken: side === "L",
    };
    const base: V3 = [5.3, 2.14, s * 1.15];
    const lean = s * 27;
    const spun = ([x, y, z]: V3): V3 => {
      const a = (lean * Math.PI) / 180;
      return [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
    };
    const set = (piece: Piece) => piece.turn(lean, 0, 0).turn(0, 0, GAPE.up).grow(BIG);
    const place = (spot: V3) => up(plus(base, spun(spot)));
    const [hip, knee, bow] = [`hip${side}`, `knee${side}`, `bow${side}`];
    b.put("up", set(hornBase(k)).at(...less(place([0, 0, 0]), at(CAB.upper))));
    b.joint(hip, "up", place(HORN_HIP));
    b.joint(knee, hip, place(horn.knee));
    b.joint(bow, knee, place(horn.tip));
    b.put(hip, set(hornLower(k, horn)));
    b.put(knee, set(hornUpper(k, horn)));
    b.put(bow, set(hornBow(k, horn)));
    b.spot(`${bow}!`, bow, times(spun([0, 0.2, 0]), BIG));
    const whisker: V3[] = [
      [8.6, 0.05, s * 2.42],
      [9.4, 0.1, s * 4.0],
      [9.2, -0.6, s * 5.7],
      [8.0, -1.7, s * 6.8],
      [6.2, -2.6, s * 7.1],
      [4.3, -2.7, s * 6.7],
    ];
    strand(b, k, {
      name: `wis${side}`,
      parent: "up",
      path: whisker.map(up),
      radius: 0.16,
      tip: 0.07,
      paint: p.rubber,
    });
  }
}

function arms({ b, k, berthOf }: Plan): void {
  const chest = berthOf("n2");
  for (const [side, s] of SIDES) {
    const shoulder = chest.point([-1.2, -0.9, s * 2.5]);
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
  );
}

function rooftop({ b, k, p, berthOf }: Plan): void {
  const add = (name: string, host: string, at: V3, piece: Piece) => {
    const berth = berthOf(host);
    b.joint(name, host, berth.point(at));
    b.put(name, berth.set(piece));
  };
  const top = SHELL.top;
  const fin = (name: string, host: string, x: number, shape: Cooler, tilt: number) => {
    const { size } = CARS.find((car) => car.name === host)!;
    add(name, host, [x, top * size - 0.04, 0], crest(k, p, shape, tilt).grow(size));
  };
  fin("fin1", "n3", 2.5, { long: 2.5, wide: 2.9, high: 0.8, fans: 1 }, 20);
  fin("fin2", "n3", -0.4, { long: 2.9, wide: 3.3, high: 0.95, fans: 1 }, 22);
  fin("fin3", "n2", 3.0, { long: 2.9, wide: 3.4, high: 1.0, fans: 1 }, 20);
  fin("fin4", "n2", -0.3, { long: 3.1, wide: 3.5, high: 1.1, fans: 1 }, 18);
  fin("fin5", "n1", 2.8, { long: 4.6, wide: 3.5, high: 1.05, fans: 2 }, 13);
  fin("fin6", "b1", 2.7, { long: 4.6, wide: 3.4, high: 0.95, fans: 2 }, 8);
  fin("fin7", "b2", 2.6, { long: 3.2, wide: 3.4, high: 0.95, fans: 1 }, 12);
  fin("fin8", "b3", 2.7, { long: 4.6, wide: 3.4, high: 0.9, fans: 2 }, 8);
  fin("fin9", "t1", 2.3, { long: 3.2, wide: 3.2, high: 0.9, fans: 1 }, 12);
  fin("fin10", "t2", 1.8, { long: 3.2, wide: 3, high: 0.85, fans: 1 }, 14);
  const still = (host: string, piece: Piece | null) => {
    if (!piece) return;
    const { size } = CARS.find((car) => car.name === host)!;
    b.put(host, berthOf(host).set(piece.at(0, top - 0.02, 0).grow(size)));
  };
  if (k.fine) {
    still("b1", dome(k).at(-2.9, 0, 0.9));
    still("b1", boards(k, 1.6)?.at(3.2, 0, 1.0) ?? null);
    still("b2", joined(fuseBox(k).at(-2.2, 0, 0.8), fuseBox(k).at(-2.2, 0, -0.8)));
    still("b2", arrester(k)?.at(-1.2, 0, -1.5) ?? null);
    still(
      "b2",
      conduit(
        k,
        [
          [-3.4, 0.05, 0.4],
          [-1.4, 0.1, 0.5],
          [-0.8, 0.1, 1.5],
        ],
        0.07,
      ),
    );
    still("b3", joined(dome(k).at(-2.9, 0, -0.8), dome(k).at(-2.2, 0, -0.8)));
    still("t1", joined(dome(k).at(-2.4, 0, 0.7), boards(k, 2.4)?.at(-2.4, 0, -0.7)));
    still("t3", joined(dome(k).at(1.4, 0, 0), dome(k).at(0, 0, 0), dome(k).at(-1.4, 0, 0)));
  }
  add("crown", "n3", [3.4, top * 0.92 - 0.1, 0], crossing(k).turn(0, 180, 0).turn(0, 0, 24));
  add("mast", "b1", [-3.2, top - 0.1, 0], gantry(k));
  add("lights", "b2", [-3.3, top - 0.1, -1.1], signal(k, 3).turn(0, 180, 0).at(0, 2.6, 0));
  add(
    "board",
    "b3",
    [0.2, 0.75, 2.62],
    nameBoard(k, "環状台", "かんじょうだい", ["環六橋", "外苑裏"]),
  );
}

const draft: Draft = (k) => {
  const b = new Blueprint("kanjo", k);
  b.wear = 0.42;
  const p = railPaints(k);
  const train = berths(HEAD, CARS);
  const berthOf = (name: string): Berth => train.find((each) => each.name === name)!;
  const plan: Plan = { b, k, p, berthOf };

  b.joint("head", "root", HEAD);
  b.spot("head+", "head", [CAB.nose * BIG, 0, 0]).spot("head-", "head", [0, 0, 0]);
  b.spot("head^", "head", [(CAB.nose * BIG) / 2, 1, 0]);
  CARS.forEach((car, n) => {
    const berth = berthOf(car.name);
    b.joint(car.name, "root", berth.middle);
    b.put(car.name, berth.set(carBody(k, car, n * 3)));
    berth.mark(b);
  });
  const last = CARS.at(-1)!;
  const stern = joined(
    ...[-1, 1].map((s) => tailLamp(k).at(-shellOf(last) / 2 - 0.05, 0.2, s * 1.5)),
  );
  b.put("t3", berthOf("t3").set(stern.grow(last.size)));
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
  b.stage(...car("b1"));
  b.stage("armR", "fin2");
  b.stage(...car("b2"));
  b.stage("armL", "fin4");
  b.stage(...car("b3"));
  b.stage(...car("t1"), "fin3");
  b.stage(...car("t2"), "fin5");
  b.stage("crown", "fin1");
  b.stage(...car("t3"));
  return b.stage("mast", "lights", "board");
};

export default draft;
