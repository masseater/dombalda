import { Blueprint, joined } from "#/forge/index.ts";
import type { Draft, Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { sign, words } from "./gear/signs.ts";
import { beam, pipe } from "./gear/steel.ts";

const HIGH = 12.4;
const SNAP = 0.9;
const wide = (y: number) => 0.185 - (y / HIGH) * 0.075;

const ADVERT: Label = {
  wide: 0.42,
  high: 1.15,
  fine: 90,
  marks: [
    { rect: [0, 0, 0.42, 1.15], fill: "#f3f1e4" },
    { rect: [0, 0, 0.42, 0.2], fill: "#1d6b4a" },
    { text: "歯科", at: [0.21, 0.1], size: 0.14, fill: "#f3f1e4" },
    { text: "汐", at: [0.21, 0.34], size: 0.19, fill: "#1d6b4a", weight: 900 },
    { text: "見", at: [0.21, 0.55], size: 0.19, fill: "#1d6b4a", weight: 900 },
    { text: "この先", at: [0.21, 0.78], size: 0.1, fill: "#2b2b2b" },
    { text: "80m", at: [0.21, 0.92], size: 0.13, fill: "#c0392b", letters: "latin" },
    { path: "M0.1 1.05 L0.32 1.05 M0.25 1 L0.32 1.05 L0.25 1.1", line: "#c0392b", width: 0.025 },
  ],
};
const NUMBER = words("汐見支 36", {
  wide: 0.2,
  high: 0.12,
  ink: "#20343a",
  fill: "#e9ebe6",
  size: 0.04,
  fine: 120,
});

interface Paints {
  stone: number;
  steel: number;
  china: number;
  drum: number;
  dark: number;
}

function insulator(k: Kit, p: Paints, at: V3): Piece {
  const line: P2[] = k.fine
    ? [
        [0.03, -0.06],
        [0.075, 0],
        [0.05, 0.05],
        [0.075, 0.09],
        [0.035, 0.17],
        [0, 0.18],
      ]
    : [
        [0.06, 0],
        [0, 0.18],
      ];
  return k.turn(line, p.china, { sides: 7, smooth: 50 }).at(...at);
}

function crossarm(k: Kit, p: Paints, y: number, half: number, spots: readonly number[]): Piece {
  const x = wide(y) + 0.04;
  return joined(
    beam([x, y, -half], [x, y, half], [0, 1, 0], { wide: 0.075, paint: p.steel }),
    ...[1, -1].map(
      (s) =>
        k.fine &&
        beam([x, y - 0.55, 0], [x, y - 0.03, s * half * 0.62], [1, 0, 0], {
          wide: 0.035,
          paint: p.steel,
        }),
    ),
    ...spots.map((z) => insulator(k, p, [x, y + 0.09, z])),
  );
}

function shaft(k: Kit, p: Paints): Piece {
  const band = (from: number, paint: number): Piece =>
    k
      .turn(
        [
          [wide(from) + 0.006, from],
          [wide(from + 0.24) + 0.006, from + 0.24],
        ],
        paint,
        { sides: 12 },
      )
      .at(0, 0, 0);
  const yellow = k.paint({ color: 0xd8a51c, rough: 0.6 });
  const steps = Array.from({ length: 17 }, (_, n) => {
    const [y, s] = [2.7 + n * 0.46, n % 2 ? 1 : -1];
    return pipe([0, y, s * wide(y) * 0.8], [0, y, s * (wide(y) + 0.16)], 0.014, p.steel, 3);
  });
  return joined(
    k.turn(
      [
        [wide(SNAP), SNAP],
        [wide(HIGH), HIGH],
        [0, HIGH + 0.03],
      ],
      p.stone,
      { sides: 12, smooth: 50 },
    ),
    ...(k.fine ? [0, 1, 2, 3, 4].map((n) => band(1 + n * 0.24, n % 2 ? p.dark : yellow)) : []),
    ...(k.fine ? steps : []),
    k.fine &&
      sign(k, NUMBER, p.stone)
        .turn(0, 90, 0)
        .at(wide(2.4) + 0.012, 2.4, 0),
    k.block(0.06, 1.15, 0.42, p.steel, 0, 0).at(0.24, 3.5, 0),
    ...[1, -1].map(
      (s) =>
        k.fine &&
        k
          .plate(ADVERT)
          .turn(0, s * 90, 0)
          .at(0.24 + s * 0.032, 3.5, 0),
    ),
  );
}

function lines(k: Kit, p: Paints): Piece {
  const led = k.paint({ color: 0xffffff, rough: 0.3, glow: 3, team: "lamp" });
  const box = (size: V3, at: V3, paint: number) => k.block(...size, paint, 0.03, 0).at(...at);
  return joined(
    crossarm(k, p, 12.05, 0.95, [-0.86, 0.3, 0.86]),
    k.fine && crossarm(k, p, 11.2, 0.6, [-0.52, 0.52]),
    crossarm(k, p, 8.35, 0.42, [-0.36, 0.36]),
    box([0.7, 0.16, 0.16], [-0.62, 6.42, 0.2], p.dark),
    box([0.3, 0.42, 0.2], [0.02, 5.4, -0.26], p.steel),
    pipe([0, 5.1, 0.12], [0, 5.52, 0.5], 0.032, p.steel, 5),
    box([0.2, 0.1, 0.56], [0, 5.56, 0.68], p.steel),
    box([0.15, 0.03, 0.46], [0, 5.5, 0.68], led),
    ...(k.fine
      ? [
          k.tube(
            [
              [0.05, 11.2, 0.5],
              [0.1, 10.7, 0.42],
              [0.05, 10.2, 0.3],
            ],
            0.018,
            p.dark,
            { sides: 4 },
          ),
          pipe([0.1, 1.2, 0.17], [0.05, 8.2, 0.12], 0.03, p.steel, 4),
        ]
      : []),
  );
}

function drums(k: Kit, p: Paints): Piece {
  const drum = (z: number): Piece => {
    const line: P2[] = [
      [0.29, 0],
      [0.31, 0.06],
      [0.31, 0.86],
      [0.33, 0.9],
      [0.2, 0.98],
      [0, 1],
    ];
    const tight: P2[] = [line[0]!, line[2]!, line[5]!];
    return joined(
      k.turn(k.fine ? line : tight, p.drum, { sides: 14, smooth: 35 }).at(0.12, 9.1, z),
      ...(k.fine
        ? [
            insulator(k, p, [0.22, 10.12, z - 0.1]),
            insulator(k, p, [0.22, 10.12, z + 0.12]),
            k.block(0.05, 0.7, 0.18, p.steel, 0, 0).at(0.44, 9.55, z),
          ]
        : []),
    );
  };
  return joined(
    drum(0.5),
    drum(-0.5),
    beam([0.12, 9.04, -0.9], [0.12, 9.04, 0.9], [0, 1, 0], { wide: 0.1, paint: p.steel }),
  );
}

const draft: Draft = (k) => {
  const b = new Blueprint("pole", k);
  b.wear = 0.12;
  b.shading = { rounds: 0, far: 0.6, rays: 20 };
  const p: Paints = {
    stone: k.paint({ color: 0x9d9a90, rough: 0.88 }),
    steel: k.paint({ color: 0x8b9092, rough: 0.5, metal: 0.45 }),
    china: k.paint({ color: 0xe4e3dc, rough: 0.2 }),
    drum: k.paint({ color: 0x9aa3a2, rough: 0.45 }),
    dark: k.paint({ color: 0x1c1d1e, rough: 0.7 }),
  };
  const rust = k.paint({ color: 0x6d4027, rough: 0.9 });
  b.put(
    "root",
    k.turn(
      [
        [0.19, 0],
        [wide(SNAP), SNAP],
        [0.09, SNAP + 0.07],
        [0, SNAP - 0.02],
      ],
      p.stone,
      { sides: 12, smooth: 50 },
    ),
    ...(k.fine
      ? [0, 1, 2, 3, 4].map((n) => {
          const [c, s] = [Math.cos(n * 1.257) * 0.11, Math.sin(n * 1.257) * 0.11];
          return pipe([c, 0.7, s], [c * 0.9, 1.2 + (n % 3) * 0.1, s * 0.9], 0.012, rust, 3);
        })
      : []),
  );
  b.joint("top", "root", [0, SNAP, 0]);
  b.put("top", joined(shaft(k, p), lines(k, p)).at(0, -SNAP, 0));
  b.joint("drums", "top", [0, 9, 0]);
  b.put("drums", drums(k, p).at(0, -9, 0));
  const x = wide(12) + 0.04;
  [-0.86, 0.3, 0.86].forEach((z, n) => b.spot(`high${n}`, "top", [x, 12.31 - SNAP, z]));
  [-0.36, 0.36].forEach((z, n) => b.spot(`low${n}`, "top", [x, 8.61 - SNAP, z]));
  b.spot("bulb", "top", [0, 5.48 - SNAP, 0.68]);
  return b;
};

export default draft;
