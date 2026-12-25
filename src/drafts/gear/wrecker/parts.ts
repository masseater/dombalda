import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label, Mark } from "#/label/index.ts";
import type { Paints } from "./paints.ts";

export const SIDES = [1, -1] as const;

export interface Station {
  x: number;
  y: number;
  up: number;
  down: number;
  wide: number;
  z?: number;
  chop?: number;
}

export interface GirderShape {
  lip?: number;
  bevel?: number;
  wear?: number;
  smooth?: number;
}

const unit2 = ([x, y]: P2): P2 => {
  const long = Math.hypot(x, y) || 1;
  return [x / long, y / long];
};

function normalAt(stations: readonly Station[], i: number): P2 {
  const [a, b] = [stations[Math.max(0, i - 1)]!, stations[Math.min(stations.length - 1, i + 1)]!];
  const [dx, dy] = unit2([b.x - a.x, b.y - a.y]);
  return [-dy, dx];
}

export function girder(
  k: Kit,
  stations: readonly Station[],
  paint: number,
  { lip = 0, ...shape }: GirderShape = {},
): Piece {
  const ring = (from: (each: Station) => number, to: (each: Station) => number, out: number) =>
    stations.map((each, i): V3[] => {
      const [nx, ny] = normalAt(stations, i);
      const { x, y, wide, z = 0, chop = 0 } = each;
      const half = wide / 2 + out;
      const [low, high] = [from(each), to(each)];
      const at = (off: number, side: number): V3 => [x + nx * off, y + ny * off, z + side];
      if (chop <= 0) return [at(high, half), at(high, -half), at(low, -half), at(low, half)];
      return [
        at(high, half - chop),
        at(high, chop - half),
        at(high - chop, -half),
        at(low + chop, -half),
        at(low, chop - half),
        at(low, half - chop),
        at(low + chop, half),
        at(high - chop, half),
      ];
    });
  const base = (each: Station) => -each.down;
  const top = (each: Station) => each.up;
  const web = k.hull(ring(base, top, 0), paint, shape);
  if (lip <= 0 || !k.fine) return web;
  const flat = { bevel: 0.04, wear: 0, smooth: 26 };
  const flange = (from: (each: Station) => number, to: (each: Station) => number) =>
    k.hull(ring(from, to, lip), paint, flat);
  return joined(
    web,
    flange(
      (each) => top(each) - 0.02,
      (each) => top(each) + 0.12,
    ),
    flange(
      (each) => base(each) - 0.12,
      (each) => base(each) + 0.02,
    ),
  );
}

export function rolled(k: Kit, profile: readonly P2[], paint: number, sides = 18): Piece {
  return k.turn(profile, paint, { sides }).turn(0, 0, -90);
}

export function drum(k: Kit, radius: number, wide: number, paint: number, sides = 18): Piece {
  const cut = Math.min(radius, wide) * 0.12;
  const half = wide / 2;
  const chamfered: P2[] = [
    [0, -half],
    [radius - cut, -half],
    [radius, cut - half],
    [radius, half - cut],
    [radius - cut, half],
    [0, half],
  ];
  const plain: P2[] = [
    [0, -half],
    [radius, -half],
    [radius, half],
    [0, half],
  ];
  const profile = radius < 0.55 || !k.fine ? plain : chamfered;
  return k.turn(profile, paint, { sides }).turn(90, 0, 0);
}

export function bolted(
  k: Kit,
  ring: number,
  count: number,
  radius: number,
  paint: number,
): Piece | null {
  const spots = Array.from({ length: count }, (_, i): V3 => {
    const a = (i / count) * Math.PI * 2;
    return [Math.cos(a) * ring, 0, Math.sin(a) * ring];
  });
  return k.bolts(spots, radius, radius * 0.9, paint)?.turn(90, 0, 0) ?? null;
}

export function studs(k: Kit, spots: readonly P2[], radius: number, paint: number): Piece | null {
  const flat = spots.map(([x, y]): V3 => [x, 0, -y]);
  return k.bolts(flat, radius, radius * 0.9, paint)?.turn(90, 0, 0) ?? null;
}

export function boss(k: Kit, p: Paints, radius: number, wide: number, paint: number): Piece {
  const face = joined(
    disc(k, radius * 0.56, p.cast, 12).at(0, 0, wide / 2 + 0.13),
    bolted(k, radius * 0.78, 6, radius * 0.1, p.cast)?.at(0, 0, wide / 2 - 0.02),
  );
  return joined(drum(k, radius, wide, paint, 14), k.fine && face, k.fine && face.copy().flip("z"));
}

