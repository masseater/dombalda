import type { Kit, P2, Piece } from "#/forge/index.ts";
import type { Mark } from "#/label/index.ts";

const WIDE = 4.1;
const HIGH = 2.8;

const shape = (fill: string, spots: readonly P2[]): Mark => ({
  path: `M${spots.map((spot) => spot.join(",")).join(" L")} Z`,
  fill,
});

const both = (fill: string, spots: readonly P2[]): Mark[] => [
  shape(fill, spots),
  shape(
    fill,
    spots.map(([x, y]): P2 => [WIDE - x, y]),
  ),
];

function straps(): Mark[] {
  return [0.42, 0.74, 0.98, 1.16, 1.29].flatMap((x, n) => {
    const [y, r] = [0.74 + n * 0.11, 0.14 - n * 0.02];
    return [x, WIDE - x].flatMap((spot): Mark[] => [
      { rect: [spot - r * 0.16, 0.28 + n * 0.15, r * 0.32, 0.4 - n * 0.05], fill: "#7d7254" },
      { disc: [spot, y, r], fill: "#5b5342" },
      { disc: [spot, y, r * 0.58], fill: "#e2c98f" },
    ]);
  });
}

export function aisle(k: Kit): Piece {
  const lit = k.paint({ color: 0xffffff, rough: 0.4, glow: 1.5 });
  const marks: Mark[] = [
    { rect: [0, 0, WIDE, HIGH], fill: "#e0c993" },
    shape("#fff0c8", [
      [0, 0],
      [WIDE, 0],
      [2.5, 1],
      [1.6, 1],
    ]),
    ...both("#ffffff", [
      [1.0, 0],
      [1.45, 0],
      [1.87, 0.98],
      [1.78, 0.98],
    ]),
    ...both("#54656a", [
      [0.1, 0.74],
      [1.2, 0.98],
      [1.2, 1.42],
      [0.1, 1.56],
    ]),
    ...both("#b02c37", [
      [0, 1.62],
      [1.42, 1.46],
      [1.62, 1.62],
      [0.7, 2.5],
      [0, 2.8],
    ]),
    ...both("#6d1720", [
      [0, 2.2],
      [1.57, 1.62],
      [1.62, 1.64],
      [0.7, 2.5],
      [0, 2.8],
    ]),
    shape("#8f8676", [
      [0.7, HIGH],
      [3.4, HIGH],
      [2.46, 1.62],
      [1.64, 1.62],
    ]),
    { rect: [1.62, 0.98, 0.86, 0.66], fill: "#cfd3cf" },
    { rect: [1.8, 1.04, 0.5, 0.6], fill: "#7d8a8c" },
    { rect: [1.9, 1.1, 0.3, 0.26], fill: "#ffedbd" },
    ...straps(),
  ];
  return k.stamp(k.panel(WIDE, HIGH, lit), { wide: WIDE, high: HIGH, marks, fine: 64 });
}
