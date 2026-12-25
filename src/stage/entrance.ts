import { Vector3 } from "three/webgpu";
import type { Shot } from "#/fixtures/index.ts";
import { clamp, ease, mix } from "#/math.ts";
import { FLOW_RULE, HOMES, MASS, TICK, ticks } from "#/rules/index.ts";
import type { HeroState, Snapshot } from "#/rules/index.ts";
import type { Seen } from "./blend.ts";

const OPENS = 0.86;
const AGAIN = 1.8;
const LANE = { from: 34, to: 27 } as const;
const EYE = { from: 53, to: 42, up: 0.62, down: 0.2 } as const;
const AIM = { from: 0.16, to: 0.52 } as const;
const LENS = { wide: [50, 44], tall: [74, 66] } as const;

function homeOf(heroes: readonly HeroState[], { id, side }: HeroState): { x: number; z: number } {
  const order = heroes.filter((each) => each.side === side && each.id < id).length;
  return HOMES[side]![order]!;
}

export function woken(seen: Seen, now: Snapshot, tick: number): Seen {
  if (now.flow.phase === "ready")
    return { ...seen, whole: clamp(tick / (ticks(FLOW_RULE.ready) * OPENS), 0, 1) };
  const left = seen.out + (now.tick - tick) * TICK;
  if (seen.out === 0 || left > AGAIN) return seen;
  const { x, z } = homeOf(now.heroes, seen);
  const mass = seen.cap * MASS.reborn;
  return {
    ...seen,
    x,
    z,
    lift: 0,
    vx: 0,
    vz: 0,
    face: x < 0 ? 0 : Math.PI,
    act: "none",
    since: 0,
    mass,
    whole: 1 - left / AGAIN,
  };
}

export function entrance({ x, z, whole }: Seen, high: number): Shot {
  const near = ease(whole);
  const [way, lane] = [x < 0 ? 1 : -1, z < 0 ? -1 : 1];
  const [from, to] = [mix(EYE.from, EYE.to, near), mix(LANE.from, LANE.to, near)];
  return {
    eye: new Vector3(x + way * from, high * mix(EYE.up, EYE.down, near), lane * to),
    to: new Vector3(x, high * mix(AIM.from, AIM.to, near), z),
    wide: mix(...LENS.wide, near),
    tall: mix(...LENS.tall, near),
  };
}
