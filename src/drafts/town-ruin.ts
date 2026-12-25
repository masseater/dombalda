import { Blueprint } from "#/forge/index.ts";
import type { Draft, Kit, P2, Piece, V3 } from "#/forge/index.ts";

const roll = (k: Kit, low: number, high: number): number => low + (high - low) * k.dice();
const pick = <T>(k: Kit, items: readonly T[]): T => items[Math.floor(k.dice() * items.length)]!;

const paintsOf = (k: Kit) => ({
  dust: k.paint({ color: 0x9d9382, rough: 0.98 }),
  concrete: [0xa49e92, 0x938d81, 0xb2ab9d].map((color) => k.paint({ color, rough: 0.92 })),
  wall: k.paint({ color: 0xd0cbc0, rough: 0.8, team: "first" }),
  iron: k.paint({ color: 0x5d3a28, rough: 0.85, metal: 0.2 }),
  steel: k.paint({ color: 0x7c8481, rough: 0.5, metal: 0.5 }),
  zinc: k.paint({ color: 0xb9beba, rough: 0.4, metal: 0.55 }),
  wood: k.paint({ color: 0x8a6a48, rough: 0.9 }),
  glass: k.paint({ color: 0x37413f, rough: 0.12 }),
  bright: [0xb03a28, 0x2f5f86, 0xd8a823, 0xd9d4c6].map((color) => k.paint({ color, rough: 0.6 })),
});
type Paints = ReturnType<typeof paintsOf>;

function shard(k: Kit, size: number, thick: number, paint: number): Piece {
  const sides = 5 + Math.floor(k.dice() * 3);
  const long = roll(k, 0.65, 1.35);
  const outline = Array.from({ length: sides }, (_, n): P2 => {
    const a = ((n + roll(k, -0.3, 0.3)) / sides) * Math.PI * 2;
    const r = size * roll(k, 0.36, 0.56);
    return [Math.cos(a) * r * long, (Math.sin(a) * r) / long];
  });
  return k.prism(outline, thick, paint, { bevel: 0.03, wear: 0.05, smooth: 5 }).turn(90, 0, 0);
}

function spikes(k: Kit, { iron }: Paints, at: V3, count: number, long: number): Piece[] {
  if (!k.fine) return [];
  const lean = roll(k, 0, 6.28);
  return Array.from({ length: count }, (_, n) => {
    const [dx, dz] = [Math.cos(lean + n * 0.16), Math.sin(lean + n * 0.16)];
    const far = long * roll(k, 0.6, 1.1);
    const path: V3[] = [
      [at[0] + n * 0.16 * dz, at[1], at[2] - n * 0.16 * dx],
      [
        at[0] + n * 0.16 * dz + dx * far * 0.4,
        at[1] + far * 0.42,
        at[2] - n * 0.16 * dx + dz * far * 0.4,
      ],
      [
        at[0] + n * 0.16 * dz + dx * far,
        at[1] + far * roll(k, 0.1, 0.7),
        at[2] - n * 0.16 * dx + dz * far,
      ],
    ];
    return k.tube(path, 0.022, iron, { sides: 4 });
  });
}

function mound(k: Kit, wide: number, high: number, { dust }: Paints): Piece {
  const [rows, sides] = k.fine ? [6, 18] : [3, 10];
  const turn = roll(k, 0, 6);
  const rings = Array.from({ length: rows + 1 }, (_, i) => {
    const s = 1 - i / rows;
    return Array.from({ length: sides }, (_, j): V3 => {
      const a = (j / sides) * Math.PI * 2;
      const lobe =
        1 +
        Math.sin(a * 2 + turn) * 0.14 +
        Math.sin(a * 5 + turn * 2) * 0.09 +
        roll(k, -0.07, 0.07);
      const r = Math.max(0.05, s) * wide * lobe;
      const y = high * (1 - s ** 1.7) * roll(k, 0.72, 1.1);
      return [Math.cos(a) * r, i ? y : -0.15, Math.sin(a) * r];
    });
  });
  return k.loft(rings, dust, { smooth: 18 });
}

