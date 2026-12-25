import { ease, mix } from "#/math.ts";
import type { Scene } from "#/play/index.ts";
import type { Shot } from "./eye.ts";

export const BURST = 0.36;

interface Key extends Shot {
  at: number;
}

type Spot = Pick<Shot, "x" | "z">;

export function brinkOf({ posts }: Scene): Spot {
  const lost = posts.find((post) => post.post === "core" && post.hp <= 0);
  return lost ? { x: lost.x, z: lost.z } : { x: 0, z: 0 };
}

function between(from: Key, to: Key, age: number): Shot {
  const share = ease((age - from.at) / (to.at - from.at));
  const go = (key: "x" | "y" | "z" | "far" | "pitch" | "turn") => mix(from[key], to[key], share);
  return {
    x: go("x"),
    y: go("y"),
    z: go("z"),
    far: from.far * (to.far / from.far) ** share,
    pitch: go("pitch"),
    turn: go("turn"),
    fov: to.fov,
    up: mix(from.up ?? 0, to.up ?? 0, share),
  };
}

export class Finale {
  readonly #turn: number;
  #keys: readonly Key[] | undefined;
  #age = 0;

  constructor(turn: number) {
    this.#turn = turn;
  }

  #film({ x, z }: Spot): readonly Key[] {
    const turn = this.#turn;
    const near = { x, z, turn, fov: 32, up: -0.09 };
    const wide = { x: 0, y: 0, z: 0, turn, fov: 32 };
    const upright = Math.abs(Math.sin(turn)) > 0.5;
    const opening: readonly Key[] =
      x === 0 && z === 0
        ? [
            { ...near, at: 0, y: 1, far: 62, pitch: 0.7 },
            { ...near, at: BURST, y: 1, far: 58, pitch: 0.68 },
            { ...near, at: 1.5, y: 3, far: 66, pitch: 0.66 },
          ]
        : [
            { ...near, at: 0, y: 3, far: 30, pitch: 0.4 },
            { ...near, at: BURST, y: 3, far: 27, pitch: 0.38 },
            { ...near, at: 1.5, y: 5, far: 36, pitch: 0.42 },
          ];
    if (upright || Math.cos(turn) < 0)
      return [
        ...opening,
        { ...wide, at: 3.6, x: x * 0.2, far: upright ? 196 : 146, pitch: 0.84 },
        { ...wide, at: 12, far: upright ? 208 : 158, pitch: 0.8 },
      ];
    return [
      ...opening,
      { ...wide, at: 3.3, x: x * 0.2, far: 138, pitch: 0.8 },
      { ...wide, at: 5.4, y: 13, far: 226, pitch: 0.24, fov: 34 },
      { ...wide, at: 14, y: 15, far: 250, pitch: 0.2, fov: 34 },
    ];
  }

  step(scene: Scene, secs: number): Shot {
    const keys = (this.#keys ??= this.#film(brinkOf(scene)));
    const next = keys.findIndex((key) => key.at > this.#age);
    const shot =
      next < 0 ? keys.at(-1)! : between(keys[Math.max(0, next - 1)]!, keys[next]!, this.#age);
    this.#age += secs;
    return shot;
  }
}
