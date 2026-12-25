import { Blueprint } from "#/forge/index.ts";
import type { Draft, P2, V3 } from "#/forge/index.ts";
import { tornBelt } from "./gear/wrecker/crawler.ts";
import { paintsOf } from "./gear/wrecker/paints.ts";
import { between, boss, girder, hbeam, ram, striped } from "./gear/wrecker/parts.ts";

const TEARS: readonly (readonly [V3, number, number])[] = [
  [[1.75, 0.5, 0.35], 24, 1],
  [[1.7, 0.1, -0.45], -14, 0.8],
  [[1.65, -0.5, 0.2], -38, 1.15],
];

const TEAR: readonly P2[] = [
  [0, -0.42],
  [0.7, -0.3],
  [1.35, 0.12],
  [0.75, 0.14],
  [0.9, 0.5],
  [0, 0.4],
];

const draft: Draft = (k) => {
  const b = new Blueprint("kaitai-scrap", k);
  b.wear = 0.85;
  const p = paintsOf(k);
  const arm = girder(
    k,
    [
      { x: -3.0, y: -0.7, up: 0.6, down: 0.6, wide: 1.2 },
      { x: -1.3, y: 0.15, up: 0.78, down: 0.74, wide: 1.4 },
      { x: 0.6, y: 0.3, up: 0.76, down: 0.76, wide: 1.4 },
      { x: 1.95, y: -0.2, up: 0.62, down: 0.66, wide: 1.15 },
    ],
    p.body,
    { lip: 0.06 },
  );
  const { barrel, rod } = ram(k, p, { long: 3.5, bore: 0.32 });
  const [from, to]: [V3, V3] = [
    [-2.7, 0.55, 0.2],
    [0.75, 1.25, -0.1],
  ];
  const way: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  b.put(
    "root",
    arm,
    boss(k, p, 0.8, 1.7, p.frame).at(-3.0, -0.7, 0),
    ...TEARS.map(([at, lean, grow]) =>
      k
        .prism(TEAR, 0.1, p.body, { bevel: 0, wear: 0 })
        .grow(grow)
        .turn(0, 0, lean)
        .at(...at),
    ),
    between(barrel, [0, 0, 0], way).at(...from),
    between(rod, [0, 0, 0], way).at(...to),
    tornBelt(k, p, [
      [-0.6, -1.35, 1.7],
      [-0.5, -0.1, 1.45],
      [-0.3, 1.05, 0.5],
      [0.1, 1.3, -0.6],
      [0.6, 0.4, -1.5],
      [1.5, -0.9, -1.8],
    ]),
    hbeam(k, 3.6, 0.42, 0.36, p.rust).turn(12, 38, 21).at(-0.4, -0.9, 0.3),
    k.fine && striped(k, 1.5, 0.36, 0.05, p.yellow).turn(0, 0, 8).at(-0.4, 0.25, 0.73),
  );
  return b;
};

export default draft;
