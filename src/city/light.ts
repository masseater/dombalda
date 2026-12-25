import { abs, dot, floor, max, mix, smoothstep, step, vec3 } from "three/tsl";
import { air, f1, f3, lamps } from "#/render/index.ts";
import type { F1, F3 } from "#/render/index.ts";
import { dice1 } from "./tsl.ts";

const FAR = 58;

export class Light {
  readonly sun = f3(air.sun);
  readonly day: F1 = f1(lamps.mul(-0.94).add(1));

  mirrored(from: F3, way: F3): F3 {
    const hit = f3(from.add(way.mul(FAR)));
    const column = f1(
      floor(hit.x.div(13))
        .mul(31)
        .add(floor(hit.z.div(11)).mul(57))
        .add(9000),
    );
    const high = f1(dice1(column).mul(dice1(column, 5)).mul(46).add(9));
    const tone = f1(dice1(column, 9).mul(0.4).add(0.3));
    const story = hit.y.div(3.5);
    const pane = f1(smoothstep(0.42, 0.5, abs(story.fract().sub(0.5))));
    const face = max(dot(way, this.sun).negate(), 0).mul(0.55);
    const block = f3(
      mix(vec3(0.24, 0.27, 0.3), vec3(0.95, 0.9, 0.82), pane.mul(0.7).add(0.3))
        .mul(tone)
        .mul(f3(air.light).mul(face).add(f3(air.sky).mul(0.42))),
    );
    const glow = f3(
      vec3(1, 0.82, 0.55).mul(
        step(0.62, dice1(floor(story), floor(hit.x.div(3.1)), floor(hit.z.div(3.1))))
          .mul(pane.oneMinus())
          .mul(lamps)
          .mul(0.5),
      ),
    );
    return f3(
      mix(f3(block.add(glow)), air.over(way), smoothstep(high.sub(0.7), high.add(0.7), hit.y)),
    );
  }
}
