import { floor, mix, step, vec3 } from "three/tsl";
import { either3, f1, f2, f3 } from "#/render/index.ts";
import type { F1, F2, F3, F4 } from "#/render/index.ts";
import { cover, dice1 } from "./tsl.ts";

const ROOM = 8;
const [DOOR, SHELF, BOARD] = [0.74, 0.42, 0.2];

export interface Partition {
  p: F2;
  size: F4;
  seed: F1;
  base: F3;
  wide: F2;
}

export function furnished({ p, size, seed, base, wide }: Partition): { color: F3; lit: F1 } {
  const cell = f2(size.xy.div(size.zw).toVar());
  const spot = f2(floor(p.div(cell)).toVar());
  const q = f2(p.sub(spot.mul(cell)).toVar());
  const room = f1(floor(p.x.div(ROOM)).add(seed).toVar());
  const [hue, shade, lamp] = [1, 2, 3].map((n) => dice1(room, spot.y, n)) as [F1, F1, F1];
  const thing = f1(dice1(spot.x.add(seed), spot.y, 5).toVar());
  const other = f1(dice1(spot.x.add(seed), spot.y, 6).toVar());
  const boxed = (x0: number, x1: number, y0: number, y1: number): F1 =>
    f1(cover(q.x, x0, x1, wide.x).mul(cover(q.y, y0, y1, wide.y)));

  const paper = mix(
    vec3(1),
    mix(vec3(0.74, 0.84, 0.78), vec3(0.92, 0.77, 0.61), step(0.5, shade)),
    step(0.52, hue),
  );
  let color = f3(base.mul(paper));
  const [col, row] = [floor(q.x.div(0.11)), floor(q.y.div(0.37))];
  const book = dice1(col.add(spot.x.mul(31)), row.add(spot.y.mul(13)), 7);
  const cloth = f3(
    mix(
      mix(vec3(0.42, 0.12, 0.09), vec3(0.1, 0.2, 0.26), step(0.35, book)),
      mix(vec3(0.6, 0.55, 0.42), vec3(0.08, 0.075, 0.07), step(0.86, book)),
      step(0.6, book),
    ),
  );
  const shelved = step(SHELF, thing).mul(step(thing, DOOR));
  const plank = cover(f1(q.y.div(0.37).fract()), 0, 0.12, f1(wide.y.div(0.37)));
  const shelf = f3(mix(cloth, vec3(0.3, 0.22, 0.15), plank));
  color = f3(mix(color, shelf, boxed(0.25, 2.45, 0, 1.87).mul(shelved)));
  const board = step(BOARD, thing).mul(step(thing, SHELF));
  const print = mix(vec3(0.85, 0.86, 0.84), vec3(0.62, 0.3, 0.16), step(0.6, other));
  color = f3(mix(color, print, boxed(0.55, 2.2, 0.95, 1.95).mul(board)));
  const leaf = either3(other.greaterThan(0.5), vec3(0.33, 0.2, 0.11), vec3(0.42, 0.45, 0.44));
  const hung = step(DOOR, thing);
  color = f3(mix(color, vec3(0.7, 0.68, 0.62), boxed(0.78, 1.86, 0, 2.14).mul(hung)));
  color = f3(mix(color, leaf, boxed(0.87, 1.77, 0, 2.05).mul(hung)));
  color = f3(mix(color, vec3(0.12, 0.1, 0.085), cover(q.y, 0, 0.11, wide.y)));
  return { color, lit: f1(step(0.55, lamp)) };
}
