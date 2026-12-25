import { TAU } from "#/math.ts";
import { joined, skin } from "./cast.ts";
import type { Cast, Coat, Point } from "./cast.ts";

export type CoatOf = (u: number, v: number, at: Point) => Coat;

export function ball(radius: number, coat: CoatOf, fine = 20): Cast {
  return skin({
    across: fine,
    along: Math.ceil(fine * 0.6),
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const b = (v - 0.5) * Math.PI;
      return [
        Math.cos(a) * Math.cos(b) * radius,
        Math.sin(b) * radius,
        Math.sin(a) * Math.cos(b) * radius,
      ];
    },
    coat,
  });
}

const FACES: readonly (readonly [Point, Point, Point])[] = [
  [
    [1, 0, 0],
    [0, 0, -1],
    [0, 1, 0],
  ],
  [
    [-1, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
  ],
  [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, -1],
  ],
  [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ],
  [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  [
    [0, 0, -1],
    [-1, 0, 0],
    [0, 1, 0],
  ],
];

export function block(
  half: Point,
  soft: number,
  coat: (at: Point, face: number) => Coat,
  fine = 12,
): Cast {
  const kept = (at: Point) =>
    at.map((each, axis) => {
      const inner = half[axis]! - soft;
      return Math.max(-inner, Math.min(inner, each));
    });
  const lean = (at: Point): Point => {
    const core = kept(at);
    const off = at.map((each, axis) => each - core[axis]!);
    const far = Math.hypot(...off) || 1;
    return [off[0]! / far, off[1]! / far, off[2]! / far];
  };
  const spread = (value: number) => {
    const s = value * 2 - 1;
    return Math.sign(s) * (1 - (1 - Math.abs(s)) ** 1.6);
  };
  const whole = joined(
    FACES.map(([out, right, up], face) =>
      skin({
        across: fine,
        along: fine,
        shape: (u, v) => {
          const [s, t] = [spread(u), spread(v)];
          const [x, y, z] = [0, 1, 2].map(
            (axis) => (out[axis]! + right[axis]! * s + up[axis]! * t) * half[axis]!,
          ) as [number, number, number];
          const core = kept([x, y, z]);
          const [nx, ny, nz] = lean([x, y, z]);
          return [core[0]! + nx * soft, core[1]! + ny * soft, core[2]! + nz * soft];
        },
        coat: (_, __, at) => coat(at, face),
      }),
    ),
  );
  whole.normals = Array.from({ length: whole.points.length / 3 }, (_, at) =>
    lean([whole.points[at * 3]!, whole.points[at * 3 + 1]!, whole.points[at * 3 + 2]!]),
  ).flat();
  return whole;
}

export function curve(list: readonly number[], v: number): number {
  const last = list.length - 1;
  const t = v * last;
  const at = Math.min(last - 1, Math.floor(t));
  const s = t - at;
  const a = list[Math.max(0, at - 1)]!;
  const b = list[at]!;
  const c = list[at + 1]!;
  const d = list[Math.min(last, at + 2)]!;
  return (
    0.5 *
    (2 * b +
      (c - a) * s +
      (2 * a - 5 * b + 4 * c - d) * s * s +
      (3 * b - a - 3 * c + d) * s * s * s)
  );
}

export function lathe(
  profile: readonly (readonly [number, number])[],
  coat: CoatOf,
  around = 28,
  fine = 3,
  swell: (angle: number, v: number) => number = () => 1,
): Cast {
  const rounds = profile.map(([r]) => r);
  const highs = profile.map(([, y]) => y);
  return skin({
    across: around,
    along: (profile.length - 1) * fine,
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const r = Math.max(0, curve(rounds, v)) * swell(a, v);
      return [Math.cos(a) * r, curve(highs, v), Math.sin(a) * r];
    },
    coat,
  });
}

interface Bone {
  at: Point;
  side: Point;
  up: Point;
}

function bones(path: (v: number) => Point, along: number): Bone[] {
  const list: Bone[] = [];
  for (let j = 0; j <= along; j++) {
    const at = path(j / along);
    const a = path(Math.max(0, j - 0.5) / along);
    const b = path(Math.min(along, j + 0.5) / along);
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
    const dir: Point = [(b[0] - a[0]) / long, (b[1] - a[1]) / long, (b[2] - a[2]) / long];
    const lean: Point = list.at(-1)?.side ?? (Math.abs(dir[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]);
    const along0 = lean[0] * dir[0] + lean[1] * dir[1] + lean[2] * dir[2];
    const flat = lean.map((each, axis) => each - dir[axis]! * along0);
    const size = Math.hypot(...flat) || 1;
    const side: Point = [flat[0]! / size, flat[1]! / size, flat[2]! / size];
    list.push({
      at,
      side,
      up: [
        dir[1] * side[2] - dir[2] * side[1],
        dir[2] * side[0] - dir[0] * side[2],
        dir[0] * side[1] - dir[1] * side[0],
      ],
    });
  }
  return list;
}

export function tube(
  path: (v: number) => Point,
  radius: (v: number, angle: number) => number,
  coat: CoatOf,
  around = 8,
  along = 14,
): Cast {
  const spine = bones(path, along);
  return skin({
    across: around,
    along,
    loop: true,
    shape: (u, v) => {
      const { at, side, up } = spine[Math.round(v * along)]!;
      const angle = u * TAU;
      const r = radius(v, angle);
      const c = Math.cos(angle) * r;
      const s = Math.sin(angle) * r;
      return [
        at[0] + side[0] * c + up[0] * s,
        at[1] + side[1] * c + up[1] * s,
        at[2] + side[2] * c + up[2] * s,
      ];
    },
    coat,
  });
}

export function spline(points: readonly Point[]): (v: number) => Point {
  const axes = [0, 1, 2].map((axis) => points.map((each) => each[axis]!));
  return (v) => [curve(axes[0]!, v), curve(axes[1]!, v), curve(axes[2]!, v)];
}

export function strand(
  points: readonly Point[],
  radius: (v: number, angle: number) => number,
  coat: CoatOf,
  around = 7,
  along = points.length * 4,
): Cast {
  return tube(spline(points), radius, coat, around, along);
}

export function sheet(
  thick: number,
  shape: (u: number, v: number) => Point,
  coat: CoatOf,
  across = 16,
  along = 16,
): Cast {
  const e = 0.01;
  const side = (way: 1 | -1) =>
    skin({
      across,
      along,
      shape: (u0, v) => {
        const u = way > 0 ? u0 : 1 - u0;
        const at = shape(u, v);
        const du = shape(Math.min(1, u + e), v).map((x, i) => x - shape(Math.max(0, u - e), v)[i]!);
        const dv = shape(u, Math.min(1, v + e)).map((x, i) => x - shape(u, Math.max(0, v - e))[i]!);
        const n = [
          du[1]! * dv[2]! - du[2]! * dv[1]!,
          du[2]! * dv[0]! - du[0]! * dv[2]!,
          du[0]! * dv[1]! - du[1]! * dv[0]!,
        ];
        const size = Math.hypot(...n) || 1;
        const rim = Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 9);
        const off = (way * thick * 0.5 * Math.sqrt(rim)) / size;
        return [at[0] + n[0]! * off, at[1] + n[1]! * off, at[2] + n[2]! * off];
      },
      coat: (u, v, at) => coat(way > 0 ? u : 1 - u, v, at),
    });
  return joined([side(1), side(-1)]);
}
