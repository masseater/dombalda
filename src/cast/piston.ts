import { Vector3 } from "three/webgpu";
import { facing, level } from "./limbs.ts";
import type { Rig } from "./rig.ts";

const ACROSS = new Vector3(0, 0, 1);

export class Piston {
  readonly #rig: Rig;
  readonly #barrel: string;
  readonly #rod: string;
  readonly #rest: Vector3;

  constructor(rig: Rig, barrel: string, rod: string) {
    this.#rig = rig;
    this.#barrel = barrel;
    this.#rod = rod;
    this.#rest = rig.place(rod).at.sub(rig.place(barrel).at).normalize();
  }

  aim(): void {
    const rig = this.#rig;
    const from = rig.place(this.#barrel).at;
    const way = rig.place(this.#rod).at.sub(from);
    const { turn } = rig.place(rig.bones[this.#barrel]!.parent!.name);
    const side = ACROSS.clone().applyQuaternion(turn);
    const aimed = facing(this.#rest, ACROSS, way, side);
    level(rig, this.#barrel, aimed);
    level(rig, this.#rod, aimed);
  }
}
