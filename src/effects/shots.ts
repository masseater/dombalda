import { ball, graded, joined, placed, RESIN } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import type { Repertoire, Workshop } from "./repertoire.ts";

function blob(size: number, coat = () => RESIN): Cast {
  return joined(
    [
      [0, 1],
      [-1.15, 0.64],
      [-2, 0.38],
      [-2.6, 0.2],
    ].map(([back, share]) =>
      placed(ball(size * share!, coat, Math.round(8 + share! * 12)), {
        at: [back! * size, (1 - share!) * 0.2, 0],
        size: [1.25, 1, 1],
      }),
    ),
  );
}

export function common({ prop }: Workshop): Repertoire {
  const boil = prop(24, 1, [() => blob(0.52)]);
  const yolk = prop(40, 1, [() => blob(0.36, () => graded(0xf09018, 0xf5a82a, 0.5, 1.8))]);
  return {
    shots: {
      boil: (play) => {
        boil.put(play, { age: 0, size: 1, y: 1.9 });
      },
      yolk: (play) => {
        yolk.put(play, { age: 0, size: 1, y: 1.15 });
      },
    },
  };
}
