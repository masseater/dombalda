import { lin } from "#/render/index.ts";
import type { V } from "#/render/index.ts";
import type { Signal } from "./layout.ts";

export type Lens = "go" | "slow" | "halt";

const ROUND = 32;
const SIDES = { avenue: { from: 0, go: 14, slow: 17 }, street: { from: 18, go: 9, slow: 12 } };

export const GLOWS: Record<Lens, V> = {
  go: lin(0x24f0b4),
  slow: lin(0xffb81c),
  halt: lin(0xff2a18),
};

export function lensAt(clock: number, { crossing, across }: Signal): Lens {
  const { from, go, slow } = across ? SIDES.avenue : SIDES.street;
  const at = (clock + crossing * 7.3 + ROUND - from) % ROUND;
  if (at < go) return "go";
  return at < slow ? "slow" : "halt";
}
