import { Blueprint, joined } from "#/forge/index.ts";
import type { Draft, Kit, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { sign, words } from "./gear/signs.ts";
import { pipe } from "./gear/steel.ts";

const SNAP = 0.3;
const HIGH = 8.2;
const REACH = 2.8;

const FAIR: Label = {
  wide: 0.62,
  high: 1.75,
  fine: 80,
  marks: [
    { rect: [0, 0, 0.62, 1.75], fill: "#f0ead6" },
    { rect: [0, 0, 0.62, 0.3], fill: "#c9861c" },
    { path: "M0 1.45 q0.155 -0.16 0.31 0 t0.31 0 V1.75 H0Z", fill: "#2f7f6a" },
    ...["大", "汐", "港"].map((text, n) => ({
      text,
      at: [0.31, 0.5 + n * 0.3] as const,
      size: 0.28,
      fill: "#23312c",
      weight: 900,
    })),
    { text: "みなと祭", at: [0.31, 0.15], size: 0.14, fill: "#f7f2e2", weight: 900 },
  ],
};
const NUMBER = words("汐 0417", {
  wide: 0.16,
  high: 0.1,
  ink: "#1d2a2c",
  fill: "#e4e6df",
  size: 0.036,
  fine: 110,
});

function head(k: Kit, shell: number, glass: number): Piece {
  const box = (size: V3, at: V3, paint: number, bevel = 0.03) =>
    k.block(...size, paint, bevel, 0).at(...at);
  return joined(
    box([0.36, 0.12, 0.92], [0, HIGH + 0.12, REACH], shell, 0.04),
    box([0.28, 0.04, 0.72], [0, HIGH + 0.05, REACH + 0.03], glass, 0),
    ...(k.fine
      ? [-0.2, 0, 0.2].map((z) => box([0.3, 0.05, 0.03], [0, HIGH + 0.2, REACH + z], shell, 0))
      : []),
  );
}

const draft: Draft = (k) => {
  const b = new Blueprint("lamp", k);
  b.wear = 0.08;
  b.shading = { rounds: 0, far: 0.6, rays: 20 };
  const steel = k.paint({ color: 0x4b524f, rough: 0.45, metal: 0.35 });
  const shell = k.paint({ color: 0x8e9492, rough: 0.4, metal: 0.4 });
  const glass = k.paint({ color: 0xffffff, rough: 0.25, glow: 3.6, team: "lamp" });
  const plain = k.paint({ color: 0xffffff, rough: 0.8 });
  b.put(
    "root",
    joined(
      k.block(0.42, 0.06, 0.42, steel, 0, 0).at(0, 0.03, 0),
      k.turn(
        [
          [0.15, 0.06],
          [0.13, SNAP],
          [0, SNAP - 0.02],
        ],
        steel,
        { sides: 8, smooth: 10 },
      ),
    ),
  );
  b.joint("top", "root", [0, SNAP, 0]);
  b.put(
    "top",
    joined(
      k.turn(
        [
          [0.125, SNAP],
          [0.12, 1.15],
          [0.1, 1.2],
          [0.062, HIGH - 0.75],
        ],
        steel,
        { sides: 8, smooth: 10 },
      ),
      k.tube(
        [
          [0, HIGH - 0.8, 0],
          [0, HIGH - 0.2, 0.16],
          [0, HIGH + 0.08, 0.7],
          [0, HIGH + 0.15, 1.6],
          [0, HIGH + 0.14, REACH - 0.3],
        ],
        0.05,
        steel,
        { sides: 6 },
      ),
      head(k, shell, glass),
      k.fine && k.block(0.02, 0.5, 0.15, shell, 0, 0).at(0.115, 0.72, 0),
      k.fine && sign(k, NUMBER, plain).turn(0, 180, 0).at(0, 1.7, -0.115),
    ).at(0, -SNAP, 0),
  );
  b.joint("flag", "top", [0, 5.6, 0]);
  const cloth = [1, -1].map((s) =>
    sign(k, FAIR, plain)
      .turn(0, s * 90, 0)
      .at(s * 0.008, -0.98, -0.46),
  );
  b.put(
    "flag",
    joined(
      ...cloth,
      pipe([0, -0.08, 0], [0, -0.08, -0.82], 0.018, steel, 4),
      k.fine && pipe([0, -1.88, 0], [0, -1.88, -0.82], 0.018, steel, 4),
    ),
  );
  b.spot("bulb", "top", [0, HIGH - SNAP, REACH]);
  return b;
};

export default draft;