export function turntable(k: Kit, p: Paints, radius: number, teeth = 18): Piece {
  if (!k.fine) return drum(k, radius, 0.7, p.pale, 14).turn(90, 0, 0).at(0, 0.35, 0);
  const gear = Array.from({ length: teeth * 2 }, (_, i): P2 => {
    const a = ((Math.floor(i / 2) + (i % 2 ? 0.5 : 0)) / teeth) * Math.PI * 2;
    const r = radius * (i % 2 ? 0.9 : 1.04);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  return joined(
    k.prism(gear, 0.3, p.worn, { bevel: 0, wear: 0 }).at(0, 0, -0.15),
    drum(k, radius * 0.84, 0.36, p.pale, 16).at(0, 0, -0.44),
    bolted(k, radius * 0.68, 8, radius * 0.075, p.cast)?.at(0, 0, -0.62),
    drum(k, radius * 0.4, 0.3, p.cast, 10).at(0, 0, -0.74),
  ).turn(90, 0, 0);
}

function disc(k: Kit, radius: number, paint: number, sides: number): Piece {
  return k
    .turn(
      [
        [radius, -0.2],
        [radius, 0],
        [0, 0],
      ],
      paint,
      { sides },
    )
    .turn(90, 0, 0);
}

export interface Ram {
  barrel: Piece;
  rod: Piece;
}

export interface RamShape {
  long: number;
  bore: number;
  sleeve?: number;
  paint?: number;
  guard?: boolean;
}

function sleeveOf(k: Kit, p: Paints, b: number, end: number, skin: number): Piece {
  const line = 1.24 * b;
  const pipe: V3[] = [
    [0.9 * b, b * 0.8, 0],
    [1.2 * b, line, 0],
    [end - 1.9 * b, line, 0],
    [end - 1.2 * b, b * 1.1, 0],
  ];
  const clamp = (share: number) =>
    k.block(b * 0.35, b * 0.5, b * 0.42, p.frame, 0, 0).at(end * share, b * 1.08, 0);
  const profile: P2[] = [
    [0, 0.4 * b],
    [b * 0.9, 0.4 * b],
    [b, 0.55 * b],
    [b, end - 1.5 * b],
    [b * 1.2, end - 1.45 * b],
    [b * 1.2, end - 0.1 * b],
    [b * 1.05, end],
    [0, end],
  ];
  return joined(
    rolled(k, profile, skin, b > 0.4 ? 14 : 11),
    drum(k, b * 0.95, b * 1.7, p.cast, b > 0.4 ? 14 : 10),
    k.fine && drum(k, b * 0.5, b * 2.1, p.frame, 8),
    k.fine && k.tube(pipe, b * 0.13, p.pipe, { sides: 5 }),
    k.fine && joined(clamp(0.28), clamp(0.58)),
  );
}

export function ram(
  k: Kit,
  p: Paints,
  { long, bore: b, sleeve = long * 0.58, paint = p.body, guard = false }: RamShape,
): Ram {
  if (!k.fine)
    return {
      barrel: k.rod([-b, 0, 0], [sleeve, 0, 0], b, paint, 9),
      rod: k.rod([-long * 0.8, 0, 0], [b * 0.6, 0, 0], b * 0.62, p.chrome, 7),
    };
  const eye: P2[] = [
    [0, -1.5 * b],
    [b * 0.75, -1.5 * b],
    [b * 0.95, -1.1 * b],
    [b * 0.95, 0],
    [0, 0],
  ];
  const shield: P2[] = [
    [-long * 0.42, b * 1.32],
    [-b * 0.6, b * 1.1],
    [-b * 0.2, b * 0.7],
    [-b * 0.2, b * 0.95],
    [-b * 0.6, b * 1.32],
    [-long * 0.42, b * 1.5],
  ];
  const rod = joined(
    k.rod([-long * 0.9, 0, 0], [-b * 0.5, 0, 0], b * 0.6, p.chrome, 12),
    rolled(k, eye, p.cast, 10),
    drum(k, b * 0.9, b * 1.5, p.cast, b > 0.4 ? 14 : 10),
    k.fine && drum(k, b * 0.48, b * 1.95, p.frame, 8),
    k.fine && guard && k.prism(shield, b * 1.9, paint, { bevel: 0.03, wear: 0 }),
  );
  return { barrel: sleeveOf(k, p, b, sleeve, paint), rod };
}

export function between(piece: Piece, from: V3, to: V3): Piece {
  const [x, y, z] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const lean = (Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI;
  const turn = (-Math.atan2(z, x) * 180) / Math.PI;
  return piece
    .copy()
    .turn(0, 0, lean)
    .turn(0, turn, 0)
    .at(...from);
}

export function rail(k: Kit, path: readonly V3[], high: number, paint: number, r = 0.055): Piece {
  const up = (spot: V3, by: number): V3 => [spot[0], spot[1] + by, spot[2]];
  const lines = k.fine ? [1, 0.52] : [1];
  return joined(
    ...path.map((spot) => k.rod(spot, up(spot, high), r, paint, 6)),
    ...lines.flatMap((share) =>
      path
        .slice(1)
        .map((spot, i) => k.rod(up(path[i]!, high * share), up(spot, high * share), r, paint, 6)),
    ),
  );
}

export function ladder(k: Kit, wide: number, high: number, paint: number, gap = 0.34): Piece {
  const rungs = k.fine ? Math.round(high / gap) : 0;
  return joined(
    ...SIDES.map((s) => k.block(0.09, high, 0.12, paint, 0, 0).at((s * wide) / 2, high / 2, 0)),
    ...Array.from({ length: rungs }, (_, i) =>
      k.rod([-wide / 2, (i + 0.5) * gap, 0], [wide / 2, (i + 0.5) * gap, 0], 0.035, paint, 5),
    ),
  );
}

export function louvre(
  k: Kit,
  [wide, high]: P2,
  slats: number,
  paint: number,
  dark: number,
): Piece {
  const step = high / slats;
  const slat = (_: unknown, i: number) =>
    k
      .block(wide - 0.06, step * 0.95, 0.05, paint, 0, 0)
      .turn(-38, 0, 0)
      .at(0, (i + 0.5) * step - high / 2, 0);
  return joined(
    k.block(wide, high, 0.06, dark, 0, 0).at(0, 0, -0.1),
    k.fine && joined(...Array.from({ length: slats }, slat)),
  );
}

export function bars(k: Kit, [wide, high]: P2, [across, up]: P2, r: number, paint: number): Piece {
  const line = (from: V3, to: V3) => k.rod(from, to, r, paint, 6);
  const spread = (count: number, span: number) =>
    Array.from({ length: count }, (_, i) => (count < 2 ? 0 : (i / (count - 1) - 0.5) * span));
  return joined(
    ...spread(across, wide).map((x) => line([x, -high / 2, 0], [x, high / 2, 0])),
    ...spread(up, high).map((y) => line([-wide / 2, y, 0], [wide / 2, y, 0])),
  );
}

export function hbeam(k: Kit, long: number, deep: number, wide: number, paint: number): Piece {
  const [d, w, t] = [deep / 2, wide / 2, deep * 0.09];
  const line: P2[] = [
    [-w, -d],
    [w, -d],
    [w, t - d],
    [t, t - d],
    [t, d - t],
    [w, d - t],
    [w, d],
    [-w, d],
    [-w, d - t],
    [-t, d - t],
    [-t, t - d],
    [-w, t - d],
  ];
  return k.prism(line, long, paint, { bevel: 0, wear: 0 }).turn(0, 90, 0);
}

export const print = (wide: number, high: number, marks: readonly Mark[], fine?: number): Label =>
  fine === undefined ? { wide, high, marks } : { wide, high, marks, fine };

export function stripes(wide: number, high: number, pitch = high * 1.1): Label {
  const bands: string[] = [];
  const half = pitch / 2;
  for (let x = -high; x < wide + high; x += pitch)
    bands.push(`M${x} ${high}L${x + high} 0h${half}L${x + half} ${high}z`);
  const ground: Mark = { rect: [0, 0, wide, high], fill: "#e2a916" };
  return print(wide, high, [ground, { path: bands.join(""), fill: "#17181a" }], 28);
}

export function striped(k: Kit, wide: number, high: number, thick: number, paint: number): Piece {
  const board = k.block(wide, high, thick, paint, 0.02, 0);
  return k.fine ? k.stamp(board, stripes(wide, high)) : board;
}
