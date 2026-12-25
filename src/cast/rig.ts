import { Bone, Quaternion, Vector3 } from "three/webgpu";
import { bool, uniform } from "three/tsl";
import { mix } from "#/math.ts";
import { f1, lamps, marked, thinned } from "#/render/index.ts";
import type { Team } from "#/render/index.ts";
import { coat, DAYLIT } from "./coat.ts";
import type { Coat, TeamLivery } from "./coat.ts";
import { joint, Jointed, Joints, shine } from "./joint.ts";
import type { Model } from "./model.ts";

export const CASTERS = 1;

export interface Place {
  at: Vector3;
  turn: Quaternion;
}

export interface Mark {
  bone: string;
  at: Vector3;
}

export class Rig {
  readonly object: Jointed;
  readonly coat: Coat;
  readonly team: Team;
  readonly veil: { value: number };
  readonly bones: Record<string, Bone> = {};
  readonly #home: Vector3[];
  readonly #model: Model;
  readonly #list: Bone[];
  readonly #caster: Jointed;
  readonly #joints: Joints;
  readonly #loose = uniform(0);
  readonly #hop = new Vector3();
  readonly #kin = new Map<string, number[]>();

  constructor(model: Model, livery: TeamLivery) {
    const { head, levels, decals, wide, depot } = model;
    this.#model = model;
    this.team = livery.team;
    this.coat = coat(decals, head.wear, livery, {
      backlit: true,
      lit: head.lit ?? false,
      power: shine,
    });
    const veil = uniform(0);
    this.veil = veil as unknown as { value: number };
    this.coat.material.mrtNode = marked(livery.team, f1(f1(veil).add(this.#loose)));
    this.coat.material.maskNode = thinned(f1(veil));
    this.coat.material.maskShadowNode = bool(true);
    this.#home = head.joints.map(({ at, parent }) => {
      const from = parent < 0 ? [0, 0, 0] : head.joints[parent]!.at;
      return new Vector3(at[0] - from[0]!, at[1] - from[1]!, at[2] - from[2]!);
    });
    this.#list = head.joints.map(({ name }, i) => {
      const bone = new Bone();
      bone.name = name;
      bone.position.copy(this.#home[i]!);
      this.bones[name] = bone;
      return bone;
    });
    head.joints.forEach(({ parent }, i) => {
      if (parent >= 0) this.#list[parent]!.add(this.#list[i]!);
    });
    const [root] = this.#list as [Bone];
    root.updateMatrixWorld(true);
    const rest = this.#list.map((bone) => bone.matrixWorld.clone().invert());
    const joints = new Joints(this.#list, rest, depot);
    this.#joints = joints;
    this.object = new Jointed(levels[0]!, joint(this.coat.material), joints, wide);
    this.object.receiveShadow = true;
    this.#caster = new Jointed(levels.at(-1)!, this.coat.material, joints, wide);
    this.#caster.castShadow = true;
    this.#caster.layers.set(CASTERS);
    this.object.add(root, this.#caster);
  }

  spread(wide: number): void {
    for (const each of [this.object, this.#caster]) each.boundingSphere.radius = wide;
  }

  detail(level: number): void {
    const { levels } = this.#model;
    this.object.geometry = levels[Math.min(level, levels.length - 1)]!;
  }

  shine(name: string, share: number, surge = 0): void {
    const power = share * (1 + surge / mix(DAYLIT, 1, lamps.value));
    for (const i of this.#kinOf(name)) this.#joints.shines[i] = power;
  }

  #kinOf(name: string): number[] {
    const old = this.#kin.get(name);
    if (old) return old;
    const kin: number[] = [];
    this.bones[name]!.traverse((bone) => kin.push(this.#list.indexOf(bone as Bone)));
    this.#kin.set(name, kin);
    return kin;
  }

  rest(): void {
    this.#list.forEach((bone, i) => {
      bone.position.copy(this.#home[i]!);
      bone.quaternion.identity();
      bone.scale.setScalar(1);
    });
  }

  gather(share: number): Vector3[] {
    const was = this.#joints.whole;
    this.#joints.whole = share;
    this.#loose.value = share < 1 ? 1 : 0;
    return share > was ? this.#model.depot().arrivals(was, share) : [];
  }

  get stages(): readonly (readonly number[])[] {
    return this.#model.head.stages;
  }

  grow(at: number, share: number): void {
    for (const bone of this.stages[at] ?? [])
      this.#list[bone]!.scale.multiplyScalar(Math.max(0.0001, share));
  }

  place(name: string): Place {
    const place = { at: new Vector3(), turn: new Quaternion() };
    const bone = this.bones[name];
    if (bone) this.#onto(bone, place);
    return place;
  }

  #onto(bone: Bone, place: Place): void {
    if (bone.parent instanceof Bone) this.#onto(bone.parent, place);
    place.at.add(this.#hop.copy(bone.position).applyQuaternion(place.turn));
    place.turn.multiply(bone.quaternion);
  }

  mark(name: string): Mark {
    const { spots, joints } = this.#model.head;
    const spot = spots[name];
    if (!spot) throw new Error(`印 ${name} がない`);
    return { bone: joints[spot.bone]!.name, at: new Vector3(...spot.at) };
  }

  spot(name: string, into: Vector3): Vector3 {
    const { spots, joints } = this.#model.head;
    const spot = spots[name];
    if (!spot) throw new Error(`印 ${name} がない`);
    return into.set(...spot.at).applyMatrix4(this.bones[joints[spot.bone]!.name]!.matrixWorld);
  }

  dispose(): void {
    this.coat.material.dispose();
  }
}
