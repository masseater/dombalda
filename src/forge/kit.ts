import { CatmullRomCurve3, Vector3 } from "three";
import type { Label } from "#/label/index.ts";
import type { Team } from "#/parcel/index.ts";
import { hull } from "./hull.ts";
import { joined, Piece } from "./piece.ts";
import { apart, mixed, moved } from "./spots.ts";
import type { V3 } from "./piece.ts";
import { block, corrugated, lathe, loft, prism, tube } from "./solids.ts";
import type { P2 } from "./solids.ts";

export interface Paint {
  color: number;
  rough?: number;
  metal?: number;
  glow?: number;
  beam?: number;
  team?: Team;
}

export type Detail = 0 | 1;

export interface LatticeShape {
  bays: number;
  chord: number;
  brace: number;
  style: "cross" | "zigzag" | "warren";
}

export class Kit {
  readonly detail: Detail;
  readonly paints: Paint[];
  readonly labels: Label[];
  readonly #known: Map<string, number>;
  #roll = 7;

  constructor(detail: Detail = 0, like?: Kit) {
    this.detail = detail;
    this.paints = like?.paints ?? [];
    this.labels = like?.labels ?? [];
    this.#known = like ? like.#known : new Map();
  }

  get fine(): boolean {
    return this.detail === 0;
  }

  dice(): number {
    this.#roll = (Math.imul(this.#roll, 1664525) + 1013904223) | 0;
    return (this.#roll >>> 8) / 16777216;
  }

  paint(paint: Paint): number {
    return this.#once("paint" + JSON.stringify(paint), this.paints, paint);
  }

  label(label: Label): number {
    return this.#once("label" + JSON.stringify(label), this.labels, label);
  }

  #once<T>(key: string, list: T[], item: T): number {
    const old = this.#known.get(key);
    if (old !== undefined) return old;
    list.push(item);
    this.#known.set(key, list.length - 1);
    return list.length - 1;
  }

  block(x: number, y: number, z: number, paint: number, bevel = 0.05, wear = 0.18): Piece {
    const small = Math.min(x, y, z) < (this.fine ? 0.16 : 0.9);
    return block([x, y, z], paint, small ? 0 : bevel, this.fine && !small ? wear : 0);
  }

  prism(
    outline: readonly P2[],
    depth: number,
    paint: number,
    { bevel = 0.05, wear = 0.18, smooth = 30, holes = [] as readonly (readonly P2[])[] } = {},
  ): Piece {
    const round = this.fine ? bevel : bevel > 0.12 ? bevel : 0;
    return prism(outline, depth, paint, {
      bevel: round,
      wear: this.fine ? wear : 0,
      smooth,
      holes,
    });
  }

  turn(profile: readonly P2[], paint: number, { sides = 20, smooth = 35, arc = 360 } = {}): Piece {
    return lathe(profile, paint, { sides: this.fine ? sides : Math.ceil(sides / 2), smooth, arc });
  }

