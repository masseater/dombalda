import { dot, float, mix, sqrt, texture, vec2 } from "three/tsl";
import {
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  Node,
  RGBAFormat,
  type NodeBuilder,
} from "three/webgpu";
import { air, f1, f2, f3, type F1, type F3 } from "#/render/index.ts";
import { glareOver, sharesOver } from "./lobes.ts";

const WIDE = 96;
const ROUGH = 12;

interface Gathering {
  getUV(node: Node, builder: NodeBuilder): F3;
  getTextureLevel(node: Node): F1;
}

function chart(): DataTexture {
  const texels = new Uint16Array(WIDE * ROUGH * 2 * 4);
  const write = (row: number, x: number, values: readonly number[]) => {
    for (const [n, value] of values.entries())
      texels[(row * WIDE + x) * 4 + n] = DataUtils.toHalfFloat(value);
  };
  for (let row = 0; row < ROUGH; row++)
    for (let x = 0; x < WIDE; x++) {
      const [rough, share] = [row / (ROUGH - 1), x / (WIDE - 1)];
      const { low, mid, ground, cloud } = sharesOver(rough, share * 2 - 1);
      write(row, x, [low, mid, ground, cloud]);
      write(ROUGH + row, x, [glareOver(rough, 1 - 2 * share * share)]);
    }
  const drawn = new DataTexture(texels, WIDE, ROUGH * 2, RGBAFormat, HalfFloatType);
  drawn.minFilter = drawn.magFilter = LinearFilter;
  drawn.needsUpdate = true;
  return drawn;
}

const kept: { chart?: DataTexture } = {};

const cell = (share: F1, rough: F1, from: number) =>
  f2(
    vec2(
      share
        .mul(WIDE - 1)
        .add(0.5)
        .div(WIDE),
      rough
        .mul(ROUGH - 1)
        .add(from + 0.5)
        .div(ROUGH * 2),
    ),
  );

function glow(way: F3, rough: F1): F3 {
  const map = (kept.chart ??= chart());
  const seen = texture(map, cell(f1(way.y.mul(0.5).add(0.5)), rough, 0)).toVar();
  const apart = sqrt(
    float(1)
      .sub(dot(way, f3(air.sun)))
      .mul(0.5)
      .max(0),
  );
  const glare = texture(map, cell(f1(apart), rough, ROUGH)).r;
  const rest = seen.x.add(seen.y).add(seen.z).oneMinus();
  return f3(
    f3(air.low)
      .mul(seen.x)
      .add(f3(air.mid).mul(seen.y))
      .add(f3(air.high).mul(rest))
      .add(f3(air.earth).mul(seen.z))
      .add(
        f3(air.cloud)
          .sub(mix(f3(air.mid), f3(air.high), 0.4))
          .mul(seen.w)
          .mul(air.wisps),
      )
      .add(f3(air.light).mul(glare)),
  );
}

export class Around extends Node<"vec3"> {
  constructor() {
    super("vec3");
  }

  override setup(builder: NodeBuilder): F3 {
    const seen = builder.context as Gathering;
    return glow(seen.getUV(this, builder), seen.getTextureLevel(this));
  }
}
