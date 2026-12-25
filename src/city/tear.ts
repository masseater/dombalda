import {
  Loop,
  abs,
  dot,
  float,
  int,
  interleavedGradientNoise,
  max,
  min,
  mix,
  screenCoordinate,
  smoothstep,
  uniform,
  vec3,
} from "three/tsl";
import { Vector3 } from "three/webgpu";
import { f1, f2, f3 } from "#/render/index.ts";
import type { F1, F2, F3 } from "#/render/index.ts";
import type { LotState } from "./state.ts";
import { flatGrain, num } from "./tsl.ts";
import type { B1, Num } from "./tsl.ts";

const SOFT = 1.16;
const MARGIN = 0.74;

export class Peep {
  readonly #eye = uniform(new Vector3());
  readonly #line = uniform(new Vector3(1, 0, 0));
  readonly #wide = uniform(0);
  readonly #from = new Vector3();
  readonly #way = new Vector3();
  #size = 0;

  aim(eye: Vector3, subject: Vector3, wide: number): void {
    this.#from.copy(eye);
    this.#way.copy(subject).sub(eye);
    this.#size = wide;
    this.#eye.value.copy(eye);
    this.#line.value.copy(this.#way);
    this.#wide.value = wide;
  }

  gone(at: F3): B1 {
    const off = f3(at.sub(f3(this.#eye)));
    const line = f3(this.#line);
    const along = f1(dot(off, line).div(max(dot(line, line), 0.01)));
    const aside = f1(off.sub(line.mul(along)).length());
    const wide = f1(this.#wide);
    const kept = max(
      smoothstep(wide, wide.mul(SOFT), aside),
      smoothstep(MARGIN, MARGIN + 0.05, along),
    );
    return kept.lessThan(
      interleavedGradientNoise(screenCoordinate.xy).mul(0.96).add(0.02),
    ) as unknown as B1;
  }

  meets(x: number, z: number, high: number, reach: number): boolean {
    const steps = 9;
    for (let n = 0; n <= steps; n++) {
      const t = (n / steps) * (MARGIN + 0.05);
      const y = this.#from.y + this.#way.y * t;
      if (y - this.#size * SOFT > high) continue;
      const dx = this.#from.x + this.#way.x * t - x;
      const dz = this.#from.z + this.#way.z * t - z;
      if (Math.hypot(dx, dz) < reach + this.#size * SOFT) return true;
    }
    return false;
  }
}

const f2At = (at: F2, scale: number): F2 => f2(at.mul(scale));

export const ragged = (at: F2): F1 =>
  f1(
    flatGrain(f2At(at, 0.045), 0)
      .x.mul(0.62)
      .add(flatGrain(f2At(at, 0.21), 0).w.mul(0.38))
      .sub(0.5),
  );

export interface Bite {
  front: F1;
  back: F1;
}

export function bitten(
  state: LotState,
  lot: F1,
  home: F3,
  ahead: F3,
  rough: F1,
  hold: Num,
  share: Num = 1,
): Bite {
  const count = int(state.head(lot).x);
  const front = f1(float(99).toVar());
  const back = f1(float(99).toVar());
  Loop({ start: int(0), end: count, type: "int", condition: "<" }, ({ i }) => {
    const hole = state.hole(lot, f1(float(i))).toVar();
    const size = hole.w.mul(share);
    const bent = rough
      .mul(size)
      .mul(1.1)
      .add(num(hold).mul(min(size.mul(0.3), 1.7)));
    front.assign(min(front, home.sub(hole.xyz).length().sub(size).add(bent)));
    back.assign(min(back, home.add(ahead).sub(hole.xyz).length().sub(size).add(bent)));
  });
  return { front, back };
}

export const rubbleTone = (at: F2): F3 => {
  const fine = flatGrain(f2At(at, 0.42), 0);
  return f3(
    mix(vec3(0.2, 0.19, 0.175), vec3(0.52, 0.5, 0.46), fine.y.mul(0.6).add(fine.w.mul(0.5))),
  );
};

export const cracks = (at: F2, wide: F1): F1 => {
  const bend = flatGrain(f2At(at, 0.031), 0);
  const line = min(abs(bend.x.sub(0.5)), abs(bend.w.sub(0.47)).mul(1.4));
  return f1(smoothstep(wide.mul(0.035).add(0.002), 0, line));
};
