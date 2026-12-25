import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Mark } from "#/label/index.ts";
import { cage, container, doorLeaf, HIGH, LONG, WIDE } from "../container.ts";
import type { Box } from "../container.ts";
import { numbered, told } from "./livery.ts";
import { disc, huesOf, louver, stock, strut } from "./steel.ts";

export type Cooler = "fan" | "twin" | "shut" | "open";

const INK = "#2b3438";
const [Y, Z] = [HIGH / 2, WIDE / 2];

export function rotor(k: Kit, radius: number): Piece | null {
  if (!k.fine) return null;
  const { steel, ink } = huesOf(k);
  const blade: P2[] = [
    [radius * 0.16, -radius * 0.1],
    [radius * 0.96, -radius * 0.3],
    [radius * 0.96, radius * 0.18],
    [radius * 0.16, radius * 0.12],
  ];
  return joined(
    ...Array.from({ length: 5 }, (_, i) =>
      k
        .prism(blade, 0.03, steel, { bevel: 0, wear: 0 })
        .turn(26, 0, 0)
        .turn(0, 0, i * 72)
        .turn(0, 90, 0),
    ),
    disc(k, radius * 0.24, 0.16, ink, 8).turn(0, 90, 0),
  );
}

function hood(k: Kit, radius: number, paint: number): Piece {
  const { ink } = huesOf(k);
  const line: P2[] = [
    [0, 0.34],
    [radius, 0.34],
    [radius, 0],
    [radius + 0.09, 0],
    [radius + 0.09, 0.12],
  ];
  const spokes = [0, 45, 90, 135].map((turn) =>
    stock(k, 0.05, radius * 2.1, 0.05, ink, 0).turn(turn, 0, 0),
  );
  return joined(k.turn(line, paint, { sides: 16 }).turn(0, 0, -90), ...spokes);
}

export const FAN: Record<Cooler, readonly { y: number; z: number; radius: number }[]> = {
  fan: [{ y: -0.4, z: -0.22, radius: 0.72 }],
  twin: [
    { y: 0.42, z: -0.52, radius: 0.42 },
    { y: 0.42, z: 0.52, radius: 0.42 },
  ],
  shut: [],
  open: [{ y: 0.34, z: 0.3, radius: 0.6 }],
};

function icebox(k: Kit, kind: Cooler, deep: number, silver = huesOf(k).silver): Piece {
  const [wide, high] = [WIDE - 0.2, HIGH - 0.3];
  const marks: Mark[] = [
    { rect: [0.1, 0.8, wide - 0.2, high - 0.9], fill: "#5f6668" },
    ...FAN[kind].map(({ y, z, radius }): Mark => ({
      disc: [wide / 2 + z, high / 2 - y, radius],
      fill: "#14181a",
    })),
  ];
  return joined(
    stock(k, deep, HIGH, WIDE, silver, 0.3).at(deep / 2, 0, 0),
    k
      .plate(told(wide, high, marks, 24))
      .dye(silver)
      .turn(0, -90, 0)
      .at(-0.02, 0, 0),
  );
}

const SKINS = [0xcfd2d1, 0xd3ccb8, 0xc2c7c6, 0xcfd2d1, 0xaeb9b4] as const;

export interface Icy {
  serial: number;
  deep?: number;
  still?: boolean;
  skin?: number;
}

