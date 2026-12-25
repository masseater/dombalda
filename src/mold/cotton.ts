import { mix } from "#/math.ts";
import { diceOf } from "#/rules/index.ts";
import { joined, kneaded } from "./cast.ts";
import type { Cast } from "./cast.ts";
import { graded, plain } from "./coats.ts";
import { mottle } from "./grit.ts";
import { ball, tube } from "./shapes.ts";

export function cotton(radius: number, seed: number, low = 0xe9e0cf, high = 0xfffdf6): Cast {
  const lump = (x: number, y: number, z: number) =>
    (mottle(x * 1.7 + seed, y * 1.7, z * 1.7) - 0.5) * 0.66 +
    (mottle(x * 4.2, y * 4.2 + seed, z * 4.2) - 0.5) * 0.2;
  const tuft = kneaded(
    ball(1, (_, __, [x, y, z]) => graded(low, high, lump(x, y, z) * 1.5 + 0.7, 0), 18),
    ([x, y, z], [nx, ny, nz]) => {
      const off = lump(x, y, z);
      return [(x + nx * off) * radius, (y * 0.84 + ny * off) * radius, (z + nz * off) * radius];
    },
  );
  const dice = diceOf(seed + 5);
  const fuzz = Array.from({ length: 20 }, () => {
    const from = 3 * Math.floor(dice.next() * (tuft.points.length / 3));
    const [x, y, z] = [tuft.points[from]!, tuft.points[from + 1]!, tuft.points[from + 2]!];
    const [curl, far] = [dice.between(-1, 1), dice.between(1.02, 1.16)];
    return tube(
      (v) => {
        const r = mix(0.96, far, v);
        const sway = Math.sin(v * 3) * 0.34 * radius * curl;
        return [x * r + sway, y * r + 0.1 * radius * v * (1 - v), z * r - sway];
      },
      (v) => radius * (0.016 - v * 0.011),
      () => plain(high, 0),
      3,
      4,
    );
  });
  return joined([
    {
      ...tuft,
      normals: tuft.normals.map((each, at) => each * 0.45 + (tuft.points[at]! / radius) * 0.55),
    },
    ...fuzz,
  ]);
}
