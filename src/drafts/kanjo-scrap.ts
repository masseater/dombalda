import { Blueprint, joined } from "#/forge/index.ts";
import type { Draft, Kit, P2, Piece } from "#/forge/index.ts";
import { wheelset } from "./gear/railway/bogie.ts";
import { flank, SHELL } from "./gear/railway/coach.ts";
import { hose } from "./gear/railway/coupler.ts";
import { railPaints } from "./gear/railway/paints.ts";

const FLAT = { bevel: 0, wear: 0 };

function ragged(k: Kit, long: number, deep: number): P2[] {
  const spots: P2[] = [[long / 2, deep * 0.2]];
  let x = long / 2;
  for (let high = true; x > -long / 2 + 0.3; high = !high) {
    x = Math.max(-long / 2, x - (high ? 0.16 + 0.5 * k.dice() : 0.2 + 0.75 * k.dice()));
    spots.push([x, deep * (high ? 0.4 + 0.6 * k.dice() ** 2 : 0.25 * k.dice())]);
  }
  return [...spots, [-long / 2, deep * 0.1]];
}

function edge(k: Kit, long: number, deep: number): Piece {
  const outline: P2[] = [[-long / 2, -0.3], [long / 2, -0.3], ...ragged(k, long, deep)];
  return k.prism(outline, 0.07, railPaints(k).torn, { ...FLAT, smooth: 5 });
}

function corner(k: Kit): Piece {
  const p = railPaints(k);
  const { half, floor, eave } = SHELL;
  const bays = [
    { wide: 1.0, glass: "none" },
    { wide: 1.5, glass: "dark", door: true },
    { wide: 2.4, glass: "none" },
  ] as const;
  const deck: P2[] = [
    [-2.45, -half],
    [2.45, -half],
    ...ragged(k, 4.9, 1.1).map(([x, y]): P2 => [x, y + 0.1]),
  ];
  return joined(
    flank(k, bays, "coat", 2),
    k.fine &&
      k
        .panel(4.9, eave - floor, p.wall)
        .turn(0, 180, 0)
        .at(0, (eave + floor) / 2, half - 0.24),
    edge(k, 4.9, 0.8).at(0, eave + 0.2, half - 0.06),
    k
      .prism(deck, 0.18, p.floor, { ...FLAT, smooth: 5 })
      .turn(-90, 0, 0)
      .at(0, floor, 0),
    k.block(1.95, 0.38, 0.74, p.seat, 0.04).at(1.3, -1.0, half - 0.6),
    k.block(1.95, 0.66, 0.2, p.seat, 0.04).at(1.3, -0.56, half - 0.34),
    k.fine && k.block(0.07, 1.2, 0.76, p.wall, 0, 0).at(0.26, -0.82, half - 0.6),
    k.fine &&
      k.tube(
        [
          [0.26, floor, 1.42],
          [0.28, 0.2, 1.42],
          [0.62, 1.1, 1.2],
          [1.4, 1.5, 0.9],
        ],
        0.055,
        p.tread,
        { sides: 5 },
      ),
    ...[-0.9, 0.9].map(
      (x) => k.fine && k.block(0.18, 0.24, 2.6, p.frame, 0, 0).at(x, floor - 0.2, 0.9),
    ),
    k.fine &&
      hose(k, {
        from: [-2.3, -1.5, 1.2],
        to: [-3, -2.5, 1.7],
        sag: 0.3,
        radius: 0.09,
        paint: "mark",
      }),
    wheelset(k)
      .turn(0, 32, 12)
      .at(-0.7, floor - 0.72, 0.7),
  );
}

const draft: Draft = (k) => {
  const b = new Blueprint("kanjo-scrap", k);
  b.wear = 0.62;
  return b.put("root", corner(k).at(0, 0.3, -1.1).turn(-9, 0, 11).grow(1.15));
};

export default draft;
