import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from "three/webgpu";
import { SHINIEST } from "#/gloss/index.ts";
import type { Paint } from "#/gloss/index.ts";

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
  points: Float32Array;
  normals: Float32Array;
  raws: Float32Array;
  dones: Float32Array;
  looses: Float32Array;
  faces: Uint32Array;
}

export interface Skin {
  across: number;
  along: number;
  loop?: boolean;
  shape(u: number, v: number): Point;
  coat(u: number, v: number, at: Point): Coat;
}

const TINY = 1e-9;
const FINEST = 1e4;

function blank(spots: number, corners: number): Cast {
  return {
    points: new Float32Array(spots * 3),
    normals: new Float32Array(spots * 3),
    raws: new Float32Array(spots * 4),
    dones: new Float32Array(spots * 4),
    looses: new Float32Array(spots * 2),
    faces: new Uint32Array(corners),
  };
}

function brush(cast: Cast, spot: number, coat: Coat): void {
  const { raw, done, shine, dyed = 0, loose = 0, beat = 0 } = coat;
  const at = spot * 4;
  cast.raws[at] = raw[0];
  cast.raws[at + 1] = raw[1];
  cast.raws[at + 2] = raw[2];
  cast.raws[at + 3] = shine;
  cast.dones[at] = done[0];
  cast.dones[at + 1] = done[1];
  cast.dones[at + 2] = done[2];
  cast.dones[at + 3] = dyed;
  cast.looses[spot * 2] = loose;
  cast.looses[spot * 2 + 1] = beat;
}

function face(normals: Float32Array, at: number, x: number, y: number, z: number): void {
  const size = Math.sqrt(x * x + y * y + z * z);
  const flat = size > TINY;
  normals[at] = flat ? x / size : 0;
  normals[at + 1] = flat ? y / size : 1;
  normals[at + 2] = flat ? z / size : 0;
}

function gridNormals(points: Float64Array, normals: Float32Array, spec: Skin): void {
  const { across, along, loop = false } = spec;
  const row = (across + 1) * 3;
  const pinched: number[] = [];
  for (let j = 0; j <= along; j++) {
    const up = (j === 0 ? 0 : j - 1) * row;
    const down = (j === along ? along : j + 1) * row;
    let flat = true;
    for (let i = 0; i <= across; i++) {
      const left = j * row + (i > 0 ? i - 1 : loop ? across - 1 : 0) * 3;
      const right = j * row + (i < across ? i + 1 : loop ? 1 : across) * 3;
      const ax = points[right]! - points[left]!;
      const ay = points[right + 1]! - points[left + 1]!;
      const az = points[right + 2]! - points[left + 2]!;
      const bx = points[down + i * 3]! - points[up + i * 3]!;
      const by = points[down + i * 3 + 1]! - points[up + i * 3 + 1]!;
      const bz = points[down + i * 3 + 2]! - points[up + i * 3 + 2]!;
      const x = ay * bz - az * by;
      const y = az * bx - ax * bz;
      const z = ax * by - ay * bx;
      if (x * x + y * y + z * z >= TINY * TINY) flat = false;
      face(normals, j * row + i * 3, x, y, z);
    }
    if (flat) pinched.push(j);
  }
  for (const j of pinched) {
    const near = (j === 0 ? 1 : j - 1) * row;
    const sum: [number, number, number] = [0, 0, 0];
    for (let at = 0; at < row; at++) sum[at % 3]! += normals[near + at]!;
    for (let at = j * row; at < (j + 1) * row; at += 3) face(normals, at, ...sum);
  }
}

export function woven(spec: Skin): { cast: Cast; spots: Float64Array } {
  const { across, along } = spec;
  const wide = across + 1;
  const cast = blank(wide * (along + 1), across * along * 6);
  const spots = new Float64Array(cast.points.length);
  const { faces } = cast;
  let corner = 0;
  for (let j = 0; j <= along; j++)
    for (let i = 0; i <= across; i++) {
      const u = i / across;
      const v = j / along;
      const a = j * wide + i;
      const at = spec.shape(u, v);
      spots[a * 3] = at[0];
      spots[a * 3 + 1] = at[1];
      spots[a * 3 + 2] = at[2];
      brush(cast, a, spec.coat(u, v, at));
      if (i === across || j === along) continue;
      const b = a + wide;
      faces[corner++] = a;
      faces[corner++] = a + 1;
      faces[corner++] = b;
      faces[corner++] = a + 1;
      faces[corner++] = b + 1;
      faces[corner++] = b;
    }
  cast.points.set(spots);
  return { cast, spots };
}

