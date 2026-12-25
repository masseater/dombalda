import { Blueprint, joined } from "#/forge/index.ts";
import type { Draft, Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { sign } from "./gear/signs.ts";
import { pipe } from "./gear/steel.ts";

const SNAP = 0.5;
const REACH = 6.2;
const HANG = 5.75;
const LENS = 0.205;
const LENSES = [
  { name: "go", x: -0.52, dark: 0x0b332c, lit: 0x24f0b4 },
  { name: "slow", x: 0, dark: 0x3d2f08, lit: 0xffb81c },
  { name: "halt", x: 0.52, dark: 0x3f0b08, lit: 0xff2a18 },
] as const;

const PLACE: Label = {
  wide: 1.9,
  high: 0.52,
  fine: 80,
  marks: [
    { rect: [0, 0, 1.9, 0.52], fill: "#f4f4ef" },
    { path: "M0.02 0.02H1.88V0.5H0.02Z", line: "#24483a", width: 0.02 },
    { text: "汐見通り", at: [0.95, 0.19], size: 0.27, fill: "#16181a", weight: 900 },
    { text: "Shiomi-dori", at: [0.95, 0.41], size: 0.12, fill: "#16181a", letters: "latin" },
  ],
};
const PUSH: Label = {
  wide: 0.2,
  high: 0.3,
  fine: 90,
  marks: [
    { rect: [0, 0, 0.2, 0.3], fill: "#e5b21c" },
    { text: "押す", at: [0.1, 0.07], size: 0.07, fill: "#1c1b19" },
    { disc: [0.1, 0.2, 0.05], fill: "#c0291b" },
  ],
};

const disc = (k: Kit, radius: number, paint: number): Piece =>
  k
    .turn(
      [
        [radius, 0],
        [0, 0.03],
      ],
      paint,
      { sides: 14 },
    )
    .turn(90, 0, 0);

function head(k: Kit, shell: number): Piece {
  const visor = (x: number): Piece => {
    const arc: P2[] = [
      [LENS + 0.03, 0],
      [LENS + 0.045, 0.24],
    ];
    return k.turn(arc, shell, { sides: 10, arc: 210 }).turn(0, 15, 0).turn(90, 0, 0).at(x, 0, 0.12);
  };
  return joined(
    k.block(1.62, 0.52, 0.2, shell, 0.06, 0),
    ...LENSES.flatMap(({ x, dark }) => [
      disc(k, LENS, k.paint({ color: dark, rough: 0.2 })).at(x, 0, 0.102),
      k.fine && visor(x),
    ]),
  );
}

function walkers(k: Kit, shell: number, turn: number): Piece {
  const red = k.paint({ color: 0xff3a22, rough: 0.3, glow: 2.6 });
  const dim = k.paint({ color: 0x0d3029, rough: 0.25 });
  return joined(
    k.block(0.34, 0.66, 0.2, shell, 0.03, 0),
    k.panel(0.25, 0.25, red).at(0, 0.16, 0.102),
    k.panel(0.25, 0.25, dim).at(0, -0.16, 0.102),
  )
    .at(0, 2.85, 0.26)
    .turn(0, turn, 0);
}

const draft: Draft = (k) => {
  const b = new Blueprint("signal", k);
  b.wear = 0.08;
  b.shading = { rounds: 0, far: 0.6, rays: 20 };
  const post = k.paint({ color: 0x9fa5a3, rough: 0.42, metal: 0.4 });
  const shell = k.paint({ color: 0xc9cbc6, rough: 0.5 });
  const dark = k.paint({ color: 0x2a2c2d, rough: 0.7 });
  const bend: V3[] = [
    [0, 5.3, 0],
    [0.1, 5.9, 0],
    [0.5, 6.25, 0],
    [1.4, 6.42, 0],
    [REACH, 6.62, 0],
  ];
  b.put(
    "root",
    k.turn(
      [
        [0.2, 0],
        [0.2, 0.05],
        [0.12, 0.08],
        [0.115, SNAP],
        [0, SNAP - 0.03],
      ],
      post,
      { sides: 10 },
    ),
  );
  b.joint("top", "root", [0, SNAP, 0]);
  b.put(
    "top",
    joined(
      k.rod([0, SNAP, 0], [0, 7, 0], 0.11, post, 10),
      k.tube(bend, (s) => 0.075 - s * 0.025, post, { sides: 7 }),
      pipe([0, 6.95, 0], [REACH * 0.62, 6.52, 0], 0.018, post, 4),
      ...[-0.5, 0.5].map((x) =>
        pipe([REACH - 0.8 + x, 6.55, 0], [REACH - 0.8 + x, HANG + 0.22, 0], 0.03, post, 4),
      ),
      head(k, shell).at(REACH - 0.8, HANG, 0.02),
      walkers(k, shell, 0),
      walkers(k, shell, 90),
      k.block(0.4, 0.62, 0.3, shell, 0.03, 0).at(-0.24, 1.7, 0),
      k.fine && k.plate(PUSH).turn(0, 45, 0).at(0.1, 1.05, 0.1),
      ...[0, 180].map((turn) =>
        k.fine
          ? sign(k, PLACE, dark)
              .turn(0, turn, 0)
              .at(2.2, 6.0, 0.03 * (turn ? -1 : 1))
          : null,
      ),
      !k.fine && k.block(1.9, 0.52, 0.05, shell, 0, 0).at(2.2, 6, 0),
    ).at(0, -SNAP, 0),
  );
  for (const { name, x, lit } of LENSES) {
    const at: V3 = [REACH - 0.8 + x, HANG, 0.13];
    b.joint(name, "top", at);
    b.put(name, disc(k, LENS * 0.94, k.paint({ color: lit, rough: 0.3, glow: 4 })));
  }
  return b;
};

export default draft;
