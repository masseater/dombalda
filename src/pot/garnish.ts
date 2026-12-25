import { Group, Mesh } from "three/webgpu";
import { chase, gap, mix } from "#/math.ts";
import { coated } from "#/gloss/index.ts";
import { shapeOf } from "#/mold/index.ts";
import type { Arena } from "#/rules/index.ts";
import { clump } from "./greens.ts";
import { rocks } from "./rocks.ts";

export class Garnish {
  readonly root = new Group();
  readonly #arena: Arena;
  readonly #clumps: { mesh: Mesh; open: number }[];

  constructor(arena: Arena) {
    this.#arena = arena;
    this.root.add(...rocks(arena));
    this.#clumps = arena.leaves.map(({ x, z, r }, at) => {
      const mesh = new Mesh(
        shapeOf(`leaf/${r}`, () => clump(r)),
        coated(),
      );
      mesh.position.set(x, 0, z);
      mesh.rotation.y = at * 1.9;
      this.root.add(mesh);
      return { mesh, open: 0 };
    });
  }

  draw(you: { x: number; z: number } | undefined, clock: number, secs: number): void {
    const step = Math.floor(clock * 8) / 8;
    this.#clumps.forEach((clump, at) => {
      const leaf = this.#arena.leaves[at]!;
      const inside = you && gap(you.x, you.z, leaf.x, leaf.z) < leaf.r + 0.4 ? 1 : 0;
      clump.open = chase(clump.open, inside, 9, secs);
      const { mesh, open } = clump;
      mesh.scale.set(1 + open * 0.2, mix(1, 0.3, open), 1 + open * 0.2);
      mesh.rotation.x = Math.sin(step * 1.1 + at) * 0.025;
      mesh.rotation.z = Math.cos(step * 0.9 + at) * 0.025;
      mesh.position.y = Math.sin(clock * 1.4 + at * 2) * 0.06;
    });
  }
}