export function skin(spec: Skin): Cast {
  const { cast, spots } = woven(spec);
  gridNormals(spots, cast.normals, spec);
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

function flipped(faces: Uint32Array): Uint32Array {
  const back = faces.slice();
  for (let at = 0; at < back.length; at += 3) {
    back[at + 1] = faces[at + 2]!;
    back[at + 2] = faces[at + 1]!;
  }
  return back;
}

export function placed(cast: Cast, pose: Pose): Cast {
  const [dx, dy, dz] = pose.at ?? [0, 0, 0];
  const turn = pose.turn ?? [0, 0, 0];
  const [sx, sy, sz] =
    typeof pose.size === "number" ? [pose.size, pose.size, pose.size] : (pose.size ?? [1, 1, 1]);
  const [ax, ay, az] = turned([1, 0, 0], turn);
  const [bx, by, bz] = turned([0, 1, 0], turn);
  const [cx, cy, cz] = turned([0, 0, 1], turn);
  const points = new Float32Array(cast.points.length);
  const normals = new Float32Array(cast.normals.length);
  for (let at = 0; at < points.length; at += 3) {
    const x = cast.points[at]! * sx;
    const y = cast.points[at + 1]! * sy;
    const z = cast.points[at + 2]! * sz;
    points[at] = ax * x + bx * y + cx * z + dx;
    points[at + 1] = ay * x + by * y + cy * z + dy;
    points[at + 2] = az * x + bz * y + cz * z + dz;
    const nx = cast.normals[at]! / sx;
    const ny = cast.normals[at + 1]! / sy;
    const nz = cast.normals[at + 2]! / sz;
    face(
      normals,
      at,
      ax * nx + bx * ny + cx * nz,
      ay * nx + by * ny + cy * nz,
      az * nx + bz * ny + cz * nz,
    );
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
  const total = (pick: (cast: Cast) => { length: number }) =>
    casts.reduce((sum, cast) => sum + pick(cast).length, 0);
  const whole = blank(
    total((cast) => cast.points) / 3,
    total((cast) => cast.faces),
  );
  let spot = 0;
  let corner = 0;
  for (const cast of casts) {
    whole.points.set(cast.points, spot * 3);
    whole.normals.set(cast.normals, spot * 3);
    whole.raws.set(cast.raws, spot * 4);
    whole.dones.set(cast.dones, spot * 4);
    whole.looses.set(cast.looses, spot * 2);
    for (let at = 0; at < cast.faces.length; at++)
      whole.faces[corner + at] = cast.faces[at]! + spot;
    spot += cast.points.length / 3;
    corner += cast.faces.length;
  }
  return whole;
}

function welded(points: Float32Array): Uint32Array {
  const cells = Int32Array.from(points, (value) => Math.round(value * FINEST));
  const firsts = new Uint32Array(points.length / 3);
  const mask = 2 ** Math.ceil(Math.log2(firsts.length * 2 + 1)) - 1;
  const table = new Int32Array(mask + 1).fill(-1);
  for (let spot = 0; spot < firsts.length; spot++) {
    const at = spot * 3;
    const code =
      Math.imul(cells[at]!, 73856093) ^
      Math.imul(cells[at + 1]!, 19349663) ^
      Math.imul(cells[at + 2]!, 83492791);
    let slot = (code ^ (code >>> 15)) & mask;
    for (;;) {
      const kept = table[slot]!;
      if (kept < 0) table[slot] = spot;
      const first = kept < 0 ? spot : kept;
      if (
        cells[first * 3] === cells[at] &&
        cells[first * 3 + 1] === cells[at + 1] &&
        cells[first * 3 + 2] === cells[at + 2]
      ) {
        firsts[spot] = first;
        break;
      }
      slot = (slot + 1) & mask;
    }
  }
  return firsts;
}

export function kneaded(cast: Cast, push: (at: Point, normal: Point) => Point): Cast {
  const { points: from, normals: lean, faces } = cast;
  const points = new Float32Array(from.length);
  for (let at = 0; at < from.length; at += 3) {
    const spot = push(
      [from[at]!, from[at + 1]!, from[at + 2]!],
      [lean[at]!, lean[at + 1]!, lean[at + 2]!],
    );
    points[at] = spot[0];
    points[at + 1] = spot[1];
    points[at + 2] = spot[2];
  }
  const firsts = welded(from);
  const sums = new Float64Array(from.length);
  for (let corner = 0; corner < faces.length; corner += 3) {
    const a = faces[corner]! * 3;
    const b = faces[corner + 1]! * 3;
    const c = faces[corner + 2]! * 3;
    const ux = points[b]! - points[a]!;
    const uy = points[b + 1]! - points[a + 1]!;
    const uz = points[b + 2]! - points[a + 2]!;
    const vx = points[c]! - points[a]!;
    const vy = points[c + 1]! - points[a + 1]!;
    const vz = points[c + 2]! - points[a + 2]!;
    for (let each = 0; each < 3; each++) {
      const to = firsts[faces[corner + each]!]! * 3;
      sums[to]! += uy * vz - uz * vy;
      sums[to + 1]! += uz * vx - ux * vz;
      sums[to + 2]! += ux * vy - uy * vx;
    }
  }
  const normals = new Float32Array(from.length);
  firsts.forEach((first, spot) => {
    face(normals, spot * 3, sums[first * 3]!, sums[first * 3 + 1]!, sums[first * 3 + 2]!);
  });
  return { ...cast, points, normals };
}

const byte = (value: number) => (value <= 0 ? 0 : value >= 1 ? 255 : Math.round(value * 255));

function tinted(paints: Float32Array, most: number): BufferAttribute {
  const bytes = new Uint8Array(paints.length);
  for (let at = 0; at < bytes.length; at += 4) {
    bytes[at] = byte(Math.sqrt(paints[at]!));
    bytes[at + 1] = byte(Math.sqrt(paints[at + 1]!));
    bytes[at + 2] = byte(Math.sqrt(paints[at + 2]!));
    bytes[at + 3] = byte(paints[at + 3]! / most);
  }
  return new BufferAttribute(bytes, 4, true);
}

function slackened(looses: Float32Array): BufferAttribute {
  const bytes = new Uint8Array(looses.length * 2);
  for (let spot = 0; spot < looses.length / 2; spot++) {
    bytes[spot * 4] = byte(looses[spot * 2]!);
    bytes[spot * 4 + 1] = byte(looses[spot * 2 + 1]!);
  }
  return new BufferAttribute(bytes, 4, true);
}

function sphereOf(points: Float32Array): Sphere {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let at = 0; at < points.length; at++) {
    const value = points[at]!;
    if (value < low[at % 3]!) low[at % 3] = value;
    if (value > high[at % 3]!) high[at % 3] = value;
  }
  const [x = 0, y = 0, z = 0] = low.map((each, axis) => (each + high[axis]!) / 2);
  let most = 0;
  for (let at = 0; at < points.length; at += 3)
    most = Math.max(
      most,
      (points[at]! - x) ** 2 + (points[at + 1]! - y) ** 2 + (points[at + 2]! - z) ** 2,
    );
  return new Sphere(new Vector3(x, y, z), Math.sqrt(most));
}

export function geometryOf(cast: Cast): BufferGeometry {
  const geometry = new BufferGeometry();
  const { points, normals, raws, dones, looses, faces } = cast;
  geometry.setAttribute("position", new BufferAttribute(points, 3));
  geometry.setAttribute("normal", new BufferAttribute(normals, 3));
  geometry.setAttribute("raw", tinted(raws, SHINIEST));
  geometry.setAttribute("done", tinted(dones, 1));
  geometry.setAttribute("loose", slackened(looses));
  const small = points.length / 3 < 65536;
  geometry.setIndex(new BufferAttribute(small ? new Uint16Array(faces) : faces, 1));
  geometry.boundingSphere = sphereOf(points);
  return geometry;
}

const shapes = new Map<string, BufferGeometry>();

export function shapeOf(name: string, cast: () => Cast): BufferGeometry {
  const shape = shapes.get(name) ?? geometryOf(cast());
  shapes.set(name, shape);
  return shape;
}
