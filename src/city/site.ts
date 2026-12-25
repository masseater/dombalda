import { Matrix4, Quaternion, Vector3 } from "three/webgpu";
import { LOTS, diceOf } from "#/rules/index.ts";
import type { Dice, Lot } from "#/rules/index.ts";
import type { Box, BoxLook } from "./boxes.ts";
import type { Panel } from "./panel.ts";
import type { Prop, PropName } from "./props.ts";
import type { Art } from "./signs.ts";

export type Range = readonly [low: number, high: number];
export type Face = 0 | 1 | 2 | 3;

export interface Volume {
  u: Range;
  o: Range;
  y: Range;
}

export interface Flank {
  at: Vector3;
  turn: Quaternion;
  wide: number;
  gap: number;
  over: number;
}

export type Skin = Pick<Panel, "style" | "finish" | "wall"> &
  Partial<Pick<Panel, "trim" | "thick" | "inner">> & { bay?: number; story?: number };

export interface Bulk {
  x: Range;
  y: Range;
  out: Range;
  tip?: number;
}

export type Dress = Pick<Box, "look" | "color"> &
  Partial<Pick<Box, "art" | "lit" | "shade" | "inner">>;

const UP = new Vector3(0, 1, 0);
const LAID = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const ACROSS = new Vector3(1, 0, 0);
const TIP = new Quaternion();
const NONE = { gap: 99, over: 0 };
const NEAR = 4.4;
const SIDES = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const;

const neighborOf = (lot: Lot, side: number): { gap: number; over: number } => {
  const [nx, nz] = SIDES[side]!;
  let found = NONE;
  for (const other of LOTS) {
    if (other.id === lot.id) continue;
    const [dx, dz] = [other.x - lot.x, other.z - lot.z];
    const gap = nx ? dx * nx - (lot.w + other.w) / 2 : dz * nz - (lot.d + other.d) / 2;
    const lap = nx ? (lot.d + other.d) / 2 - Math.abs(dz) : (lot.w + other.w) / 2 - Math.abs(dx);
    if (gap >= -0.5 && lap >= 1 && gap < found.gap) found = { gap, over: other.h };
  }
  return found;
};

const openness = (gap: number): number => (gap > 90 ? 14 : Math.min(gap, 30));

export class Site {
  readonly lot: Lot;
  readonly dice: Dice;
  readonly side: number;
  readonly wide: number;
  readonly deep: number;
  readonly panels: Panel[] = [];
  readonly boxes: Box[] = [];
  readonly props: Prop[] = [];
  readonly #yaw: number;
  readonly #near: readonly { gap: number; over: number }[];

  constructor(lot: Lot, front?: number, seed = lot.id) {
    this.lot = lot;
    this.dice = diceOf(seed * 7919 + 17);
    const near = [0, 1, 2, 3].map((side) => neighborOf(lot, side));
    const widest = near.reduce(
      (best, { gap }, side) => (openness(gap) > openness(near[best]!.gap) + 0.4 ? side : best),
      0,
    );
    this.side = front ?? widest;
    this.#yaw = (this.side * Math.PI) / 2;
    this.#near = [0, 1, 2, 3].map((face) => near[(this.side + face) % 4]!);
    [this.wide, this.deep] = this.side % 2 ? [lot.d, lot.w] : [lot.w, lot.d];
  }

  get whole(): Volume {
    return {
      u: [-this.wide / 2, this.wide / 2],
      o: [-this.deep / 2, this.deep / 2],
      y: [0, this.lot.h],
    };
  }

  gap(face: Face): number {
    return this.#near[face]!.gap;
  }

  over(face: Face): number {
    return this.#near[face]!.over;
  }

