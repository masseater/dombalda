import type { Kit } from "./kit.ts";
import { Piece } from "./piece.ts";
import type { V3 } from "./piece.ts";
import type { Shading } from "./shade.ts";

export interface Joint {
  name: string;
  parent: string | null;
  at: V3;
}

export class Blueprint {
  readonly id: string;
  readonly kit: Kit;
  readonly joints: Joint[] = [];
  readonly spots: Record<string, { bone: string; at: V3 }> = {};
  readonly stages: string[][] = [];
  readonly body = new Piece();
  wear = 0.5;
  shading: Partial<Shading> = {};
  hollow = false;

  constructor(id: string, kit: Kit) {
    this.id = id;
    this.kit = kit;
    this.joint("root", null, [0, 0, 0]);
  }

  joint(name: string, parent: string | null, at: V3): this {
    if (this.joints.some((each) => each.name === name)) throw new Error(`関節 ${name} が 2 つある`);
    if (parent !== null) this.#index(parent);
    this.joints.push({ name, parent, at });
    return this;
  }

  pair(name: string, parent: string, [x, y, z]: V3): this {
    const own = (side: string) => (this.joints.some((j) => j.name === parent + side) ? side : "");
    this.joint(name + "R", parent + own("R"), [x, y, z]);
    return this.joint(name + "L", parent + own("L"), [x, y, -z]);
  }

  #index(name: string): number {
    const at = this.joints.findIndex((each) => each.name === name);
    if (at < 0) throw new Error(`関節 ${name} がない`);
    return at;
  }

  put(bone: string, ...pieces: (Piece | null | false | undefined)[]): this {
    const at = this.#index(bone);
    const [x, y, z] = this.joints[at]!.at;
    for (const piece of pieces) {
      if (!piece) continue;
      const own = piece.copy().at(x, y, z);
      own.bone.fill(at);
      this.body.add(own);
    }
    return this;
  }

  both(bone: string, ...pieces: (Piece | null | false | undefined)[]): this {
    this.put(bone + "R", ...pieces);
    return this.put(bone + "L", ...pieces.map((piece) => piece && piece.copy().flip("z")));
  }

  spot(name: string, bone: string, at: V3): this {
    this.#index(bone);
    this.spots[name] = { bone, at };
    return this;
  }

  stage(...bones: string[]): this {
    bones.forEach((bone) => this.#index(bone));
    this.stages.push(bones);
    return this;
  }
}

export type Draft = (kit: Kit) => Blueprint;
