import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Mark } from "#/label/index.ts";
import { railPaints } from "./paints.ts";

function fan(k: Kit, radius: number): Piece {
  const p = railPaints(k);
  const ring: readonly P2[] = [
    [radius + 0.08, 0],
    [radius + 0.08, 0.1],
    [radius - 0.05, 0.04],
  ];
  const well: readonly P2[] = [
    [radius, 0.03],
    [0, 0.03],
  ];
  const guard = [0, 60, 120].map((turn) =>
    k
      .block(radius * 2, 0.02, 0.05, p.cooler, 0, 0)
      .turn(0, turn, 0)
      .at(0, 0.09, 0),
  );
  const blade = Array.from({ length: 4 }, (_, n) =>
    k
      .panel(radius * 0.78, radius * 0.5, p.iron)
      .turn(-70, 0, 0)
      .at(radius * 0.5, 0.06, 0)
      .turn(0, n * 90 + 9, 0),
  );
  return joined(
    k.fine && k.turn(ring, p.cooler, { sides: 14 }),
    k.turn(well, p.vent, { sides: 14 }),
    ...(k.fine ? [...guard, ...blade] : []),
  );
}

export interface Cooler {
  long: number;
  wide: number;
  high: number;
  fans: number;
  coat?: "first" | "second" | "bare";
}

export function cooler(k: Kit, { long, wide, high, fans, coat = "bare" }: Cooler): Piece {
  const p = railPaints(k);
  const paint = coat === "bare" ? p.cooler : p[coat];
  const [a, b] = [wide / 2, long / 2];
  const profile: readonly P2[] = [
    [-a, 0],
    [a, 0],
    [a, high * 0.5],
    [a - 0.34, high],
    [-a + 0.34, high],
    [-a, high * 0.5],
  ];
  const slats = (s: number) =>
    k
      .corrugated(high * 0.4, long - 0.36, p.vent, 0.13, 0.05)
      .turn(0, 0, 90)
      .at(0, high * 0.27, a + 0.015)
      .turn(0, s > 0 ? 0 : 180, 0);
  const radius = Math.min(a * 0.62, (long / fans) * 0.38);
  const spots = Array.from({ length: fans }, (_, n) => ((n + 0.5) / fans - 0.5) * long * 0.94);
  const grille = k.panel(wide - 0.9, high * 0.4, p.vent).turn(0, 90, 0);
  return joined(
    k.prism(profile, long, paint, { bevel: 0, wear: 0.1, smooth: 10 }).turn(0, 90, 0),
    ...spots.map((x) => fan(k, radius).at(x, high - 0.02, 0)),
    k.fine && slats(1),
    k.fine && slats(-1),
    grille.copy().at(b + 0.012, high * 0.5, 0),
    grille.turn(0, 180, 0).at(-b - 0.012, high * 0.5, 0),
  );
}

export function dome(k: Kit): Piece {
  const p = railPaints(k);
  const profile: readonly P2[] = [
    [0.24, 0],
    [0.24, 0.12],
    [0.44, 0.16],
    [0.36, 0.36],
    [0, 0.44],
  ];
  return k.turn(profile, p.cooler, { sides: 12 });
}

export function boards(k: Kit, long: number): Piece | null {
  if (!k.fine) return null;
  const p = railPaints(k);
  const legs = Array.from({ length: Math.ceil(long / 1.4) }, (_, n) =>
    k.block(0.06, 0.16, 0.5, p.frame, 0, 0).at(-long / 2 + 0.3 + n * 1.35, 0.08, 0),
  );
  return joined(
    ...[-0.16, 0.16].map((z) => k.block(long, 0.05, 0.24, p.floor, 0, 0).at(0, 0.18, z)),
    ...legs,
  );
}

export function conduit(k: Kit, path: readonly V3[], radius: number): Piece | null {
  if (!k.fine) return null;
  return k.tube(path, radius, railPaints(k).trim, { sides: 5 });
}

export function fuseBox(k: Kit): Piece {
  const p = railPaints(k);
  return joined(
    k.block(0.9, 0.34, 0.6, p.frame, 0, 0).at(0, 0.24, 0),
    k.fine && k.panel(0.7, 0.42, p.mark).turn(-90, 0, 0).at(0, 0.42, 0),
    ...[-0.3, 0.3].map((x) => k.fine && k.block(0.1, 0.1, 0.5, p.insulator, 0, 0).at(x, 0.04, 0)),
  );
}

export function arrester(k: Kit): Piece | null {
  if (!k.fine) return null;
  const p = railPaints(k);
  const sheds: P2[] = [[0.1, 0]];
  for (let n = 0; n < 4; n++) sheds.push([0.17, 0.06 + n * 0.14], [0.09, 0.12 + n * 0.14]);
  sheds.push([0, 0.66]);
  return k.turn(sheds, p.insulator, { sides: 9, smooth: 10 });
}

export function louvre(k: Kit, wide: number, high: number): Piece {
  const { pane } = railPaints(k);
  const own = k.panel(wide, high, pane);
  const slats = Math.max(2, Math.round(high / 0.24));
  const marks: Mark[] = [
    { rect: [0, 0, wide, high], fill: "#c98f45" },
    ...Array.from({ length: slats }, (_, n): Mark => {
      const step = high / slats;
      return { rect: [0, n * step + step * 0.58, wide, step * 0.42], fill: "#2a1c0e" };
    }),
    ...[0, 0.5, 1].map((s): Mark => ({
      rect: [s * (wide - 0.12), 0, 0.12, high],
      fill: "#1e150c",
    })),
  ];
  return k.stamp(own, { wide, high, marks, fine: 48 }).turn(0, -90, 0);
}
