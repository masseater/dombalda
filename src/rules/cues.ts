import { choice, flag, struct, turn, u16, u8, union } from "#/wire/index.ts";
import type { TypeOf } from "#/wire/index.ts";
import { ACTS, CALLS, PHASES, RUNS, SIDES, WAYS, WILD } from "./names.ts";
import { place } from "./state.ts";

const camp = choice([...SIDES, WILD]);

export const CUE = union({
  act: struct({ ago: u8, by: u8, act: choice(ACTS), step: u8, x: place, z: place, face: turn }),
  release: struct({ ago: u8, by: u8, act: choice(ACTS), step: u8, x: place, z: place, face: turn }),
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
  crack: struct({ ago: u8, lot: u16, by: u16, x: place, z: place, face: turn, power: u8 }),
  crumble: struct({ ago: u8, lot: u16, by: u16, face: turn, power: u8 }),
  crash: struct({ ago: u8, to: u8, lot: u16, x: place, z: place, face: turn, through: flag }),
  land: struct({ ago: u8, to: u8, x: place, z: place, heavy: flag }),
  catch: struct({ ago: u8, by: u8, to: u8, x: place, z: place }),
  eat: struct({ ago: u8, by: u8, lot: u16, mass: u16, x: place, z: place }),
  zap: struct({ ago: u8, by: u8, to: u16, x: place, z: place }),
  pop: struct({ ago: u8, to: u16, x: place, z: place, side: camp }),
  fall: struct({
    ago: u8,
    to: u8,
    by: u8,
    act: choice(ACTS),
    aid: u8,
    x: place,
    z: place,
    face: turn,
  }),
  rise: struct({ ago: u8, to: u8 }),
  brink: struct({ ago: u8, to: u8, on: flag }),
  break: struct({ ago: u8, to: u8, by: u16, face: turn }),
  wave: struct({ ago: u8, number: u8 }),
  call: struct({ ago: u8, by: u8, call: choice(CALLS), x: place, z: place }),
  phase: struct({ ago: u8, phase: choice(PHASES) }),
  grow: struct({ ago: u8, by: u8, cap: u16, x: place, z: place }),
  dodge: struct({
    ago: u8,
    by: u8,
    from: u16,
    act: choice(ACTS),
    x: place,
    z: place,
    face: turn,
  }),
  train: struct({ ago: u8, run: choice(RUNS), line: choice(WAYS), way: choice(WAYS), x: place }),
  derail: struct({ ago: u8, by: u16, line: choice(WAYS), way: choice(WAYS), x: place, pace: u8 }),
});
export type Cue = TypeOf<typeof CUE>;