export function chiller(k: Kit, kind: Cooler, icy: Icy): Piece {
  const { serial, deep = 4.2, still = true } = icy;
  if (!k.fine) return icebox(k, kind, deep, icy.skin);
  const { ink, steel, bare, lamp, rope, work } = huesOf(k);
  const silver = icy.skin ?? k.paint({ color: SKINS[serial % SKINS.length]!, rough: 0.42 });
  const wall = k.paint({ color: 0xb9bdbd, rough: 0.5 });
  const code = numbered("GHRU", serial);
  const [owner = "", digits = "", check = ""] = code.split(" ");
  const head: readonly Mark[] = [
    { text: "鯨波冷蔵", at: [0.66, 0.22], size: 0.27, fill: INK, weight: 900 },
    {
      text: `${owner} ${digits} ${check}`,
      at: [0.6, 0.46],
      size: 0.13,
      fill: INK,
      letters: "latin",
    },
    { rect: [1.42, 0.1, 0.44, 0.24], fill: "#14181a" },
    { text: "-25.0", at: [1.64, 0.22], size: 0.17, fill: "#e8b04a", letters: "dot", weight: 400 },
    { rect: [0.06, 0.58, 1.82, 0.03], fill: INK },
  ];
  const panel = (high: number, wide: number, marks?: readonly Mark[]) => {
    const plate = stock(k, wide, high, 0.08, wall, 0.4);
    if (marks) k.stamp(plate, told(wide, high, marks, 88));
    return plate.turn(0, -90, 0);
  };
  const inner = WIDE - 0.42;
  const front: Record<Cooler, () => (Piece | null | false)[]> = {
    fan: () => [
      panel(0.66, inner, head).at(0.02, 0.76, 0),
      panel(0.86, 0.46).at(0.06, -0.3, 0.78),
      stock(k, 0.16, 0.42, 0.36, ink, 0.2).at(0, -0.24, 0.78),
      k.rod([0.2, -1.04, 0.72], [0.2, -0.8, 0.72], 0.17, steel, 8),
    ],
    twin: () => [
      panel(0.52, inner, head).at(0.02, -0.28, 0),
      louver(k, inner, 0.5, steel).turn(0, -90, 0).at(0.02, -0.82, 0),
    ],
    shut: () => [
      panel(0.66, inner, head).at(0.02, 0.76, 0),
      louver(k, inner, 1.3, bare).turn(0, -90, 0).at(0.02, -0.3, 0),
    ],
    open: () => [
      panel(0.5, inner, head).at(0.02, -0.52, 0),
      k.rod([0.24, 0.1, -0.62], [0.24, 0.7, -0.62], 0.22, ink, 10),
      ...[0, 1, 2].map((i) =>
        k.tube(
          [
            [0.16, -0.2, -0.86 + i * 0.12],
            [0.1, 0.4 + i * 0.12, -0.86 + i * 0.12],
            [0.1, 0.98 - i * 0.1, -0.5 + i * 0.1],
            [0.2, 0.98 - i * 0.1, 0.3],
          ],
          0.05,
          i === 1 ? rope : k.paint({ color: 0xa5632f, rough: 0.4, metal: 0.8 }),
          { sides: 5, caps: false },
        ),
      ),
      stock(k, 0.1, 0.24, inner, bare, 0.3).at(0.02, -0.92, 0),
    ],
  };
  const rib = (wide: number) => k.corrugated(deep - 0.2, wide, silver, 1, 0.05, wide / 2);
  return joined(
    ...[-1, 1].flatMap((s) => [
      stock(k, 0.22, HIGH, 0.2, silver, 0.6).at(0.11, 0, s * (Z - 0.1)),
      stock(k, 0.2, s > 0 ? 0.2 : 0.24, WIDE - 0.4, silver, 0.6).at(0.1, s * (Y - 0.1), 0),
      stock(k, deep, 0.14, 0.12, silver, 0.5).at(deep / 2, Y - 0.07, s * (Z - 0.06)),
      stock(k, deep, 0.18, 0.12, silver, 0.5).at(deep / 2, 0.09 - Y, s * (Z - 0.06)),
      rib(HIGH - 0.3)
        .turn(0, s > 0 ? 0 : 180, 0)
        .at(deep / 2, 0, s * (Z - 0.02)),
    ]),
    rib(WIDE - 0.24)
      .turn(-90, 0, 0)
      .at(deep / 2, Y - 0.02, 0),
    k
      .corrugated(inner, HIGH - 0.4, ink, 0.7, 0.04, 0.7)
      .turn(0, -90, 0)
      .at(0.4, 0, 0),
    FAN[kind].length > 0 && stock(k, 0.12, 0.06, 1.3, work, 0).at(0.24, 1, 0),
    ...front[kind](),
    ...FAN[kind].flatMap(({ y, z, radius }) => [
      hood(k, radius, bare).at(0, y, z),
      still && rotor(k, radius * 0.94)?.at(0.16, y, z),
    ]),
    stock(k, 0.06, 0.13, 0.13, lamp, 0).at(-0.04, Y - 0.1, Z - 0.34),
  );
}