function heap(k: Kit, wide: number, high: number): (Piece | null)[] {
  const paints = paintsOf(k);
  const all: (Piece | null)[] = [mound(k, wide, high * 0.62, paints)];
  const place = (near = 0): { x: number; z: number; y: number } => {
    const a = roll(k, 0, Math.PI * 2);
    const far = Math.sqrt(roll(k, near, 1)) * wide * 0.92;
    return {
      x: Math.cos(a) * far,
      z: Math.sin(a) * far,
      y: high * 0.58 * (1 - (far / wide) ** 1.7),
    };
  };
  for (let n = 0; n < 15; n++) {
    const { x, y, z } = place();
    const size = roll(k, 1, 3.1);
    const paint = n % 3 === 0 ? paints.wall : pick(k, paints.concrete);
    const tilt = roll(k, -34, 34);
    all.push(
      shard(k, size, roll(k, 0.14, 0.3), paint)
        .turn(tilt, roll(k, 0, 360), roll(k, -24, 24))
        .at(x, y + size * 0.12, z),
    );
    if (n % 3 === 1) all.push(...spikes(k, paints, [x, y + 0.2, z], 4, 1.1));
  }
  for (let n = 0; n < 3; n++) {
    const { x, y, z } = place();
    const outline: P2[] = [
      [-1.7, -1.3],
      [1.5, -1.3],
      [1.7, 0.4],
      [1.1, 1.4],
      [-1.2, 1.3],
    ];
    const hole: P2[] = [
      [-0.85, -0.6],
      [0.7, -0.6],
      [0.7, 0.55],
      [-0.85, 0.55],
    ];
    const wall = k.prism(outline, 0.2, paints.wall, {
      bevel: 0.03,
      wear: 0.05,
      smooth: 5,
      holes: [hole],
    });
    all.push(wall.turn(roll(k, 58, 88), roll(k, 0, 360), roll(k, -14, 14)).at(x, y + 0.3, z));
  }
  for (let n = 0; n < 4; n++) {
    const { x, y, z } = place();
    const long = roll(k, 1.4, 3.4);
    const beam = k
      .block(long, 0.42, 0.42, pick(k, paints.concrete), 0.04)
      .turn(roll(k, -20, 20), roll(k, 0, 360), roll(k, -26, 26));
    all.push(beam.at(x, y + 0.35, z), ...spikes(k, paints, [x, y + 0.5, z], 5, 0.9));
  }
  for (let n = 0; n < 3; n++) {
    const { x, y, z } = place();
    const long = roll(k, 2, 4.2);
    const lean = [roll(k, -16, 16), roll(k, 0, 360), roll(k, -22, 22)] as const;
    const beam = [
      k.block(long, 0.03, 0.2, paints.steel, 0, 0).at(0, 0.13, 0),
      k.block(long, 0.24, 0.025, paints.steel, 0, 0),
      k.block(long, 0.03, 0.2, paints.steel, 0, 0).at(0, -0.13, 0),
    ];
    all.push(...beam.map((piece) => piece.turn(...lean).at(x, y + 0.5, z)));
  }
  for (let n = 0; n < (k.fine ? 9 : 3); n++) {
    const { x, y, z } = place();
    const thin = pick(k, [paints.wood, paints.zinc, ...paints.bright, paints.glass, paints.wood]);
    all.push(
      k
        .block(roll(k, 0.5, 1.9), 0.05, roll(k, 0.25, 0.9), thin, 0, 0)
        .turn(roll(k, -30, 30), roll(k, 0, 360), roll(k, -30, 30))
        .at(x, y + 0.32, z),
    );
  }
  for (let n = 0; n < (k.fine ? 70 : 8); n++) {
    const { x, y, z } = place(0.1);
    const size = roll(k, 0.12, 0.46) * (k.fine ? 1 : 1.8);
    const paint = n % 5 ? pick(k, paints.concrete) : paints.wall;
    all.push(
      k
        .block(size, size * roll(k, 0.5, 0.9), size * roll(k, 0.6, 1.2), paint, 0, 0)
        .turn(roll(k, 0, 90), roll(k, 0, 360), roll(k, 0, 90))
        .at(x, y + size * 0.3, z),
    );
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
  return [
    k.prism(top, 0.8, paints.concrete[0]!, { bevel: 0.03, wear: 0.06, smooth: 5 }),
    ...[
      [-0.3, -0.26],
      [0, -0.28],
      [0.3, -0.24],
      [-0.3, 0.26],
      [0, 0.28],
      [0.3, 0.24],
    ].map(([x = 0, z = 0]) =>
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

const draft: Draft = (k) => {
  const b = new Blueprint("town-ruin", k);
  b.wear = 0.4;
  const heaps: readonly (readonly [string, number, number])[] = [
    ["heapA", 4.8, 2.1],
    ["heapB", 4.2, 1.7],
    ["heapC", 5.2, 1.4],
    ["heapD", 3.6, 2.2],
  ];
  heaps.forEach(([name, wide, high], n) => {
    b.joint(name, "root", [n * 16, 0, 0]).put(name, ...heap(k, wide, high));
  });
  b.joint("burst", "root", [0, 0, 40]).put("burst", ...burst(k));
  b.joint("stump", "root", [30, 0, 40]).put("stump", ...stump(k));
  return b;
};

export default draft;
