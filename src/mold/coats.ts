import { mixPaint, paintOf } from "#/gloss/index.ts";
import type { Paint } from "#/gloss/index.ts";
import type { Coat } from "./cast.ts";

export function painted(paint: Paint, shine = 1): Coat {
  return { raw: paint, done: paint, shine };
}

export function plain(hex: number, shine = 1): Coat {
  return painted(paintOf(hex), shine);
}

export function graded(from: number, to: number, share: number, shine = 1): Coat {
  return painted(mixPaint(paintOf(from), paintOf(to), share), shine);
}

export const RESIN: Coat = { raw: [1, 1, 1], done: [1, 1, 1], shine: 1.5, dyed: 1 };
export const CLOTH: Coat = { raw: [1, 1, 1], done: [1, 1, 1], shine: 0.12, dyed: 1 };