export function tank(k: Kit, paint: number, serial: number): Piece {
  const { bare, steel, ink } = huesOf(k);
  const long = LONG.twenty;
  const [radius, half] = [1.13, long / 2 - 0.24];
  const shell: P2[] = [
    [0, -half],
    [radius * 0.55, 0.12 - half],
    [radius * 0.86, 0.34 - half],
    [radius, 0.66 - half],
    [radius, half - 0.66],
    [radius * 0.86, half - 0.34],
    [radius * 0.55, half - 0.12],
    [0, half],
  ];
  const code = numbered("YSKU", serial);
  const notice = told(
    3.2,
    1.5,
    [
      { text: "山背化成", at: [1.05, 0.42], size: 0.48, fill: "#27343a", weight: 900 },
      { text: code, at: [1.05, 0.86], size: 0.2, fill: "#27343a", letters: "latin" },
      { text: "22T6", at: [1.05, 1.14], size: 0.2, fill: "#27343a", letters: "latin" },
      { path: "M2.6 .12L3.14 .7L2.6 1.28L2.06 .7z", fill: "#d9831c", line: "#1b1b1b", width: 0.05 },
      { path: "M2.6 .3Q2.86 .62 2.6 .9Q2.34 .62 2.6 .3z", fill: "#1b1b1b" },
      { text: "9", at: [2.6, 1.06], size: 0.2, fill: "#1b1b1b", letters: "latin", weight: 900 },
    ],
    60,
  );
  const skin = (s: number) =>
    k
      .loft(
        [-0.75, 0.75].map((y): V3[] =>
          [-1.6, 1.6].map((x): V3 => [x, y, Math.sqrt((radius + 0.02) ** 2 - y * y)]),
        ),
        bare,
        { caps: false, closed: false },
      )
      .turn(0, s > 0 ? 0 : 180, 0);
  return joined(
    k.fine && cage(k, long, paint),
    k.turn(shell, bare, { sides: 16 }).turn(0, 0, 90).at(0, 0.02, 0),
    ...(k.fine ? [-1, 1].map((s) => k.stamp(skin(1), notice).turn(0, s > 0 ? 0 : 180, 0)) : []),
    ...(k.fine ? [-1.9, 1.9] : []).map((x) =>
      disc(k, radius + 0.05, 0.12, steel, 16)
        .turn(0, 90, 0)
        .at(x, 0.02, 0),
    ),
    ...[-1, 1].map((e) => stock(k, 0.4, 0.7, 1.7, paint).at(e * (half - 0.5), -0.94, 0)),
    k.fine &&
      disc(k, 0.34, 0.24, ink, 12)
        .turn(90, 0, 0)
        .at(0.4, radius + 0.12, 0),
  );
}

export function tarped(k: Kit, box: Box, cloth: number): Piece {
  const { rope } = huesOf(k);
  const { long } = box;
  const [x, z] = [long / 2, WIDE / 2];
  const steps = k.fine ? Math.round(long / 1.2) : 1;
  const swell = (s: number) => 0.34 + 0.16 * Math.sin(s * 9.4) + 0.1 * Math.sin(s * 23 + 1);
  const rows = Array.from({ length: steps + 1 }, (_, i): V3[] => {
    const s = i / steps;
    const at = -x + 0.05 + s * (long - 0.1);
    const rise = swell(s) * Math.sin(Math.PI * Math.min(1, s * 6, (1 - s) * 6) * 0.5);
    return [
      [at, Y - 0.62 + 0.08 * Math.sin(i * 2.4), z + 0.05],
      [at, Y + 0.02, z + 0.03],
      [at, Y + rise * 0.8, z * 0.55],
      [at, Y + rise, 0],
      [at, Y + rise * 0.7, -z * 0.55],
      [at, Y + 0.02, -z - 0.03],
      [at, Y - 0.62 + 0.08 * Math.cos(i * 2.1), -z - 0.05],
    ];
  });
  const ties = Array.from({ length: k.fine ? Math.round(long / 1.5) : 0 }, (_, i) => {
    const at = -x + 0.7 + i * 1.5;
    return [-1, 1].map((s) =>
      strut(
        k,
        [at, Y - 0.6, s * (z + 0.05)],
        [at + 0.28, Y - 1.1, s * (z + 0.04)],
        0.04,
        0.04,
        rope,
      ),
    );
  });
  return joined(
    container(k, { ...box, hide: [...(box.hide ?? []), "roof"] }),
    k.loft(rows, cloth, { closed: false, caps: false, smooth: 60 }),
    ...ties.flat(),
  );
}

