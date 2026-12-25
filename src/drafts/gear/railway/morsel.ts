import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece } from "#/forge/index.ts";
import { railPaints } from "./paints.ts";
import { ragged } from "./wreckage.ts";

const FLAT = { bevel: 0, wear: 0 };
const WIDE = 6.6;
const DEEP = 2.8;
const STOREY = 1.55;

function pane(z: number): P2[] {
  return [
    [z - 0.72, -0.5],
    [z + 0.72, -0.5],
    [z + 0.72, 0.52],
    [z - 0.72, 0.52],
  ];
}

export function morsel(k: Kit): Piece {
  const p = railPaints(k);
  if (!k.fine) return k.block(DEEP, STOREY * 1.7, WIDE, p.wall, 0, 0);
  const torn = k.paint({ color: 0x9d978b, rough: 0.92 });
  const front: P2[] = [
    [-WIDE / 2 + 0.3, -STOREY + 0.2],
    [-0.9, -STOREY - 0.5],
    [0.4, -STOREY + 0.1],
    [WIDE / 2, -STOREY - 0.3],
    ...ragged(k, WIDE, 0.9).map(([z, y]): P2 => [z, y + STOREY * 0.62]),
  ];
  const floor = (wide: number) => {
    const back = ragged(k, wide, 1.1).map(([z, y]): P2 => [z, DEEP / 2 + y - 0.6]);
    const outline: P2[] = [[-wide / 2, -DEEP / 2], [wide / 2, -DEEP / 2], ...back];
    return k
      .prism(outline, 0.32, torn, { ...FLAT, smooth: 5 })
      .turn(90, 0, 0)
      .turn(0, 90, 0);
  };
  const windows = [-2, 0.1, 2.1];
  const bars = [-2.7, -1.3, 0.3, 1.6, 2.8].map((z, n) =>
    k.tube(
      [
        [-DEEP / 2 + 0.5, 0, z],
        [-DEEP / 2 - 0.7, 0.05, z + 0.1],
        [-DEEP / 2 - 1.5, n % 2 ? 0.6 : -0.5, z + (n - 2) * 0.16],
      ],
      0.05,
      p.iron,
      { sides: 3, caps: false },
    ),
  );
  return joined(
    k
      .prism(front, 0.34, p.wall, { ...FLAT, smooth: 5, holes: windows.map(pane) })
      .turn(0, -90, 0)
      .at(DEEP / 2, 0, 0),
    ...windows.map((z, n) =>
      k
        .panel(1.44, 1.02, n === 1 ? p.pane : p.glass)
        .turn(0, 90, 0)
        .at(DEEP / 2 + 0.02, 0.01, -z),
    ),
    floor(WIDE - 0.4).at(0, -STOREY * 0.62, 0),
    floor(WIDE - 1.6).at(0, STOREY * 0.62, 0),
    ...bars.map((bar, n) => bar.at(0, STOREY * (n % 2 ? 0.62 : -0.62), 0)),
    k.block(0.7, 0.9, 1.2, p.steel, 0, 0).at(-0.3, -0.35, 1.7),
  );
}