  turned(extra = 0): Quaternion {
    return new Quaternion().setFromAxisAngle(UP, this.#yaw + extra);
  }

  spot(u: number, y: number, o: number): Vector3 {
    const [c, s] = [Math.cos(this.#yaw), Math.sin(this.#yaw)];
    return new Vector3(this.lot.x + u * c + o * s, y, this.lot.z - u * s + o * c);
  }

  flank({ u, o }: Volume, face: Face): Flank {
    const corners = [
      [u[0], o[1]],
      [u[1], o[1]],
      [u[1], o[0]],
      [u[0], o[0]],
    ] as const;
    const [cu, co] = corners[face]!;
    return {
      at: this.spot(cu, 0, co),
      turn: this.turned((face * Math.PI) / 2),
      wide: face % 2 ? o[1] - o[0] : u[1] - u[0],
      gap: this.gap(face),
      over: this.over(face),
    };
  }

  from({ at, turn }: Flank, x: number, y: number, out: number): Vector3 {
    return new Vector3(x, y, out).applyQuaternion(turn).add(at);
  }

  wall(flank: Flank, y: Range, skin: Skin, x: Range = [0, flank.wide]): void {
    const [wide, high] = [x[1] - x[0], y[1] - y[0]];
    if (wide < 0.05 || high < 0.05) return;
    const { bay = 3, story = 3.2, trim = skin.wall, ...rest } = skin;
    this.panels.push({
      ...rest,
      trim,
      lot: this.lot.id,
      at: this.from(flank, x[0], y[0], 0),
      turn: flank.turn,
      wide,
      high,
      bays: Math.max(1, Math.round(wide / bay)),
      floors: Math.max(1, Math.round(high / story)),
      seed: Math.floor(this.dice.next() * 900) + 1,
      shade: flank.gap < NEAR ? flank.over : 0,
    });
  }

  walls(volume: Volume, y: Range, skins: readonly (Skin | null)[]): void {
    skins.forEach((skin, face) => {
      if (skin) this.wall(this.flank(volume, face as Face), y, skin);
    });
  }

  lid({ u, o }: Volume, y: number, skin: Skin, down = false): void {
    const turn = this.turned().multiply(LAID);
    const at = this.spot(u[0], y, o[1]);
    const [wide, high] = [u[1] - u[0], o[1] - o[0]];
    if (down) {
      turn.copy(this.turned()).multiply(LAID.clone().invert());
      at.copy(this.spot(u[0], y, o[0]));
    }
    const { bay = 3, story = 3, trim = skin.wall, ...rest } = skin;
    this.panels.push({
      ...rest,
      trim,
      lot: this.lot.id,
      at,
      turn,
      wide,
      high,
      bays: Math.max(1, Math.round(wide / bay)),
      floors: Math.max(1, Math.round(high / story)),
      seed: Math.floor(this.dice.next() * 900) + 1,
    });
  }

  slope(
    corners: readonly [from: Vector3, to: Vector3, up: Vector3],
    lean: Range,
    skin: Skin,
  ): void {
    const [from, to, up] = corners;
    const along = to.clone().sub(from);
    const wide = along.length();
    along.divideScalar(wide);
    const rise = up.clone().sub(from);
    rise.addScaledVector(along, -rise.dot(along));
    const high = rise.length();
    rise.divideScalar(high);
    const out = along.clone().cross(rise);
    const { bay = 3, story = 3, trim = skin.wall, ...rest } = skin;
    this.panels.push({
      ...rest,
      trim,
      lot: this.lot.id,
      at: from.clone(),
      turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(along, rise, out)),
      wide,
      high,
      lean: [lean[0] / high, lean[1] / high],
      bays: Math.max(1, Math.round(wide / bay)),
      floors: Math.max(1, Math.round(high / story)),
      seed: Math.floor(this.dice.next() * 900) + 1,
    });
  }

  box(flank: Flank, { x, y, out, tip = 0 }: Bulk, dress: Dress): void {
    const size = [x[1] - x[0], y[1] - y[0], out[1] - out[0]] as const;
    if (Math.min(...size) <= 0.001) return;
    const middle = (range: Range) => (range[0] + range[1]) / 2;
    this.boxes.push({
      ...dress,
      lot: this.lot.id,
      at: this.from(flank, middle(x), middle(y), middle(out)),
      turn: tip ? flank.turn.clone().multiply(TIP.setFromAxisAngle(ACROSS, tip)) : flank.turn,
      size,
      seed: Math.floor(this.dice.next() * 900) + 1,
    });
  }

  block(volume: Volume, dress: Dress): void {
    const { u, o, y } = volume;
    this.box(this.flank(volume, 0), { x: [0, u[1] - u[0]], y, out: [o[0] - o[1], 0] }, dress);
  }

  beam(from: Vector3, to: Vector3, thick: readonly [number, number], dress: Dress): void {
    const along = to.clone().sub(from);
    const long = along.length();
    if (long < 0.01) return;
    along.divideScalar(long);
    const side =
      Math.abs(along.y) > 0.99 ? new Vector3(1, 0, 0) : UP.clone().cross(along).normalize();
    const up = along.clone().cross(side).negate();
    this.boxes.push({
      ...dress,
      lot: this.lot.id,
      at: from.clone().add(to).multiplyScalar(0.5),
      turn: new Quaternion().setFromRotationMatrix(
        new Matrix4().makeBasis(along, up, along.clone().cross(up)),
      ),
      size: [long, thick[0], thick[1]],
      seed: Math.floor(this.dice.next() * 900) + 1,
    });
  }

  prop(
    name: PropName,
    at: Vector3,
    options: { turn?: number; size?: number; tint?: number } = {},
  ): void {
    const { turn = 0, size = 1, tint = 0xffffff } = options;
    this.props.push({ name, lot: this.lot.id, at, turn: this.turned(turn), size, tint });
  }

  sign(flank: Flank, bulk: Bulk, art: Art, lit = 1.5, color = 0x8d8a80): void {
    this.box(flank, bulk, { look: "sign", color, art, lit });
  }

  chance(share: number): boolean {
    return this.dice.next() < share;
  }
}

export type { BoxLook, Prop };
