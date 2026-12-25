import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { cabin } from "./cabin.ts";
import { railPaints } from "./rail-paints.ts";

export const SHELL = { half: 2.4, floor: -1.45, eave: 1.62, top: 2.42, rail: -2.9, fold: 0.5 };

export type Glass = "lit" | "dark" | "none";
export type Skin = "ribbed" | "plain" | "coat";

export interface Bay {
  door?: boolean;
  wide: number;
  glass: Glass;
}

export interface Coach {
  long: number;
  skin: Skin;
  right: readonly Bay[];
  left?: readonly Bay[];
  seed?: number;
}

const SILL = -1.2;
const WAIST = -0.42;
const BELT = -0.08;
const HEAD = 1.2;
const FLAT = { bevel: 0, wear: 0 };

const rect = (x0: number, x1: number, y0: number, y1: number): P2[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

function pane(k: Kit, wide: number, high: number, glass: Glass, seed: number): Piece | null {
  if (glass === "none") return null;
  if (glass === "dark") return k.panel(wide, high, railPaints(k).glass);
  return cabin(k, wide, high, seed);
}

function framed(k: Kit, wide: number, high: number, rim: number, paint: number): Piece {
  const [a, b] = [wide / 2, high / 2];
  const holes = [rect(-a, a, -b, b)];
  return k.prism(rect(-a - rim, a + rim, -b - rim, b + rim), 0.06, paint, { ...FLAT, holes });
}

interface Look {
  bay: Bay;
  skin: Skin;
  seed: number;
}

function wall(k: Kit, { bay: { wide, glass }, skin, seed }: Look): Piece {
  const p = railPaints(k);
  const z = SHELL.half;
  const tone = skin === "coat" ? p.first : p.steel;
  const belt = skin === "coat" ? p.second : p.first;
  const clear = Math.max(0.5, wide - 0.5);
  const [tall, middle, half] = [0.98, 0.6, clear / 2];
  const lower = WAIST - SILL;
  const low = (SILL + WAIST) / 2;
  if (!k.fine)
    return joined(
      k.panel(clear, tall, glass === "lit" ? p.pane : p.glass).at(0, middle, z + 0.05),
      k.panel(wide, BELT - WAIST, belt).at(0, (BELT + WAIST) / 2, z + 0.05),
    );
  const ribs =
    skin === "ribbed"
      ? k.corrugated(lower, wide, p.ribbed, 0.24, 0.07).turn(0, 0, 90)
      : k.panel(wide, lower, tone);
  const holes = [rect(-half, half, middle - tall / 2, middle + tall / 2)];
  return joined(
    ribs.at(0, low, z - 0.02),
    k.block(wide, BELT - WAIST, 0.14, belt, 0, 0).at(0, (BELT + WAIST) / 2, z - 0.06),
    k
      .prism(rect(-wide / 2, wide / 2, BELT, HEAD), 0.12, tone, { ...FLAT, holes })
      .at(0, 0, z - 0.06),
    framed(k, clear, tall, 0.07, p.trim).at(0, middle, z + 0.01),
    pane(k, clear, tall, glass, seed)?.at(0, middle, z - 0.07),
    clear > 1.7 && k.block(0.09, tall, 0.1, p.trim, 0, 0).at(0, middle, z - 0.02),
  );
}

export interface Doorway {
  wide: number;
  glass: Glass;
  ajar?: number;
  bare?: boolean;
  seed?: number;
}

function leaf(k: Kit, wide: number, { glass, bare = false, seed = 0 }: Doorway): Piece {
  const p = railPaints(k);
  const [y0, y1] = [SILL + 0.02, HEAD - 0.04];
  const [w, h, middle] = [wide * 0.56, 1.02, 0.52];
  const holes = [rect(-w / 2, w / 2, middle - h / 2, middle + h / 2)];
  return joined(
    k.prism(rect(-wide / 2, wide / 2, y0, y1), 0.08, bare ? p.steel : p.first, { ...FLAT, holes }),
    framed(k, w, h, 0.05, p.trim).at(0, middle, 0.03),
    bare && k.panel(wide, BELT - WAIST, p.first).at(0, (BELT + WAIST) / 2 - 0.17, 0.045),
    pane(k, w, h, glass, seed)?.at(0, middle, -0.01),
  );
}

export function doors(k: Kit, way: Doorway): Piece {
  const p = railPaints(k);
  const { wide, glass, ajar = 0 } = way;
  const half = wide / 2;
  const z = SHELL.half;
  if (!k.fine)
    return joined(
      k.panel(wide, HEAD - SILL, way.bare ? p.steel : p.first).at(0, (HEAD + SILL) / 2, z + 0.03),
      k.panel(wide * 0.6, 1, glass === "lit" ? p.pane : p.glass).at(0, 0.52, z + 0.07),
    );
  const own = leaf(k, half - 0.03, way);
  return joined(
    own.copy().at(half / 2 + ajar, 0, z - 0.13),
    own
      .copy()
      .flip("x")
      .at(-half / 2 - ajar, 0, z - 0.13),
    k.block(0.05, HEAD - SILL - 0.08, 0.1, p.rubber, 0, 0).at(ajar + 0.02, 0, z - 0.13),
    k.block(wide, 0.06, 0.16, p.tread, 0, 0).at(0, SILL, z - 0.06),
    k.panel(wide, 0.05, p.mark).at(0, SILL + 0.1, z - 0.05),
  );
}

export function flank(k: Kit, bays: readonly Bay[], skin: Skin, seed = 0): Piece {
  const p = railPaints(k);
  const long = bays.reduce((sum, bay) => sum + bay.wide, 0);
  const z = SHELL.half;
  const parts: Piece[] = [];
  let x = -long / 2;
  bays.forEach((bay, n) => {
    const { wide, glass } = bay;
    const look = { bay, skin, seed: seed + n };
    const piece = bay.door
      ? doors(k, { wide, glass, bare: skin === "ribbed", seed: seed + n })
      : wall(k, look);
    parts.push(piece.at(x + wide / 2, 0, 0));
    x += wide;
  });
  const frieze = (HEAD + SHELL.eave) / 2;
  if (!k.fine) return joined(...parts);
  return joined(
    ...parts,
    k.block(long, SHELL.eave - HEAD, 0.14, p.first, 0, 0).at(0, frieze, z - 0.05),
    k
      .block(long, SILL - SHELL.floor, 0.2, skin === "coat" ? p.first : p.steel, 0, 0)
      .at(0, (SHELL.floor + SILL) / 2, z - 0.12),
    k.panel(long, 0.05, p.second).at(0, HEAD + 0.05, z + 0.03),
    k.block(long, 0.07, 0.12, p.trim, 0, 0).at(0, SHELL.eave + 0.02, z + 0.03),
    k.block(0.34, 0.2, 0.12, p.trim, 0, 0).at(long * 0.18, frieze + 0.02, z + 0.04),
    k.panel(0.24, 0.13, p.lamp).at(long * 0.18, frieze + 0.02, z + 0.11),
  );
}

const ARCH: readonly P2[] = [
  [2.4, 1.62],
  [2.37, 1.85],
  [2.24, 2.04],
  [1.98, 2.18],
  [1.5, 2.3],
  [0.75, 2.39],
  [0, 2.42],
];
const LOW_ARCH: readonly P2[] = [
  [2.4, 1.62],
  [2.24, 2.04],
  [1.5, 2.3],
];

function arch(x: number, wide: number, high: number, line = ARCH): V3[] {
  const mirrored = line.filter(([z]) => z > 0).toReversed();
  const whole = [...line, ...mirrored.map(([z, y]): P2 => [-z, y])];
  return whole.map(([z, y]): V3 => [x, SHELL.eave + (y - SHELL.eave) * high, z * wide]);
}

function roof(k: Kit, long: number): Piece {
  const p = railPaints(k);
  const half = long / 2;
  const cut = half - SHELL.fold;
  const open = { smooth: 32, caps: false, closed: false };
  const sections = [
    arch(-half + 0.08, 0.86, 0.42),
    arch(-cut, 1, 1),
    arch(cut, 1, 1),
    arch(half - 0.08, 0.86, 0.42),
  ];
  const line = arch(0, 1, 1);
  const rims = [line.slice(0, 5), line.slice(-5)].map((own) => {
    const at = (x: number) => own.map(([, y, z]): V3 => [x, y + 0.012, z * 1.004]);
    return k.loft([at(-cut), at(cut)], p.first, open);
  });
  const count = Math.floor((cut * 2) / 1.7);
  const beads = Array.from({ length: count }, (_, n) => {
    const x = ((n + 0.5) / count - 0.5) * cut * 2;
    const bead = line.slice(3, -3).map(([, y, z]): V3 => [x, y + 0.02, z]);
    return k.tube(bead, 0.045, p.roof, { sides: 3, caps: false });
  });
  return joined(k.loft(sections, p.roof, open), ...rims, ...beads);
}

export function endWall(k: Kit, open: boolean): Piece {
  const p = railPaints(k);
  const { half, floor, eave, fold } = SHELL;
  const door = 1.0;
  const wide = Math.hypot(half - door, fold);
  const lean = (Math.atan2(fold, half - door) * 180) / Math.PI;
  const outline: P2[] = [
    [0, floor],
    [wide, floor],
    [wide, eave],
    [wide * 0.85, eave + 0.34],
    [0, eave + 0.52],
  ];
  const wing = k
    .prism(outline, 0.1, p.steel, FLAT)
    .turn(0, 90, 0)
    .flip("z")
    .turn(0, -lean, 0)
    .at(0, 0, door);
  const rung = (y: number) => k.rod([-0.2, y, 1.5], [-0.34, y, 2.06], 0.032, p.steel, 4);
  return joined(
    wing,
    wing.copy().flip("z"),
    !open && k.block(0.08, 3.2, door * 2, p.trim, 0, 0).at(0, floor + 1.7, 0),
    k.block(0.1, 0.36, door * 2, p.steel, 0, 0).at(0, eave + 0.32, 0),
    k.fine && joined(...[-0.8, -0.2, 0.4, 1.0].map(rung)),
    k.fine && k.rod([-0.12, -1.3, -1.9], [-0.16, 1.7, -1.9], 0.06, p.trim, 5),
  );
}

function hull(k: Kit, { long, skin }: Coach): Piece {
  const p = railPaints(k);
  const half = long / 2;
  const cut = half - SHELL.fold;
  const tone = skin === "coat" ? p.first : p.steel;
  const top = (x: number, high = 1, wide = 1) => arch(x, wide, high, LOW_ARCH);
  const base = (x: number, wide = 1): V3[] => [
    [x, SHELL.floor, 2.4 * wide],
    [x, SHELL.eave, 2.4 * wide],
    [x, SHELL.eave, -2.4 * wide],
    [x, SHELL.floor, -2.4 * wide],
  ];
  const body = k.loft([base(-half, 0.6), base(-cut), base(cut), base(half, 0.6)], tone, {
    smooth: 10,
  });
  const lid = k.loft([top(-half, 0.5, 0.7), top(-cut), top(cut), top(half, 0.5, 0.7)], p.roof, {
    smooth: 40,
    caps: false,
    closed: false,
  });
  const band = k.panel(cut * 2, SHELL.eave - HEAD + 0.3, p.first);
  return joined(
    body,
    lid,
    band.copy().at(0, SHELL.eave - 0.05, SHELL.half + 0.03),
    band.turn(0, 180, 0).at(0, SHELL.eave - 0.05, -SHELL.half - 0.03),
  );
}

export function coach(k: Kit, spec: Coach): Piece {
  const { long, skin, right, left = right, seed = 0 } = spec;
  const half = long / 2;
  const sides = joined(flank(k, right, skin, seed), flank(k, left, skin, seed + 2).flip("z"));
  if (!k.fine) return joined(hull(k, spec), sides);
  const end = endWall(k, true);
  return joined(
    sides,
    roof(k, long),
    k
      .panel(long - 0.3, SHELL.half * 2 - 0.3, railPaints(k).grime)
      .turn(90, 0, 0)
      .at(0, SHELL.floor + 0.03, 0),
    end.copy().at(half - 0.02, 0, 0),
    end.flip("x").at(-half + 0.02, 0, 0),
  );
}
