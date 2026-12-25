import { clamp, mix } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import type { Coat, Point } from "./cast.ts";
import { mottle, vein } from "./grit.ts";

const RED = paintOf(0xb3252a);
const DEEP = paintOf(0x86141d);
const FAT = paintOf(0xfbeadb);
const BROWN = paintOf(0x9a6b4c);
const DARK = paintOf(0x6b4430);
const TALLOW = paintOf(0xe2cba6);

export function marbled(u: number, v: number): Coat {
  const warp = mottle(u * 3, v * 5, 7) * 1.6;
  const streak = vein(u * 6 + warp, v * 9 - warp * 1.4, 3);
  const fine = vein(u * 13 - warp, v * 17 + warp, 11);
  const rim = clamp((0.13 + mottle(v * 7, 2) * 0.05 - u) * 26, 0, 1);
  const fat = Math.max(rim, clamp((streak - 0.8) * 7, 0, 1), clamp((fine - 0.88) * 7, 0, 1) * 0.8);
  const tone = mottle(u * 4, v * 6, 21);
  return {
    raw: mixPaint(mixPaint(RED, DEEP, tone), FAT, fat),
    done: mixPaint(mixPaint(BROWN, DARK, tone), TALLOW, fat),
    shine: mix(1.15, 1.5, fat),
  };
}

const WHITE = paintOf(0xfdf9ee);
const CREAM = paintOf(0xfbeed2);
const TOAST = paintOf(0xc27a2c);
export const SCORCH = paintOf(0x5e2c10);

export function toasted(at: Point, amount: number): Coat {
  const cloud = mottle(at[0] * 1.6 + 3, at[1] * 1.6, at[2] * 1.6);
  const brown = clamp((amount + cloud - 0.72) * 2.4, 0, 1);
  return {
    raw: mixPaint(WHITE, paintOf(0xefe4cb), clamp(cloud * 0.7 - 0.2, 0, 1)),
    done: mixPaint(mixPaint(CREAM, TOAST, brown), SCORCH, clamp((brown - 0.72) * 2.6, 0, 1)),
    shine: mix(1.05, 0.7, brown),
  };
}