export function gaping(k: Kit, box: Box, swing: number): Piece {
  const { ink } = huesOf(k);
  const x = box.long / 2;
  const open = doorLeaf(k, box.paint)
    .at(0, 0, 0.1 - WIDE / 4)
    .turn(0, -swing, 0)
    .at(x - 0.05, 0.02, WIDE / 2 - 0.1);
  return joined(
    container(k, { ...box, hide: [...(box.hide ?? []), "door"] }),
    k.fine && stock(k, 0.06, HIGH - 0.4, WIDE - 0.4, ink, 0).at(x - 1.6, 0, 0),
    k.fine && doorLeaf(k, box.paint).at(x - 0.09, 0.02, 0.04 - WIDE / 4),
    k.fine && open,
  );
}

export function boat(k: Kit): Piece {
  const { ink, steel } = huesOf(k);
  const hull = k.paint({ color: 0xc4541c, rough: 0.5 });
  const ribs = [
    [-3.24, 0.02, -0.5, 0.8],
    [-3.2, 0.78, -0.62, 0.9],
    [-2.6, 1.12, -1.05, 1.24],
    [-1.1, 1.26, -1.16, 1.32],
    [0.9, 1.24, -1.16, 1.28],
    [2.1, 1, -1.05, 1.08],
    [2.8, 0.58, -0.8, 0.76],
    [3.25, 0.1, -0.3, 0.3],
    [3.27, 0.01, -0.2, 0.2],
  ] as const;
  const half = ribs.map(([x, w, keel, roof]): V3[] =>
    [
      [keel, 0],
      [keel + 0.24, 0.56],
      [-0.3, 0.95],
      [0, 1.05],
      [0.18, 1],
      [roof - 0.36, 0.86],
      [roof - 0.08, 0.5],
      [roof, 0],
    ].map(([y = 0, z = 0]): V3 => [x, y, z * w]),
  );
  const port = (x: number): Mark => ({ rect: [x, 0.42, 0.42, 0.36], fill: "#10181c" });
  const face = told(6.45, 2.48, [
    { rect: [0, 1.14, 6.45, 0.2], fill: "#17191b" },
    ...[1, 1.9, 2.8, 3.7, 4.6].map(port),
    { rect: [0, 0.92, 6.45, 0.09], fill: "#d8d6cc" },
    { text: "救命艇 2 号", at: [2.5, 1.72], size: 0.5, fill: "#f0ece0", weight: 900 },
    { text: "24 人", at: [4.7, 1.72], size: 0.4, fill: "#f0ece0", weight: 900 },
  ]);
  const side = () => k.stamp(k.loft(half, hull, { closed: false, caps: false, smooth: 74 }), face);
  return joined(
    side(),
    side().flip("z"),
    k.block(1.3, 0.7, 1.2, hull, 0.12, 0.1).at(-1.7, 1.5, 0),
    k.fine && stock(k, 1.34, 0.3, 1.06, ink, 0).at(-1.7, 1.6, 0),
    k.fine && stock(k, 1.16, 0.3, 1.24, ink, 0).at(-1.7, 1.6, 0),
    ...[-1.9, 1.7].map((x) => k.block(0.36, 0.7, 2.3, steel, 0.05, 0).at(x, -1.02, 0)),
  );
}

export function genset(k: Kit): Piece {
  const { ink, steel, warm, rope, tide: skin } = huesOf(k);
  const name = told(3.4, 0.6, [
    { text: "発電機 500 kVA", at: [1.7, 0.31], size: 0.44, fill: "#e9e4d4", weight: 900 },
  ]);
  return joined(
    k.block(3.7, 2.1, 1.5, skin, 0.1, 0.16),
    k.block(3.9, 0.24, 1.6, steel, 0.04, 0).at(0, -1.1, 0),
    k.fine && louver(k, 1.5, 1.1, ink).at(-0.9, -0.3, 0.78),
    k.fine && k.plate(name).dye(skin).at(0, 0.66, 0.77),
    k.fine && stock(k, 0.9, 0.7, 0.06, ink, 0).at(0.95, -0.15, 0.76),
    k.fine && stock(k, 0.5, 0.2, 0.06, warm, 0).at(0.95, -0.02, 0.8),
    k.rod([-1.2, 1, 0], [-1.2, 1.7, 0], 0.2, rope, 8),
  );
}
