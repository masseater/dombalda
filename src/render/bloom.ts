import {
  Fn,
  Loop,
  globalId,
  int,
  luminance,
  smoothstep,
  storageTexture,
  texture,
  textureSize,
  textureStore,
  uniform,
  uniformArray,
  vec2,
  vec4,
} from "three/tsl";
import {
  HalfFloatType,
  Node,
  NodeUpdateType,
  StorageTexture,
  Vector2,
  type ComputeNode,
  type NodeFrame,
  type TextureNode,
} from "three/webgpu";
import { f1, f2, f3, type F2, type F3, type F4 } from "./node.ts";

const REACH = [6, 10, 14, 18, 22] as const;
const PAIRS = Math.max(...REACH) / 2;
const SHARE = [1, 0.8, 0.6, 0.4, 0.2] as const;
const MIRROR = 1.2;
const EASE = 0.01;
const TILE = 8;
const ACROSS = new Vector2(1, 0);
const DOWN = new Vector2(0, 1);

interface Step {
  to: StorageTexture;
  half: number;
  run: ComputeNode;
}

const read = (from: TextureNode, at: F2): F3 =>
  f3((from.sample(at) as unknown as { level(n: number): F4 }).level(0).xyz);

function smear(from: TextureNode, at: F2, px: F2, along: Vector2, reach: number): F3 {
  const sigma = reach / 3;
  const heft = (i: number): number =>
    i < reach ? (0.39894 * Math.exp((-0.5 * i * i) / (sigma * sigma))) / sigma : 0;
  const pairs = uniformArray<"vec2">(
    Array.from({ length: PAIRS }, (_, k) => {
      const [near, both] = [2 * k + 1, heft(2 * k + 1) + heft(2 * k + 2)];
      return both ? new Vector2(near + heft(near + 1) / both, both) : new Vector2();
    }),
    "vec2",
  );
  const step = f2(px.mul(uniform(along)).toVar());
  const sum = f3(
    read(from, at)
      .mul(uniform(heft(0)))
      .toVar(),
  );
  Loop({ start: int(0), end: uniform(reach / 2, "int") }, ({ i }) => {
    const pair = f2(pairs.element(i).toVar());
    const off = f2(step.mul(pair.x).toVar());
    (sum as unknown as { addAssign(n: F3): void }).addAssign(
      f3(
        read(from, f2(at.add(off)))
          .add(read(from, f2(at.sub(off))))
          .mul(f1(pair.y)),
      ),
    );
  });
  return sum;
}

export class Bloom extends Node<"vec4"> {
  private readonly steps: Step[] = [];
  private readonly runs: ComputeNode[];
  private readonly seen: TextureNode;
  private readonly size = new Vector2();
  private readonly now = new Vector2();

  constructor(source: (at: F2) => F3, strength: number, radius: number, floor: number) {
    super("vec4");
    this.updateBeforeType = NodeUpdateType.FRAME;
    let last = this.lay(1, (at) => {
      const c = f3(source(at).toVar());
      return f3(c.mul(smoothstep(floor, floor + EASE, luminance(c))));
    });
    const levels = REACH.map((reach, i) => {
      const from = last;
      const flat = this.lay(i + 1, (at, px) => smear(from, at, px, ACROSS, reach));
      return (last = this.lay(i + 1, (at, px) => smear(flat, at, px, DOWN, reach)));
    });
    this.seen = this.lay(1, (at) =>
      levels
        .map((from, i) => {
          const share = SHARE[i]!;
          return f3(read(from, at).mul((share + (MIRROR - share * 2) * radius) * strength));
        })
        .reduce((a, b) => f3(a.add(b))),
    );
    this.runs = this.steps.map((s) => s.run);
  }

  private lay(half: number, paint: (at: F2, px: F2) => F3): TextureNode {
    const to = new StorageTexture(1, 1);
    to.type = HalfFloatType;
    to.generateMipmaps = false;
    const run = Fn(() => {
      const sheet = storageTexture(to);
      const px = f2(
        vec2(1)
          .div(vec2(textureSize(sheet)))
          .toVar(),
      );
      const at = f2(vec2(globalId.xy).add(0.5).mul(px).toVar());
      textureStore(sheet, globalId.xy, vec4(paint(at, px), 1));
    })().compute([1, 1, 1], [TILE, TILE, 1]);
    this.steps.push({ to, half, run });
    return texture(to) as unknown as TextureNode;
  }

  private fit(): void {
    for (const { to, half, run } of this.steps) {
      const [w, h] = [Math.max(1, this.size.x >> half), Math.max(1, this.size.y >> half)];
      to.setSize(w, h, 1);
      run.dispatchSize = [Math.ceil(w / TILE), Math.ceil(h / TILE), 1];
    }
  }

  override updateBefore(frame: NodeFrame): undefined {
    const renderer = frame.renderer!;
    if (!renderer.getDrawingBufferSize(this.now).equals(this.size)) {
      this.size.copy(this.now);
      this.fit();
    }
    void renderer.compute(this.runs);
  }

  override setup(): TextureNode {
    return this.seen;
  }

  override dispose(): void {
    super.dispose();
    for (const { to, run } of this.steps) {
      to.dispose();
      run.dispose();
    }
  }
}
