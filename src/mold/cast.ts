import { BufferAttribute, BufferGeometry } from "three/webgpu";
import { SHINIEST } from "#/gloss/index.ts";
import type { Paint } from "#/gloss/index.ts";
import { clamp } from "#/math.ts";

export type Point = readonly [number, number, number];

export interface Coat {
  raw: Paint;
  done: Paint;
  shine: number;
  dyed?: number;
  loose?: number;
  beat?: number;
}

export interface Cast {
  points: number[];
  normals: number[];
  raws: number[];
  dones: number[];
  looses: number[];
  faces: number[];
}

export interface Skin {
  across: number;
  along: number;
  loop?: boolean;
  shape(u: number, v: number): Point;
  coat(u: number, v: number, at: Point): Coat;
}

const TINY = 1e-9;

function blank(): Cast {
  return { points: [], normals: [], raws: [], dones: [], looses: [], faces: [] };
}

function pointOf(list: readonly number[], at: number): Point {
  return [list[at * 3]!, list[at * 3 + 1]!, list[at * 3 + 2]!];
}

function minus(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function plus(a: Point, b: Point): Point {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function cross(a: Point, b: Point): Point {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function unit(a: Point): Point {
  const size = Math.hypot(...a);
  return size > TINY ? [a[0] / size, a[1] / size, a[2] / size] : [0, 1, 0];
}

function brush(cast: Cast, coat: Coat): void {
  cast.raws.push(...coat.raw, coat.shine);
  cast.dones.push(...coat.done, coat.dyed ?? 0);
  cast.looses.push(coat.loose ?? 0, coat.beat ?? 0);
}

function gridNormals(points: readonly number[], spec: Skin): number[] {
  const { across, along, loop = false } = spec;
  const at = (i: number, j: number) => pointOf(points, j * (across + 1) + i);
  const left = (i: number) => (loop && i === 0 ? across - 1 : Math.max(0, i - 1));
  const right = (i: number) => (loop && i === across ? 1 : Math.min(across, i + 1));
  const rows = Array.from({ length: along + 1 }, (_, j) =>
    Array.from({ length: across + 1 }, (__, i) =>
      cross(
        minus(at(right(i), j), at(left(i), j)),
        minus(at(i, Math.min(along, j + 1)), at(i, Math.max(0, j - 1))),
      ),
    ),
  );
  const pinched = rows.map((row) => row.every((each) => Math.hypot(...each) < TINY));
  return rows.flatMap((row, j) => {
    if (!pinched[j]) return row.flatMap((each) => [...unit(each)]);
    const near = rows[j === 0 ? 1 : j - 1]!;
    const pole = unit(near.map(unit).reduce(plus));
    return row.flatMap(() => [...pole]);
  });
}

export function skin(spec: Skin): Cast {
  const cast = blank();
  const { across, along } = spec;
  for (let j = 0; j <= along; j++)
    for (let i = 0; i <= across; i++) {
      const u = i / across;
      const v = j / along;
      const at = spec.shape(u, v);
      cast.points.push(...at);
      brush(cast, spec.coat(u, v, at));
      if (i === across || j === along) continue;
      const a = j * (across + 1) + i;
      const b = a + across + 1;
      cast.faces.push(a, a + 1, b, a + 1, b + 1, b);
    }
  cast.normals = gridNormals(cast.points, spec);
  return cast;
}

export interface Pose {
  at?: Point;
  turn?: Point;
  size?: number | Point;
}

function turned(point: Point, turn: Point): Point {
  let [x, y, z] = point;
  const [ax, ay, az] = turn;
  [y, z] = [y * Math.cos(ax) - z * Math.sin(ax), y * Math.sin(ax) + z * Math.cos(ax)];
  [x, z] = [x * Math.cos(ay) + z * Math.sin(ay), -x * Math.sin(ay) + z * Math.cos(ay)];
  [x, y] = [x * Math.cos(az) - y * Math.sin(az), x * Math.sin(az) + y * Math.cos(az)];
  return [x, y, z];
}

function flipped(faces: readonly number[]): number[] {
  return faces.map((_, at) => faces[at % 3 === 1 ? at + 1 : at % 3 === 2 ? at - 1 : at]!);
}

export function placed(cast: Cast, pose: Pose): Cast {
  const at = pose.at ?? [0, 0, 0];
  const turn = pose.turn ?? [0, 0, 0];
  const [sx, sy, sz] =
    typeof pose.size === "number" ? [pose.size, pose.size, pose.size] : (pose.size ?? [1, 1, 1]);
  const points: number[] = [];
  const normals: number[] = [];
  for (let each = 0; each < cast.points.length / 3; each++) {
    const [x, y, z] = pointOf(cast.points, each);
    points.push(...plus(turned([x * sx, y * sy, z * sz], turn), at));
    const [nx, ny, nz] = pointOf(cast.normals, each);
    normals.push(...turned(unit([nx / sx, ny / sy, nz / sz]), turn));
  }
  return { ...cast, points, normals, faces: sx * sy * sz < 0 ? flipped(cast.faces) : cast.faces };
}

export function mirrored(cast: Cast): Cast {
  return placed(cast, { size: [1, 1, -1] });
}

export function paired(cast: Cast): Cast {
  return joined([cast, mirrored(cast)]);
}

export function joined(casts: readonly Cast[]): Cast {
  const whole = blank();
  for (const cast of casts) {
    const from = whole.points.length / 3;
    for (const each of cast.points) whole.points.push(each);
    for (const each of cast.normals) whole.normals.push(each);
    for (const each of cast.raws) whole.raws.push(each);
    for (const each of cast.dones) whole.dones.push(each);
    for (const each of cast.looses) whole.looses.push(each);
    for (const each of cast.faces) whole.faces.push(each + from);
  }
  return whole;
}

export function kneaded(cast: Cast, push: (at: Point, normal: Point) => Point): Cast {
  const points: number[] = [];
  const sums = new Map<string, Point>();
  const keys: string[] = [];
  for (let each = 0; each < cast.points.length / 3; each++) {
    const at = pointOf(cast.points, each);
    points.push(...push(at, pointOf(cast.normals, each)));
    keys.push(at.map((value) => Math.round(value * 1e4)).join());
  }
  for (let face = 0; face < cast.faces.length; face += 3) {
    const [a, b, c] = [cast.faces[face]!, cast.faces[face + 1]!, cast.faces[face + 2]!];
    const from = pointOf(points, a);
    const lean = cross(minus(pointOf(points, b), from), minus(pointOf(points, c), from));
    for (const each of [a, b, c])
      sums.set(keys[each]!, plus(sums.get(keys[each]!) ?? [0, 0, 0], lean));
  }
  return { ...cast, points, normals: keys.flatMap((key) => [...unit(sums.get(key) ?? [0, 1, 0])]) };
}

function packed(
  values: readonly number[],
  size: number,
  code: (value: number, at: number) => number,
) {
  const bytes = new Uint8Array((values.length / size) * 4);
  values.forEach((value, at) => {
    bytes[Math.floor(at / size) * 4 + (at % size)] = Math.round(
      clamp(code(value, at % size), 0, 1) * 255,
    );
  });
  return new BufferAttribute(bytes, 4, true);
}

export function geometryOf(cast: Cast): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(cast.points), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(cast.normals), 3));
  geometry.setAttribute(
    "raw",
    packed(cast.raws, 4, (value, at) =>
      at === 3 ? value / SHINIEST : Math.sqrt(Math.max(0, value)),
    ),
  );
  geometry.setAttribute(
    "done",
    packed(cast.dones, 4, (value, at) => (at === 3 ? value : Math.sqrt(Math.max(0, value)))),
  );
  geometry.setAttribute(
    "loose",
    packed(cast.looses, 2, (value) => value),
  );
  geometry.setIndex(cast.faces);
  geometry.computeBoundingSphere();
  return geometry;
}
