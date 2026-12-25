import { choice, fixed, flag, record, turn, u16, u8, union } from "#/wire/index.ts";
import type { Field, TypeOf } from "#/wire/index.ts";
import { ACTS, CALLS, HASHI, LADLE, PHASES, SPICES } from "./names.ts";
import type { Camp, Side } from "./names.ts";

const place = fixed(250);
const side = u8 as Field<Side>;
const camp = u8 as Field<Camp>;

export const DONE = ["raw", "warm", "prime", "over"] as const;
export type Done = (typeof DONE)[number];

export const CUE = union({
  act: record({
    ago: u8,
    by: u8,
    act: choice(ACTS),
    step: u8,
    prime: flag,
    x: place,
    z: place,
    face: turn,
  }),
  release: record({
    ago: u8,
    by: u8,
    act: choice(ACTS),
    step: u8,
    prime: flag,
    x: place,
    z: place,
    face: turn,
  }),
  hit: record({
    ago: u8,
    by: u16,
    to: u16,
    harm: u16,
    heavy: flag,
    x: place,
    z: place,
    face: turn,
  }),
  splash: record({ ago: u8, side, x: place, z: place, size: place }),
  pop: record({ ago: u8, to: u16, x: place, z: place, side: camp }),
  fall: record({
    ago: u8,
    to: u8,
    by: u8,
    aid: u8,
    price: u16,
    streak: u8,
    x: place,
    z: place,
  }),
  rise: record({ ago: u8, to: u8 }),
  done: record({ ago: u8, to: u8, done: choice(DONE) }),
  level: record({ ago: u8, to: u8, level: u8 }),
  spice: record({ ago: u8, to: u8, spice: choice(SPICES) }),
  heal: record({ ago: u8, to: u8, amount: u16 }),
  wave: record({ ago: u8, number: u8 }),
  break: record({ ago: u8, to: u8, by: u16 }),
  flip: record({ ago: u8, to: u8, side }),
  aku: record({ ago: u8, risen: flag, side, x: place, z: place }),
  ladle: record({ ago: u8, stage: choice(LADLE), side, x: place, z: place }),
  call: record({ ago: u8, by: u8, call: choice(CALLS), x: place, z: place }),
  hashi: record({ ago: u8, stage: choice(HASHI), prey: u16, x: place, z: place }),
  phase: record({ ago: u8, phase: choice(PHASES) }),
});
export type Cue = TypeOf<typeof CUE>;
