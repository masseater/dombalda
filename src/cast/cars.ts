import { Quaternion, Vector3 } from "three/webgpu";
import type { Bone } from "three/webgpu";
import { facing } from "./limbs.ts";
import type { Rig } from "./rig.ts";
import { march } from "./trail.ts";

export interface Heading {
  at: Vector3;
  way: Vector3;
  roof: Vector3;
}

interface Car {
  bone: Bone;
  long: number;
  way: Vector3;
  roof: Vector3;
  front: { bone: Bone; from: Vector3 };
  waist: { bone: Bone; way: Vector3; roof: Vector3 };
}

const UP = new Vector3(0, 1, 0);
const turn = new Quaternion();

function squared(roof: Vector3, way: Vector3): Vector3 {
  return roof.addScaledVector(way, -roof.dot(way)).normalize();
}

function carried(roof: Vector3, from: Vector3, to: Vector3): Vector3 {
  return squared(roof.clone().applyQuaternion(turn.setFromUnitVectors(from, to)), to);
}

export class Cars {
  readonly pivots: Vector3[];
  readonly ways: Vector3[];
  readonly roofs: Vector3[];
  readonly longs: readonly number[];
  readonly #cars: Car[];
  readonly #lead: { bone: Bone; way: Vector3; roof: Vector3 };
  readonly #neck: number;

  constructor(rig: Rig, lead: string, names: readonly string[], neck: number) {
    rig.rest();
    const spot = (name: string) => rig.mark(name).at;
    const restOf = (name: string) => {
      const way = spot(`${name}+`).sub(spot(`${name}-`));
      const long = way.length();
      way.normalize();
      return { long, way, roof: squared(spot(`${name}^`), way) };
    };
    const { way, roof } = restOf(lead);
    this.#lead = { bone: rig.bones[lead]!, way, roof };
    this.#neck = neck;
    this.#cars = names.map((name, n) => {
      const ahead = rig.bones[n ? names[n - 1]! : lead]!;
      const [front, waist] = [rig.bones[`${name}a`]!, rig.bones[`${name}b`]!];
      return {
        ...restOf(name),
        bone: rig.bones[name]!,
        front: { bone: front, from: front.position.clone().sub(ahead.position) },
        waist: { bone: waist, way: spot(`${name}b+`), roof: spot(`${name}b^`) },
      };
    });
    this.longs = this.#cars.map(({ long }) => long);
    this.pivots = [...names, ""].map(() => new Vector3());
    this.ways = names.map(() => new Vector3(1, 0, 0));
    this.roofs = names.map(() => new Vector3(0, 1, 0));
  }

  couple(line: readonly Vector3[]): void {
    let next = 1;
    this.pivots[0]!.copy(line[0]!);
    this.longs.forEach((long, n) => {
      const reached = march(line, this.pivots[n]!, next, long);
      next = reached.next;
      this.pivots[n + 1]!.copy(reached.at);
      this.ways[n]!.subVectors(this.pivots[n]!, reached.at).normalize();
    });
  }

  lay(lead: Heading, rolls: readonly number[]): void {
    const { ways, roofs } = this;
    const neck = this.#neck;
    for (let n = ways.length - 1; n >= neck; n--)
      squared(roofs[n]!.copy(UP), ways[n]!).applyAxisAngle(ways[n]!, rolls[n] ?? 0);
    for (let n = neck - 1; n >= 0; n--)
      roofs[n]!.copy(carried(roofs[n + 1]!, ways[n + 1]!, ways[n]!));
    const last = carried(roofs[0]!, ways[0]!, lead.way);
    const side = new Vector3().crossVectors(lead.way, last);
    const twist = Math.atan2(lead.roof.dot(side), lead.roof.dot(last));
    for (let n = 0; n < neck; n++)
      roofs[n]!.applyAxisAngle(ways[n]!, (twist * (neck - n)) / (neck + 1) + (rolls[n] ?? 0));
    this.#place(lead);
  }

  #place(lead: Heading): void {
    const { bone } = this.#lead;
    bone.position.copy(lead.at);
    bone.quaternion.copy(facing(this.#lead.way, this.#lead.roof, lead.way, lead.roof));
    let [ahead, way, roof] = [bone, lead.way, lead.roof];
    this.#cars.forEach((car, n) => {
      const [own, top] = [this.ways[n]!, this.roofs[n]!];
      const [front, rear] = [this.pivots[n]!, this.pivots[n + 1]!];
      car.bone.position.addVectors(front, rear).multiplyScalar(0.5);
      car.bone.quaternion.copy(facing(car.way, car.roof, own, top));
      car.front.bone.quaternion.copy(ahead.quaternion);
      car.front.bone.position
        .copy(car.front.from)
        .applyQuaternion(ahead.quaternion)
        .add(ahead.position);
      const [middle, lean] = [way.clone().add(own), roof.clone().add(top)];
      car.waist.bone.position.copy(front);
      car.waist.bone.quaternion.copy(facing(car.waist.way, car.waist.roof, middle, lean));
      [ahead, way, roof] = [car.bone, own, top];
    });
  }
}
