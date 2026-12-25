import { joined } from "#/forge/index.ts";
import type { Draft, Kit, Piece, V3 } from "#/forge/index.ts";
import { sign, words } from "./gear/signs.ts";
import { car, carPaints, parked, plateOf, SALOON } from "./street/car.ts";

const NAME = words("汐見警察", {
  wide: 1.5,
  high: 0.3,
  ink: "#f3f1e6",
  fill: "#121314",
  size: 0.25,
});

function bar(k: Kit, dark: number, white: number): Piece {
  const red = k.paint({ color: 0xffffff, rough: 0.2, glow: 2.4, team: "lamp" });
  const box = (size: V3, at: V3, paint: number) => k.block(...size, paint, 0.03, 0).at(...at);
  return joined(
    box([0.34, 0.06, 1.24], [-0.34, 1.49, 0], dark),
    ...[1, -1].map((s) => box([0.3, 0.14, 0.44], [-0.34, 1.58, s * 0.38], red)),
    box([0.26, 0.13, 0.28], [-0.34, 1.575, 0], white),
  );
}

const draft: Draft = (k) => {
  const black = k.paint({ color: 0x121314, rough: 0.26 });
  const white = k.paint({ color: 0xe9e9e4, rough: 0.28 });
  const p = { ...carPaints(k), body: black, roof: white };
  const shape = { ...SALOON, belt: 0.74 };
  const names = [1, -1].map((s) =>
    sign(k, NAME, black)
      .turn(0, s > 0 ? 0 : 180, 0)
      .at(-0.2, 0.54, s * 0.897),
  );
  const plate = plateOf("な", "11-10");
  return parked("patrol", k).put(
    "root",
    car(k, shape, p, plate),
    bar(k, p.dark, white),
    ...(k.fine ? names : []),
  );
};

export default draft;
