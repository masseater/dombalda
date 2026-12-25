import { choice, fixed, record, turn, u16, u8 } from "#/wire/index.ts";
import type { TypeOf } from "#/wire/index.ts";
import { CALLS } from "./names.ts";
import type { Slot } from "./names.ts";

export const KEY: Record<Slot, number> = { attack: 1, a: 2, b: 4, ult: 8, dive: 16 };

export const INTENT = record({
  seq: u16,
  moveX: fixed(1000),
  moveZ: fixed(1000),
  aim: turn,
  reach: fixed(250),
  keys: u8,
  pick: u8,
  call: choice(CALLS),
});
export type Intent = TypeOf<typeof INTENT>;

export function idle(seq = 0): Intent {
  return { seq, moveX: 0, moveZ: 0, aim: 0, reach: 0, keys: 0, pick: 0, call: "none" };
}
