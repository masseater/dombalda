import { abs, dot, max, mix, sign, smoothstep, sqrt, step, uniform, vec3, vec4 } from "three/tsl";
import type { Wiring } from "#/cast/index.ts";
import { f1, f3, f4, lamps } from "#/render/index.ts";
import type { F1 } from "#/render/index.ts";
import { POSTS_AT } from "#/rules/index.ts";
import type { PostKind } from "#/rules/index.ts";

type Four = readonly [number, number, number, number];

interface Tier {
  up: number;
  out: number;
  reach: number;
  power: number;
  dies: Four;
}

export const WARM = [1, 0.7, 0.4] as const;
const UNEVEN: Four = [1, 0.8, 1.12, 0.62];
const EVERY = 1.6;

const TIERS: Record<PostKind, readonly Tier[]> = {
  tower: [
    { up: 1.6, out: 24, reach: 38, power: 0.62, dies: [0.05, 0.18, 0.31, 0.44] },
    { up: 47.6, out: 11, reach: 26, power: 0.66, dies: [0.56, 0.6, 0.64, 0.68] },
    { up: 100, out: 8.4, reach: 32, power: 0.85, dies: [0.8, 0.84, 0.88, 0.92] },
  ],
  pylon: [{ up: 1.2, out: 5.4, reach: 24, power: 0.8, dies: [0.1, 0.4, 0.6, 0.9] }],
};

const LAMPS: Record<PostKind, { flash: readonly number[]; steady: readonly number[] }> = {
  tower: { flash: [63, 110, 150, 209], steady: [50, 76.5, 90, 120, 130, 140] },
  pylon: { flash: [46.5, 64], steady: [37.5, 55.6] },
};

const any = (at: F1, levels: readonly number[], slack: number): F1 =>
  levels
    .map((level) => f1(step(abs(at.sub(level)), slack)))
    .reduce((all, one) => f1(max(all, one)));

const foot = (kind: PostKind, x: F1): F1 => {
  const lines = POSTS_AT.filter((spot) => spot.post === kind)
    .map((spot) => Math.abs(spot.x))
    .toSorted((a, b) => a - b);
  const [near, far] = [lines[0]!, lines.at(-1)!];
  return f1(sign(x).mul(mix(near, far, step((near + far) / 2, abs(x)))));
};

export class Night {
  readonly #flash = uniform(1);
  #clock = 0;

  get flash(): number {
    return this.#flash.value;
  }

  step(secs: number): void {
    this.#clock = (this.#clock + secs) % EVERY;
    const share = this.#clock / EVERY;
    const rise = Math.min(1, share / 0.09);
    const fall = Math.min(1, Math.max(0, (share - 0.5) / 0.16));
    this.#flash.value = 0.06 + 0.94 * rise * (1 - fall);
  }

  wiring(kind: PostKind): Wiring {
    const { flash, steady } = LAMPS[kind];
    return {
      flood: (at, facing, dark) => {
        const [x, z] = [f1(at.x.sub(foot(kind, f1(at.x)))), f1(at.z)];
        const each = TIERS[kind].map(({ up, out, reach, power, dies }) => {
          const across = f4(vec4(out, -out, -out, out).sub(x));
          const along = f4(vec4(out, out, -out, -out).sub(z));
          const high = f1(at.y.sub(up));
          const far = f4(across.mul(across).add(along.mul(along)).add(high.mul(high)));
          const met = f4(across.mul(facing.x).add(along.mul(facing.z)).sub(high.mul(facing.y)));
          const lit = f4(met.div(sqrt(far)).mul(0.95).add(0.05));
          const given = f4(max(lit, 0).div(far.div(reach * reach).add(1)));
          const alive = f4(step(vec4(dark), vec4(...dies)).mul(vec4(...UNEVEN)));
          return f1(
            dot(given, alive)
              .mul(smoothstep(-0.5, 5, high))
              .mul(power),
          );
        });
        const sum = each.reduce((all, one) => f1(all.add(one)));
        return f3(
          vec3(...WARM)
            .mul(sum)
            .mul(lamps),
        );
      },
      power: (at, dark) => {
        const low = TIERS[kind][0]!.dies;
        const near = mix(
          mix(low[2], low[3], step(0, at.x)),
          mix(low[1], low[0], step(0, at.x)),
          step(0, at.z),
        );
        const own = mix(near, at.y.mul(0.0026).add(0.5), step(6, at.y));
        return f1(step(dark, own));
      },
      beat: (at, dark) => {
        const y = f1(at.y);
        const warning = any(y, [...flash, ...steady], 1.7);
        const pulse = mix(1, this.#flash, any(y, flash, 2.6));
        return f1(mix(step(dark, 0.7), pulse, warning));
      },
    };
  }
}

export const lampOut = (kind: PostKind, name: string): number => {
  const [tier, corner] = name.startsWith("hall")
    ? [1, name.slice(4)]
    : name.startsWith("deck")
      ? [2, name.slice(4)]
      : [0, name[0]!];
  return TIERS[kind][tier]!.dies[Number(corner)]!;
};
