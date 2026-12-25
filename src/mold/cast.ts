import { BufferAttribute, BufferGeometry } from "three/webgpu";
import type { Paint } from "#/gloss/index.ts";

export type Point = readonly [number, number, number];

export interface Coat {
  raw: Paint;
  done: Paint;
  shine: number;
}

export interface Cast {
  points: number[];
  normals: number[];
  raws: number[];
  dones: number[];
  shines: number[];
  faces: number[];
}

export interface Skin {
  across: number;
  along: number;
  loop?: boolean;
  shape(u: number, v: number): Point;
  coat(u: number, v: number, at: Point): Coat;
}

function minus(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a: Point, b: Point): Point {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function unit(a: Point): Point {
  const size = Math.hypot(...a);
  return size > 1e-9 ? [a[0] / size, a[1] / size, a[2] / size] : [0, 1, 0];
}

export function skin(spec: Skin): Cast {
  const cast: Cast = { points: [], normals: [], raws: [], dones: [], shines: [], faces: [] };
  const { across, along } = spec;
  const shape = (u: number, v: number) => spec.shape(u, v);
  const step = 1e-3;
  for (let j = 0; j <= along; j++)
    for (let i = 0; i <= across; i++) {
      const u = i / across;
      const v = j / along;
      const at = shape(u, v);
      const du = minus(
        shape(spec.loop ? u + step : Math.min(1, u + step), v),
        shape(spec.loop ? u - step : Math.max(0, u - step), v),
      );
      const dv = minus(shape(u, Math.min(1, v + step)), shape(u, Math.max(0, v - step)));
      let normal = cross(du, dv);
      if (Math.hypot(...normal) < 1e-9) {
        const inner = Math.min(0.98, Math.max(0.02, v));
        normal = cross(
          minus(shape(u + step, inner), shape(u - step, inner)),
          minus(shape(u, inner + step), shape(u, inner - step)),
        );
      }
      const coat = spec.coat(u, v, at);
      cast.points.push(...at);
      cast.normals.push(...unit(normal));
      cast.raws.push(...coat.raw);
      cast.dones.push(...coat.done);
      cast.shines.push(coat.shine);
      if (i === across || j === along) continue;
      const a = j * (across + 1) + i;
      const b = a + across + 1;
      cast.faces.push(a, a + 1, b, a + 1, b + 1, b);
    }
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

export function placed(cast: Cast, pose: Pose): Cast {
  const at = pose.at ?? [0, 0, 0];
  const turn = pose.turn ?? [0, 0, 0];
  const size =
    typeof pose.size === "number" ? [pose.size, pose.size, pose.size] : (pose.size ?? [1, 1, 1]);
  const points: number[] = [];
  const normals: number[] = [];
  for (let i = 0; i < cast.points.length; i += 3) {
    const moved = turned(
      [cast.points[i]! * size[0]!, cast.points[i + 1]! * size[1]!, cast.points[i + 2]! * size[2]!],
      turn,
    );
    points.push(moved[0] + at[0], moved[1] + at[1], moved[2] + at[2]);
    normals.push(
      ...turned(
        unit([
          cast.normals[i]! / size[0]!,
          cast.normals[i + 1]! / size[1]!,
          cast.normals[i + 2]! / size[2]!,
        ]),
        turn,
      ),
    );
  }
  return { ...cast, points, normals };
}

export function joined(casts: readonly Cast[]): Cast {
  const whole: Cast = { points: [], normals: [], raws: [], dones: [], shines: [], faces: [] };
  for (const cast of casts) {
    const from = whole.points.length / 3;
    for (const each of cast.points) whole.points.push(each);
    for (const each of cast.normals) whole.normals.push(each);
    for (const each of cast.raws) whole.raws.push(each);
    for (const each of cast.dones) whole.dones.push(each);
    for (const each of cast.shines) whole.shines.push(each);
    for (const each of cast.faces) whole.faces.push(each + from);
  }
  return whole;
}

export function geometryOf(cast: Cast): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(cast.points), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(cast.normals), 3));
  geometry.setAttribute("raw", new BufferAttribute(new Float32Array(cast.raws), 3));
  geometry.setAttribute("done", new BufferAttribute(new Float32Array(cast.dones), 3));
  geometry.setAttribute("shine", new BufferAttribute(new Float32Array(cast.shines), 1));
  geometry.setIndex(cast.faces);
  geometry.computeBoundingSphere();
  return geometry;
}
