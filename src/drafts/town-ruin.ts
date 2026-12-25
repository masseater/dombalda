import { Blueprint } from "#/forge/index.ts";
import type { Draft, Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { chipped, paintsOf, roll, shard, spikes } from "./gear/debris.ts";
import type { Paints } from "./gear/debris.ts";

type Grade = "near" | "middle" | "far";

interface Lump {
  at: V3;
  size: number;
  tone: number;
  turn: V3;
}

interface Plan {
  wide: number;
  high: number;
  turn: number;
  chips: (Lump & { outline: P2[]; thick: number })[];
  walls: Lump[];
  beams: Lump[];
  steels: Lump[];
  sheets: Lump[];
  crumbs: Lump[];
}

function planOf(k: Kit, wide: number, high: number): Plan {
  const some = (count: number, small: number, large: number, tilt: number): Lump[] =>
    Array.from({ length: count }, () => {
      const a = roll(k, 0, Math.PI * 2);
      const far = Math.sqrt(roll(k, 0.03, 1)) * wide * 0.92;
      const y = high * 0.58 * (1 - (far / wide) ** 1.7);
      return {
        at: [Math.cos(a) * far, y, Math.sin(a) * far],
        size: roll(k, small, large),
        tone: roll(k, 0, 1),
        turn: [roll(k, -tilt, tilt), roll(k, 0, 360), roll(k, -tilt, tilt)],
      };
    });
  const chips = some(15, 1, 3.1, 31).map((lump) => ({
    ...lump,
    outline: chipped(k, lump.size),
    thick: roll(k, 0.14, 0.3),
  }));
  return {
    wide,
    high,
    turn: roll(k, 0, 6),
    chips: chips.toSorted((a, b) => b.size - a.size),
    walls: some(3, 0.9, 1.1, 15),
    beams: some(4, 1.4, 3.4, 24),
    steels: some(3, 2, 4.2, 20),
    sheets: some(9, 0.5, 1.9, 30),
    crumbs: some(44, 0.14, 0.5, 90),
  };
}

const RINGS: Record<Grade, readonly [rows: number, sides: number]> = {
  near: [6, 18],
  middle: [3, 10],
  far: [2, 7],
};

function mound(k: Kit, { wide, high, turn }: Plan, { dust }: Paints, grade: Grade): Piece {
  const [rows, sides] = RINGS[grade];
  const rings = Array.from({ length: rows + 1 }, (_, i) => {
    const s = 1 - i / rows;
    return Array.from({ length: sides }, (_, j): V3 => {
      const a = (j / sides) * Math.PI * 2;
      const lobe =
        1 +
        Math.sin(a * 2 + turn) * 0.14 +
        Math.sin(a * 5 + turn * 2) * 0.09 +
        Math.sin(a * 9 + s * 7 + turn) * 0.05;
      const r = Math.max(0.05, s) * wide * lobe;
      const y = high * 0.62 * (1 - s ** 1.7) * (0.91 + Math.sin(a * 3 + s * 9 + turn * 3) * 0.17);
      return [Math.cos(a) * r, i ? y : -0.15, Math.sin(a) * r];
    });
  });
  return k.loft(rings, dust, { smooth: 18, caps: false });
}

const WINDOWED: readonly P2[] = [
  [-1.7, -1.3],
  [1.5, -1.3],
  [1.7, 0.4],
  [1.1, 1.4],
  [-1.2, 1.3],
];
const WINDOW: readonly P2[] = [
  [-0.85, -0.6],
  [0.7, -0.6],
  [0.7, 0.55],
  [-0.85, 0.55],
];

function heap(k: Kit, plan: Plan, grade: Grade): (Piece | null)[] {
  const paints = paintsOf(k);
  const [near, far] = [grade === "near", grade === "far"];
  const toned = (tone: number, of: readonly number[]) => of[Math.floor(tone * of.length)]!;
  const laid = (piece: Piece, { at: [x, y, z], turn }: Lump, up: number): Piece =>
    piece.turn(...turn).at(x, y + up, z);
  const bars = ({ at: [x, y, z] }: Lump, up: number, count: number, long: number) =>
    near ? spikes(k, paints, [x, y + up, z], count, long) : [];
  const chips = plan.chips.slice(0, far ? 5 : near ? 15 : 9).flatMap((chip, n) => {
    const { size, outline, thick, tone } = chip;
    const paint = tone < 0.34 ? paints.wall : toned(tone, paints.concrete);
    const piece = far
      ? k.block(size * 0.95, thick, size * 0.8, paint, 0, 0)
      : k.prism(outline, thick, paint, { bevel: 0.03, wear: 0, smooth: 5 }).turn(90, 0, 0);
    return [laid(piece, chip, size * 0.12), ...(n % 3 === 1 ? bars(chip, 0.2, 4, 1.1) : [])];
  });
  const all = [mound(k, plan, paints, grade), ...chips];
  if (far) return all;
  const { walls, beams, steels, sheets, crumbs } = plan;
  for (const wall of walls) {
    const [x, y, z] = wall.turn;
    const shape = { bevel: 0.03, wear: 0, smooth: 5, holes: [WINDOW] };
    const piece = k.prism(WINDOWED, 0.2, paints.wall, shape).grow(wall.size);
    all.push(laid(piece, { ...wall, turn: [73 + x, y, z] }, 0.3));
  }
  for (const beam of beams) {
    const piece = k.block(beam.size, 0.42, 0.42, toned(beam.tone, paints.concrete), 0.04, 0);
    all.push(laid(piece, beam, 0.35), ...bars(beam, 0.5, 5, 0.9));
  }
  for (const steel of steels) {
    const flange = [0.13, -0.13].map((y) =>
      k.block(steel.size, 0.03, 0.2, paints.steel, 0, 0).at(0, y, 0),
    );
    const web = k.block(steel.size, 0.24, 0.025, paints.steel, 0, 0);
    all.push(...(near ? [...flange, web] : flange).map((piece) => laid(piece, steel, 0.5)));
  }
  const thin = [paints.wood, paints.zinc, ...paints.bright, paints.glass, paints.wood];
  for (const sheet of sheets.slice(0, near ? 9 : 3)) {
    const deep = 0.25 + ((sheet.tone * 7) % 1) * 0.65;
    all.push(laid(k.block(sheet.size, 0.05, deep, toned(sheet.tone, thin), 0, 0), sheet, 0.32));
  }
  for (const crumb of near ? crumbs : []) {
    const { size, tone } = crumb;
    const [flat, deep] = [0.5 + ((tone * 5) % 1) * 0.4, 0.6 + ((tone * 11) % 1) * 0.6];
    const paint = tone < 0.2 ? paints.wall : toned(tone, paints.concrete);
    all.push(laid(k.block(size, size * flat, size * deep, paint, 0, 0), crumb, size * 0.3));
  }
  return all;
}

function burst(k: Kit): (Piece | null)[] {
  const paints = paintsOf(k);
  const black = k.paint({ color: 0x2a2826, rough: 0.9 });
  const shell = k.paint({ color: 0x8b9489, rough: 0.6, metal: 0.2 });
  const legs = 12;
  const petals = Array.from({ length: 9 }, (_, n) => {
    const arc = roll(k, 22, 40);
    const steps = 5;
    const profile = Array.from({ length: steps + 1 }, (_, i): P2 => {
      const a = -Math.PI / 2 + (i / steps) * roll(k, 0.75, 0.9);
      return [Math.max(0.3, Math.cos(a) * 9), 9.4 + Math.sin(a) * 9];
    });
    const back = profile.toReversed().map(([r, y]): P2 => [Math.max(0.2, r - 0.18), y + 0.12]);
    return k
      .turn([...profile, ...back], n % 3 ? shell : black, { sides: 5, arc })
      .turn(0, n * 40, 0);
  });
  return [
    k.turn(
      [
        [8, 0],
        [6.4, 0.35],
        [3, 0.6],
        [0, 0.7],
      ],
      black,
      { sides: 20 },
    ),
    ...petals.map((petal) => petal.grow(1, 0.42, 1)),
    ...Array.from({ length: legs }, (_, n) => {
      const a = ((n + 0.5) / legs) * Math.PI * 2;
      const [x, z] = [Math.cos(a) * 9.7, Math.sin(a) * 9.7];
      const tall = roll(k, 0.6, 2.4);
      return k.rod(
        [x, 0, z],
        [x + roll(k, -0.5, 0.5), tall, z + roll(k, -0.5, 0.5)],
        0.36,
        paints.steel,
        9,
      );
    }),
    ...Array.from({ length: 7 }, () => {
      const a = roll(k, 0, 6.28);
      const far = roll(k, 5, 10.5);
      return shard(k, roll(k, 1.2, 3), 0.1, shell)
        .turn(roll(k, -30, 30), roll(k, 0, 360), roll(k, -20, 20))
        .at(Math.cos(a) * far, 0.4, Math.sin(a) * far);
    }),
  ];
}

function stump(k: Kit): (Piece | null)[] {
  const paints = paintsOf(k);
  const top: P2[] = [
    [-0.42, 0],
    [0.42, 0],
    [0.42, 1.3],
    [0.2, 1.75],
    [0.02, 1.45],
    [-0.18, 1.95],
    [-0.42, 1.6],
  ];
  const iron = [
    [-0.3, -0.26],
    [0, -0.28],
    [0.3, -0.24],
    [-0.3, 0.26],
    [0, 0.28],
    [0.3, 0.24],
  ];
  return [
    k.prism(top, 0.8, paints.concrete[0]!, { bevel: 0.03, wear: 0.06, smooth: 5 }),
    ...(k.fine ? iron : []).map(([x = 0, z = 0]) =>
      k.tube(
        [
          [x, 1.2, z],
          [x * 1.1, 2.1, z],
          [x * 1.9 + 0.1, 2.5, z * 2.1],
        ],
        0.025,
        paints.iron,
        { sides: 4 },
      ),
    ),
  ];
}

const HEAPS: readonly (readonly [string, number, number])[] = [
  ["heapA", 4.8, 2.1],
  ["heapB", 4.2, 1.7],
  ["heapC", 5.2, 1.4],
  ["heapD", 3.6, 2.2],
];

const draft: Draft = (k) => {
  const b = new Blueprint("town-ruin", k);
  b.wear = 0.4;
  b.shading = { least: 3.4 };
  const plans = HEAPS.map(([, wide, high]) => planOf(k, wide, high));
  HEAPS.forEach(([name], n) => {
    const plan = plans[n]!;
    b.joint(name, "root", [n * 16, 0, 0]).put(name, ...heap(k, plan, k.fine ? "near" : "middle"));
    b.joint(name + "-far", "root", [n * 16, 0, -20]);
    if (!k.fine) b.put(name + "-far", ...heap(k, plan, "far"));
  });
  b.joint("burst", "root", [0, 0, 40]).put("burst", ...burst(k));
  b.joint("stump", "root", [30, 0, 40]).put("stump", ...stump(k));
  return b;
};

export default draft;
