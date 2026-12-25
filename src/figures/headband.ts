import { TAU } from "#/math.ts";
import { joined, skin, tube } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";

const CLOTH: Coat = { raw: [1, 1, 1], done: [1, 1, 1], shine: 0.12, dyed: true };

export function headband(
  at: number,
  radius: (angle: number) => number,
  back: number,
  flow: { out: number; fall: number },
): Cast {
  const coat = () => CLOTH;
  const ring = skin({
    across: 28,
    along: 6,
    loop: true,
    shape: (u, v) => {
      const angle = -u * TAU;
      const bulge = Math.sin(v * Math.PI) * 0.1 + 0.03;
      const r = radius(angle) + bulge;
      return [Math.cos(angle) * r, at + (v - 0.5) * 0.5, Math.sin(angle) * r];
    },
    coat,
  });
  const knotX = Math.cos(back) * (radius(back) + 0.12);
  const knotZ = Math.sin(back) * (radius(back) + 0.12);
  const tail = (lean: number, long: number) =>
    skin({
      across: 6,
      along: 10,
      shape: (u, v) => {
        const out = Math.sin(v * 1.5) * long * flow.out;
        const side = (u - 0.5) * 0.3 * (1 + v * 0.35);
        const wave = Math.sin(v * 5 + lean * 3) * 0.09;
        const face = back + lean * 0.42;
        return [
          knotX + Math.cos(face) * out - Math.sin(face) * wave,
          at + side + 0.1 - v ** 1.5 * long * flow.fall,
          knotZ + Math.sin(face) * out + Math.cos(face) * wave,
        ];
      },
      coat,
    });
  const knot = tube(
    (v) => [knotX + Math.cos(back) * (v - 0.5) * 0.12, at + (v - 0.5) * 0.32, knotZ],
    (v) => 0.1 + Math.sin(v * Math.PI) * 0.09,
    coat,
    8,
    6,
  );
  return joined([ring, knot, tail(1, 1.25), tail(-1, 1)]);
}
