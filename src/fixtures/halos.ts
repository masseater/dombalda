import { cameraPosition, clamp, exp, float, length, max, varying, vec4 } from "three/tsl";
import type { Vector3 } from "three/webgpu";
import { air, billboard, f1, f3, power } from "#/render/index.ts";
import type { Batch, F4, V } from "#/render/index.ts";

const ORDER = 7;
const FAR = 0.0042;
const AHEAD = 1.2;

export class Halos {
  readonly batch: Batch;

  constructor(most: number) {
    const {
      batch,
      rows: [spot, tint],
      axes: [right, up, back],
      corner,
    } = billboard(most, ORDER);
    const far = f1(length(f3(spot.xyz).sub(cameraPosition)));
    const wide = spot.w.mul(far.mul(FAR).add(1));
    const at = f3(
      spot.xyz
        .add(right.mul(corner.x.mul(wide)))
        .add(up.mul(corner.y.mul(wide)))
        .add(back.mul(AHEAD)),
    );
    batch.material.positionNode = at;
    const r = f1(length(corner));
    const heart = exp(r.mul(r).mul(-46)).mul(1.5);
    const veil = power(clamp(float(1).sub(r), 0, 1), 4.6).mul(0.15);
    const mist = f1(varying(air.fade(at), "vHaloMist"));
    const glow = heart.add(veil).mul(max(float(1).sub(mist.mul(0.7)), 0));
    batch.material.outputNode = vec4(f3(tint.xyz).mul(glow), 0) as unknown as F4;
    this.batch = batch;
  }

  put({ x, y, z }: Vector3, size: number, [r, g, b]: V, bright: number): void {
    if (bright < 0.01) return;
    this.batch.put([x, y, z, size], [r * bright, g * bright, b * bright, 0]);
  }
}
