import { abs, clamp, float, mix, smoothstep, time, varying, vec2, vec3, vec4 } from "three/tsl";
import type { Mesh } from "three/webgpu";
import { air, billboard, f1, f2, f3, f4 } from "#/render/index.ts";
import type { Batch } from "#/render/index.ts";
import { diceOf } from "#/rules/index.ts";
import type { Lot } from "#/rules/index.ts";
import { moundAt } from "./mounds.ts";
import { flatGrain } from "./tsl.ts";

const MOST = 420;
const TONGUES = 4;
const ORDER = 4;
const FEET = 0.7;

export class Flames {
  readonly mesh: Mesh;
  readonly #batch: Batch;

  constructor() {
    const {
      batch,
      rows: [A, B],
      axes: [right],
      corner: q,
    } = billboard(MOST, ORDER);
    const high = f1(q.y.mul(0.5).add(0.5));
    const at = f3(A.xyz.add(right.mul(q.x.mul(A.w).mul(0.62))).add(vec3(0, high.mul(A.w), 0)));
    batch.material.positionNode = at;
    const [seed, heat] = [B.x, B.y];
    const up = time.mul(B.z).add(seed.mul(7));
    const slow = flatGrain(
      f2(vec2(q.x.mul(0.1).add(seed), high.mul(0.17).sub(up.mul(0.16)))),
    ).x.sub(0.5);
    const quick = flatGrain(
      f2(vec2(q.x.mul(0.27).add(seed.mul(3)), high.mul(0.36).sub(up.mul(0.42)))),
    ).x.sub(0.5);
    const sway = slow.mul(high).mul(2.6);
    const wide = mix(float(0.72), float(0.16), high.mul(high));
    const body = f1(
      float(1)
        .sub(abs(q.x.add(sway)).div(wide))
        .sub(high.mul(0.42))
        .add(quick.mul(high.mul(2.4).add(0.9)))
        .toVar(),
    );
    const shape = smoothstep(0.02, 0.3, body)
      .mul(smoothstep(0, 0.1, high))
      .mul(smoothstep(1, 0.78, abs(q.x)))
      .mul(smoothstep(1, 0.8, high));
    const hot = smoothstep(0.12, 0.95, body.mul(high.mul(-0.75).add(1.25)));
    const tone = mix(vec3(1.5, 0.2, 0.02), vec3(7.5, 3.9, 1.15), hot);
    const mist = f1(varying(air.fade(at)));
    const thick = f1(clamp(shape.mul(heat).mul(float(1).sub(mist.mul(0.6))), 0, 1));
    batch.material.outputNode = f4(vec4(tone.mul(thick), thick.mul(0.75)));
    this.#batch = batch;
    this.mesh = batch.mesh;
  }

  show(lots: readonly Lot[]): void {
    this.#batch.begin();
    for (const lot of lots) {
      const dice = diceOf(lot.id * 17 + 3);
      const reach = Math.min(lot.w, lot.d) * 0.3;
      for (let n = 0; n < TONGUES; n++) {
        const [x, z] = [
          lot.x + (n ? dice.between(-reach, reach) : 0),
          lot.z + (n ? dice.between(-reach, reach) : 0),
        ];
        const tall = n ? dice.between(2.4, 4.6) : dice.between(5, 7.4);
        this.#batch.put(
          [x, moundAt(lot, x, z) - FEET, z, tall],
          [dice.next() * 9, dice.between(0.8, 1), dice.between(0.8, 1.25), 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        );
      }
    }
    this.#batch.end();
  }
}
