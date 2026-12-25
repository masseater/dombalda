import { Quaternion, Vector3 } from "three/webgpu";
import type { Bone } from "three/webgpu";
import { clamp } from "#/math.ts";
import { facing } from "./limbs.ts";
import type { Place, Rig } from "./rig.ts";

export interface Lashing {
  stiff: number;
  damp: number;
  slack: number;
  heavy?: number;
}

interface Node {
  readonly rest: Vector3;
  readonly long: number;
  readonly at: Vector3;
  readonly speed: Vector3;
}

const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(0, 0, 1);
const upright = (way: Vector3) => (Math.abs(way.y) > way.length() * 0.9 ? SIDE : UP);

export class Lash {
  readonly tip = new Vector3();
  readonly #rig: Rig;
  readonly #bones: Bone[];
  readonly #nodes: Node[];
  readonly #parent: string;
  readonly #lashing: Lashing;
  #ready = false;

  constructor(rig: Rig, name: string, lashing: Lashing) {
    this.#rig = rig;
    this.#lashing = lashing;
    this.#bones = [];
    for (let n = 0; rig.bones[`${name}${n}`]; n++) this.#bones.push(rig.bones[`${name}${n}`]!);
    this.#parent = this.#bones[0]!.parent!.name;
    rig.rest();
    const spots = this.#bones.map((bone) => bone.position.clone());
    spots.push(rig.mark(`${name}!`).at.clone());
    let rest = new Vector3();
    this.#nodes = spots.map((spot) => {
      rest = rest.clone().add(spot);
      return { rest, long: spot.length(), at: new Vector3(), speed: new Vector3() };
    });
  }

  reset(): void {
    this.#ready = false;
  }

  swing(
    outward: (at: Vector3, into: Vector3) => Vector3,
    inward: (at: Vector3, into: Vector3) => Vector3,
    size: number,
    secs: number,
    wave?: (share: number, into: Vector3) => Vector3,
  ): void {
    const { stiff, damp, slack, heavy = 0 } = this.#lashing;
    const base = this.#rig.place(this.#parent);
    const goal = new Vector3();
    const extra = new Vector3();
    const last = this.#nodes.length - 1;
    const goals = this.#nodes.map(({ rest }, n) => {
      goal.copy(rest).applyQuaternion(base.turn).add(base.at);
      if (wave) goal.add(wave(n / last, extra));
      return outward(goal, new Vector3());
    });
    const time = Math.min(secs, 0.05);
    const steps = Math.max(1, Math.ceil(time * 90));
    const step = time / steps;
    for (let round = 0; round < steps; round++)
      this.#nodes.forEach((node, n) => {
        const own = goals[n]!;
        if (n === 0 || !this.#ready) {
          node.at.copy(own);
          node.speed.set(0, 0, 0);
          return;
        }
        const hold = stiff * (1 - slack * (n / last));
        const drag = damp * 2 * Math.sqrt(hold);
        node.speed.addScaledVector(goal.copy(own).sub(node.at), hold * step);
        node.speed.y -= heavy * size * step;
        node.speed.multiplyScalar(clamp(1 - drag * step, 0, 1));
        node.at.addScaledVector(node.speed, step);
        const before = this.#nodes[n - 1]!.at;
        goal.copy(node.at).sub(before);
        goal.setLength(node.long * size);
        node.at.copy(before).add(goal);
      });
    this.#ready = true;
    this.#lay(base, inward);
  }

  #lay(base: Place, inward: (at: Vector3, into: Vector3) => Vector3): void {
    const spots = this.#nodes.map(({ at }) => inward(at, new Vector3()));
    let held: Quaternion = base.turn;
    this.#bones.forEach((bone, n) => {
      const rest = this.#nodes[n + 1]!.rest.clone().sub(this.#nodes[n]!.rest);
      const away = spots[n + 1]!.clone().sub(spots[n]!);
      const side = upright(rest);
      const turn = facing(rest, side, away, side.clone().applyQuaternion(base.turn));
      bone.quaternion.copy(held).invert().multiply(turn);
      held = turn;
    });
    this.tip.copy(this.#nodes.at(-1)!.at);
  }
}
