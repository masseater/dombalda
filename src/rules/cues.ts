import { choice, fixed, flag, struct, turn, u16, u8, union } from "#/wire/index.ts";
import type { TypeOf } from "#/wire/index.ts";
import { ACTS, CALLS, HASHI, LADLE, PHASES, SIDES, SPICES, WILD } from "./names.ts";

const place = fixed(250);
const side = choice(SIDES);
const camp = choice([...SIDES, WILD]);

export const DONE = ["raw", "warm", "prime", "over"] as const;
export type Done = (typeof DONE)[number];

export const CUE = union({
  act: struct({
    ago: u8,
    by: u8,
    act: choice(ACTS),
    step: u8,
    prime: flag,
    x: place,
    z: place,
    face: turn,
  }),
  release: struct({
    ago: u8,
    by: u8,
    act: choice(ACTS),
    step: u8,
    prime: flag,
    x: place,
    z: place,
    face: turn,
  }),
  hit: struct({
    ago: u8,
    by: u16,
    to: u16,
    act: choice(ACTS),
    harm: u16,
    heavy: flag,
    x: place,
    z: place,
    face: turn,
  }),
  splash: struct({ ago: u8, side, x: place, z: place, size: place }),
  pop: struct({ ago: u8, to: u16, x: place, z: place, side: camp }),
  fall: struct({
    ago: u8,
    to: u8,
    by: u8,
    act: choice(ACTS),
    aid: u8,
    price: u16,
    streak: u8,
    x: place,
    z: place,
  }),
  rise: struct({ ago: u8, to: u8 }),
  done: struct({ ago: u8, to: u8, done: choice(DONE) }),
  level: struct({ ago: u8, to: u8, level: u8 }),
  spice: struct({ ago: u8, to: u8, spice: choice(SPICES) }),
  heal: struct({ ago: u8, to: u8, amount: u16 }),
  wave: struct({ ago: u8, number: u8 }),
  break: struct({ ago: u8, to: u8, by: u16 }),
  flip: struct({ ago: u8, to: u8, side }),
  aku: struct({ ago: u8, risen: flag, side, x: place, z: place }),
  ladle: struct({ ago: u8, stage: choice(LADLE), side, x: place, z: place }),
  call: struct({ ago: u8, by: u8, call: choice(CALLS), x: place, z: place }),
  hashi: struct({ ago: u8, stage: choice(HASHI), prey: u16, x: place, z: place }),
  phase: struct({ ago: u8, phase: choice(PHASES) }),
});
export type Cue = TypeOf<typeof CUE>;
