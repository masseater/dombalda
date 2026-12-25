import type { LineId } from "#/studio/index.ts";
import type { Dish } from "./brew.ts";
import { cut } from "./parts.ts";

const call = (line: LineId, secs: number): Dish => ({
  layers: [cut(line, 0.08, secs, { over: 130, lift: [2700, 3.5], into: 0.006, out: 0.05 })],
  spoken: true,
});

export const CLERK: Record<string, Dish> = {
  welcome: call("sayWelcome", 1.4),
  fire: call("sayFire", 0.96),
  ripe: call("sayRipe", 0.82),
  ripeNow: call("sayRipeNow", 1.18),
  hashi: call("sayHashi", 1.18),
  marked: call("sayMarked", 1.5),
  scum: call("sayScum", 1.1),
  closing: call("sayClosing", 1.3),
  bill: call("sayBill", 1.5),
  thanks: call("sayThanks", 2.05),
  again: call("sayAgain", 1.85),
};
