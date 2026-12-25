import { TAU } from "#/math.ts";
import { skin } from "./cast.ts";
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

export function block(
  half: Point,
  coat: CoatOf,
  soft = 0.16,
  dent: (x: number, y: number, z: number) => number = () => 1,
): Cast {
  const power = (value: number) => Math.sign(value) * Math.abs(value) ** soft;
  return skin({
    across: 72,
    along: 44,
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const b = (v - 0.5) * Math.PI;
      const x = power(Math.cos(a)) * Math.abs(Math.cos(b)) ** soft;
      const y = power(Math.sin(b));
      const z = power(Math.sin(a)) * Math.abs(Math.cos(b)) ** soft;
      const share = dent(x, y, z);
      return [x * half[0] * share, y * half[1] * share, z * half[2] * share];
    },
    coat,
  });
}

export function lathe(
  profile: readonly (readonly [number, number])[],
  coat: CoatOf,
  around = 28,
  fine = 3,
): Cast {
  const last = profile.length - 1;
  return skin({
    across: around,
    along: last * fine,
    loop: true,
    shape: (u, v) => {
      const t = v * last;
      const at = Math.min(last - 1, Math.floor(t));
      const s = t - at;
      const p0 = profile[Math.max(0, at - 1)]!;
      const p1 = profile[at]!;
      const p2 = profile[at + 1]!;
      const p3 = profile[Math.min(last, at + 2)]!;
      const spline = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b +
          (c - a) * s +
          (2 * a - 5 * b + 4 * c - d) * s * s +
          (3 * b - a - 3 * c + d) * s * s * s);
      const r = Math.max(0, spline(p0[0], p1[0], p2[0], p3[0]));
      const y = spline(p0[1], p1[1], p2[1], p3[1]);
      const a = -u * TAU;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    },
    coat,
  });
}

export function tube(
  path: (v: number) => Point,
  radius: (v: number) => number,
  coat: CoatOf,
  around = 8,
  along = 14,
): Cast {
  return skin({
    across: around,
    along,
    loop: true,
    shape: (u, v) => {
      const at = path(v);
      const a = path(Math.max(0, v - 0.01));
      const b = path(Math.min(1, v + 0.01));
      const dir = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const size = Math.hypot(dir[0]!, dir[1]!, dir[2]!) || 1;
      const [tx, ty, tz] = [dir[0]! / size, dir[1]! / size, dir[2]! / size];
      const flat = Math.abs(ty) > 0.95;
      let nx = flat ? 0 : -tz;
      const ny = 0;
      let nz = flat ? 1 : tx;
      const ns = Math.hypot(nx, nz) || 1;
      nx /= ns;
      nz /= ns;
      const bx = ty * nz - tz * ny;
      const by = tz * nx - tx * nz;
      const bz = tx * ny - ty * nx;
      const angle = u * TAU;
      const r = radius(v);
      const c = Math.cos(angle) * r;
      const s = Math.sin(angle) * r;
      return [at[0] + nx * c + bx * s, at[1] + ny * c + by * s, at[2] + nz * c + bz * s];
    },
    coat,
  });
}