  rod(from: V3, to: V3, radius: number, paint: number, sides = 10): Piece {
    return tube([from, to], radius, paint, { sides: this.#round(sides), caps: true });
  }

  tube(
    path: readonly V3[],
    radius: number | ((share: number) => number),
    paint: number,
    { sides = 8, caps = true } = {},
  ): Piece {
    return tube(path, radius, paint, { sides: this.#round(sides), caps });
  }

  cable(from: V3, to: V3, sag: number, radius: number, paint: number, bends = 8): Piece {
    const steps = this.fine ? bends : Math.max(2, bends >> 1);
    const path = Array.from({ length: steps + 1 }, (_, i): V3 => {
      const s = i / steps;
      return moved(mixed(from, to, s), [0, -4 * sag * s * (1 - s), 0]);
    });
    return tube(path, radius, paint, { sides: this.fine ? 6 : 3, caps: false });
  }

  loft(
    sections: readonly (readonly V3[])[],
    paint: number,
    { smooth = 40, caps = true, closed = true } = {},
  ): Piece {
    return loft(sections, paint, { smooth, caps, closed });
  }

  hull(
    sections: readonly (readonly V3[])[],
    paint: number,
    { bevel = 0.08, wear = 0.22, smooth = 26 } = {},
  ): Piece {
    const shape = this.fine ? { bevel, wear, smooth } : { bevel: 0, wear: 0, smooth };
    return hull(sections, paint, shape);
  }

  hose(through: readonly V3[], radius: number, paint: number, bends = 12): Piece {
    const curve = new CatmullRomCurve3(
      through.map((spot) => new Vector3(...spot)),
      false,
      "centripetal",
    );
    const steps = this.fine ? bends : Math.max(2, Math.ceil(bends / 3));
    const path = curve.getSpacedPoints(steps).map(({ x, y, z }): V3 => [x, y, z]);
    return tube(path, radius, paint, { sides: this.fine ? 7 : 3, caps: true });
  }

  bar(from: V3, to: V3, wide: number, high: number, paint: number): Piece {
    return this.block(apart(from, to), high, wide, paint, 0.03, 0)
      .at(apart(from, to) / 2, 0, 0)
      .aim(from, to);
  }

  corrugated(
    wide: number,
    high: number,
    paint: number,
    period = 0.42,
    depth = 0.1,
    lip = 0,
  ): Piece {
    if (this.fine) return corrugated(wide, high, paint, period, depth, lip);
    return corrugated(wide, high, paint, Math.max(1.6, period * 3), depth);
  }

  lattice(
    from: V3,
    to: V3,
    wide: number,
    high: number,
    paint: number,
    { bays = 6, chord = 0.22, brace = 0.12, style = "zigzag" }: Partial<LatticeShape> = {},
  ): Piece {
    const long = apart(from, to);
    const steps = this.fine ? bays : Math.max(1, Math.round(bays / 2));
    const corner = (i: number, k: number): V3 => {
      const [y = 0, z = 0] = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ][k % 4]!;
      return [(long * i) / steps, (y * high) / 2, (z * wide) / 2];
    };
    const thin = (a: V3, b: V3) => this.#stick(a, b, brace, paint);
    const all = new Piece();
    for (let k = 0; k < 4; k++) all.add(this.#stick(corner(0, k), corner(steps, k), chord, paint));
    for (let i = 0; i <= steps; i++)
      for (let k = 0; k < 4; k++) {
        if (style !== "warren") all.add(thin(corner(i, k), corner(i, k + 1)));
        if (i === steps) continue;
        const even = style === "zigzag" || (i + k) % 2 === 0;
        if (even || style === "cross") all.add(thin(corner(i, k), corner(i + 1, k + 1)));
        if (!even || style === "cross") all.add(thin(corner(i, k + 1), corner(i + 1, k)));
      }
    return all.aim(from, to);
  }

  #stick(a: V3, b: V3, wide: number, paint: number): Piece {
    const long = apart(a, b);
    return block([long, wide, wide], paint, 0, 0)
      .at(long / 2, 0, 0)
      .aim(a, b);
  }

  panel(wide: number, high: number, paint: number): Piece {
    const p = new Piece();
    const [a, b] = [wide / 2, high / 2];
    const out: V3 = [0, 0, 1];
    const spot = (x: number, y: number) => p.point([x, y, 0], out, paint);
    return p.quad(spot(-a, -b), spot(a, -b), spot(a, b), spot(-a, b), out);
  }

  plate(label: Label, wide = label.wide, high = label.high): Piece {
    const paint = this.paint({ color: 0xffffff, rough: 0.55 });
    const p = new Piece();
    const id = this.label(label) + 1;
    const [a, b] = [wide / 2, high / 2];
    const spots = [
      [-a, -b],
      [a, -b],
      [a, b],
      [-a, b],
    ].map(([x = 0, y = 0]) => p.point([x, y, 0], [0, 0, 1], paint));
    p.quad(spots[0]!, spots[1]!, spots[2]!, spots[3]!, [0, 0, 1]);
    p.label.fill(id);
    p.uv.splice(0, 8, 0, 0, 1, 0, 1, 1, 0, 1);
    return p;
  }

  stamp(piece: Piece, label: Label): Piece {
    const id = this.label(label) + 1;
    const { lo, hi } = piece.bounds();
    for (let i = 0; i < piece.count; i++) {
      piece.label[i] = id;
      piece.uv[i * 2] = (piece.pos[i * 3]! - lo[0]) / (hi[0] - lo[0] || 1);
      piece.uv[i * 2 + 1] = (piece.pos[i * 3 + 1]! - lo[1]) / (hi[1] - lo[1] || 1);
    }
    return piece;
  }

  bolts(spots: readonly V3[], radius: number, high: number, paint: number): Piece | null {
    if (!this.fine) return null;
    const profile: P2[] = [
      [radius, 0],
      [radius, high],
      [0, high],
    ];
    const bolt = lathe(profile, paint, { sides: 6, smooth: 10, arc: 360 });
    return joined(...spots.map((spot) => bolt.copy().at(...spot)));
  }

  #round(sides: number): number {
    return this.fine ? sides : Math.max(4, Math.ceil(sides / 2));
  }
}
