import { Euler, Matrix4, Vector3 } from "three/webgpu";
import type { Fleet } from "#/cast/index.ts";

export const Y = new Vector3(0, 1, 0);
export const Z = new Vector3(0, 0, 1);

interface Bone {
  at: number;
  pivot: Vector3;
  world: Matrix4;
}

export class Jointed {
  readonly fleet: Fleet;
  readonly #bones: ReadonlyMap<string, Bone>;
  readonly #back = new Vector3();
  readonly #wheel = new Euler();

  constructor(fleet: Fleet) {
    this.fleet = fleet;
    this.#bones = new Map(
      fleet.head.joints.map(({ name, at }, n) => [
        name,
        { at: n, pivot: new Vector3(...at), world: new Matrix4() },
      ]),
    );
  }

  #bone(name: string): Bone {
    const bone = this.#bones.get(name);
    if (!bone) throw new Error(`${this.fleet.head.id} に関節 ${name} がない`);
    return bone;
  }

  #hung(row: number, { at, pivot, world }: Bone, parent: Matrix4): Matrix4 {
    const { x, y, z } = this.#back.copy(pivot).negate().applyMatrix4(world).add(pivot);
    world.setPosition(x, y, z).premultiply(parent);
    this.fleet.lay(row, at, world);
    return world;
  }

  root(row: number, body: Matrix4): void {
    this.fleet.lay(row, 0, body);
  }

  rest(row: number, body: Matrix4): void {
    for (const { at } of this.#bones.values()) this.fleet.lay(row, at, body);
  }

  turn(row: number, name: string, parent: Matrix4, axis: Vector3, angle: number): Matrix4 {
    const bone = this.#bone(name);
    bone.world.makeRotationAxis(axis, angle);
    return this.#hung(row, bone, parent);
  }

  wheel(row: number, name: string, parent: Matrix4, steer: number, roll: number): void {
    const bone = this.#bone(name);
    bone.world.makeRotationFromEuler(this.#wheel.set(0, -steer, -roll, "YZX"));
    this.#hung(row, bone, parent);
  }

  swell(row: number, name: string, parent: Matrix4, wide: number, high: number): void {
    const bone = this.#bone(name);
    bone.world.makeScale(wide, high, 1);
    this.#hung(row, bone, parent);
  }

  slide(row: number, name: string, parent: Matrix4, y: number, z: number): Matrix4 {
    const { at, world } = this.#bone(name);
    world.makeTranslation(0, y, z).premultiply(parent);
    this.fleet.lay(row, at, world);
    return world;
  }

  spot(name: string, into: Vector3): Vector3 {
    const { bone, at } = this.fleet.head.spots[name]!;
    const joint = this.fleet.head.joints[bone]!;
    into.set(joint.at[0] + at[0], joint.at[1] + at[1], joint.at[2] + at[2]);
    return into.applyMatrix4(this.#bone(joint.name).world);
  }
}
