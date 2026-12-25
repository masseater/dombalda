import { If, dot, renderGroup, uniform } from "three/tsl";
import { PointLight, PointLightNode, type NodeBuilder, type Object3D } from "three/webgpu";
import { f3, type F3, type V } from "#/render/index.ts";

export interface Lamp {
  x: number;
  y: number;
  z: number;
  tint: V;
  power: number;
}

interface Burst extends Lamp {
  force: number;
  age: number;
  secs: number;
}

const REACH = 170;
const NEAR = 20;
const MOST = 1500;

class Flash extends PointLight {
  readonly range = uniform(0).setGroup(renderGroup);
}

interface LightingContext {
  reflectedLight: Record<"directDiffuse" | "directSpecular", F3>;
}

class FlashNode extends PointLightNode {
  override setup(builder: NodeBuilder): undefined {
    const { directDiffuse, directSpecular } = (builder.context as LightingContext).reflectedLight;
    directDiffuse.toStack();
    directSpecular.toStack();
    const away = f3(this.getLightVector(builder));
    const { range } = this.light as Flash;
    If(range.greaterThan(0), () => {
      If(dot(away, away).lessThan(range), () => {
        super.setup(builder);
      });
    });
  }
}

Flash.registerNode(FlashNode as unknown as Parameters<typeof Flash.registerNode>[0]);

export class Lamps {
  readonly #flashes: Flash[];
  readonly #list: Burst[] = [];
  readonly #steady: Lamp[] = [];

  constructor(count: number) {
    this.#flashes = Array.from({ length: count }, () => new Flash(0xffffff, 0, REACH, 2));
    for (const flash of this.#flashes) flash.position.set(0, -900, 0);
  }

  get objects(): readonly Object3D[] {
    return this.#flashes;
  }

  get shone(): readonly Lamp[] {
    return [...this.#list, ...this.#steady];
  }

  shine(lamp: Lamp): void {
    this.#steady.push(lamp);
  }

  dim(): void {
    this.#steady.length = 0;
  }

  add([x, y, z]: V, tint: V, force: number, secs: number): void {
    this.#list.push({ x, y, z, tint, force, secs, age: 0, power: force });
    if (this.#list.length > 24) this.#list.shift();
  }

  step(secs: number): void {
    let kept = 0;
    for (const lamp of this.#list) {
      lamp.age += secs;
      if (lamp.age >= lamp.secs) continue;
      lamp.power = lamp.force * (1 - lamp.age / lamp.secs) ** 1.8;
      this.#list[kept++] = lamp;
    }
    this.#list.length = kept;
    this.#calm();
    this.#list.sort((a, b) => b.power - a.power);
    this.#flashes.forEach((flash, at) => {
      const lamp = this.#list[at];
      flash.intensity = lamp?.power ?? 0;
      flash.range.value = lamp ? REACH ** 2 : 0;
      if (!lamp) return;
      flash.color.setRGB(...lamp.tint);
      flash.position.set(lamp.x, lamp.y, lamp.z);
    });
  }

  #calm(): void {
    const shares = this.#list.map(({ x, y, z }) => {
      const all = this.#list.reduce((sum, other) => {
        const gap = (other.x - x) ** 2 + (other.y - y) ** 2 + (other.z - z) ** 2;
        return sum + other.power / (1 + gap / NEAR ** 2);
      }, 0);
      return Math.min(1, MOST / Math.max(all, 1));
    });
    this.#list.forEach((lamp, at) => {
      lamp.power *= shares[at]!;
    });
  }

  clear(): void {
    this.#list.length = this.#steady.length = 0;
  }
}
