import { Group } from "three/webgpu";
import type { BufferGeometry, Mesh } from "three/webgpu";
import { chase, clamp } from "#/math.ts";
import { geometryOf } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import { doneOf, DONENESS, MARK, TICKS } from "#/rules/index.ts";
import type { HeroState, Side } from "#/rules/index.ts";
import { fleshed, fleshFor } from "./flesh.ts";
import type { Flesh } from "./flesh.ts";
import { Motion } from "./motion.ts";

export interface Mould {
  shape(): BufferGeometry;
  size: number;
  float: number;
  depth: number;
  pivot: number;
}

export function mould(cast: () => Cast, rest: Omit<Mould, "shape">): Mould {
  let made: BufferGeometry | undefined;
  return { ...rest, shape: () => (made ??= geometryOf(cast())) };
}

export abstract class Figure {
  readonly root = new Group();
  protected readonly body: Mesh;
  protected readonly flesh: Flesh;
  protected readonly motion = new Motion();
  readonly #mould: Mould;
  #sink = 0;

  constructor(side: Side, from: Mould) {
    this.#mould = from;
    this.flesh = fleshFor(side, from.pivot);
    this.body = fleshed(from.shape(), this.flesh);
    this.root.scale.setScalar(from.size);
  }

  pose(hero: HeroState, clock: number, secs: number): void {
    const { flesh } = this;
    flesh.done = hero.act === "ult" ? 1 : clamp(hero.done / DONENESS.prime, 0, 1);
    flesh.char =
      doneOf(hero.done) === "over"
        ? clamp((hero.done - DONENESS.over) / (DONENESS.most - DONENESS.over), 0.25, 1)
        : 0;
    this.motion.follow(hero.x, hero.z, secs);
    const under = hero.marks & MARK.dive || hero.out > 0 ? 1 : 0;
    this.#sink = chase(this.#sink, under, under ? 16 : 11, secs);
    const lift = this.act(hero, hero.since / TICKS, clock, secs);
    const bob = Math.sin(clock * 2.2 + hero.id * 1.7) * 0.075;
    this.root.position.set(
      hero.x,
      hero.lift + lift + this.#mould.float + bob - this.#sink * this.#mould.depth,
      hero.z,
    );
    this.root.rotation.y = -hero.face;
    this.root.visible = this.#sink < 0.97;
  }

  protected abstract act(hero: HeroState, since: number, clock: number, secs: number): number;
}
