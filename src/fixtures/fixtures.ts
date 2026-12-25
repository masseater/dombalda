import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  Quaternion,
  Vector3,
} from "three/webgpu";
import type { Object3D } from "three/webgpu";
import type { Effects } from "#/effects/index.ts";
import { POST_BODY, POST_IDS, POSTS_AT } from "#/rules/index.ts";
import type { MobState, PostState, Side } from "#/rules/index.ts";
import type { HourLook } from "#/sky/index.ts";

const MOST = 128;

const paint = (color: number) =>
  new MeshStandardNodeMaterial({ color: new Color(color), roughness: 0.55 });

export class Fixtures {
  readonly object: Object3D = new Group();
  readonly #posts = new Map<number, Mesh>();
  readonly #mobs: readonly InstancedMesh[];
  readonly #effects: Effects;
  readonly #own: Side;

  private constructor(effects: Effects, own: Side) {
    this.#effects = effects;
    this.#own = own;
    this.#mobs = [0x2f6f8c, 0xb0452f].map((color) => {
      const mesh = new InstancedMesh(new BoxGeometry(9.5, 4.6, 4.4), paint(color), MOST);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.object.add(mesh);
      return mesh;
    });
    POSTS_AT.forEach(({ side, post, x, z }, n) => {
      const { high, radius } = POST_BODY[post];
      const mesh = new Mesh(
        new CylinderGeometry(radius * 0.12, radius, high, 4),
        paint(side === own ? 0x2f6f8c : 0xb0452f),
      );
      mesh.position.set(x, high / 2, z);
      mesh.castShadow = true;
      this.#posts.set(POST_IDS + n, mesh);
      this.object.add(mesh);
    });
  }

  static async open(effects: Effects, _look: HourLook, own: Side): Promise<Fixtures> {
    return await Promise.resolve(new Fixtures(effects, own));
  }

  posts(states: readonly PostState[]): void {
    for (const post of states) this.#posts.get(post.id)!.visible = post.hp > 0;
  }

  topple(post: number, face: number): void {
    const { x, z } = POSTS_AT[post - POST_IDS]!;
    this.#effects.puff({ x, y: 10, z, size: 40, driftX: Math.cos(face) * 8 });
  }

  top(post: number, into: Vector3): Vector3 {
    const { x, z, post: kind } = POSTS_AT[post - POST_IDS]!;
    return into.set(x, POST_BODY[kind].high * 0.92, z);
  }

  mobs(was: readonly MobState[], now: readonly MobState[], share: number): void {
    const counts = [0, 0];
    const at = new Matrix4();
    for (const mob of now) {
      const old = was.find((each) => each.id === mob.id) ?? mob;
      const team = mob.side === this.#own ? 0 : 1;
      at.compose(
        new Vector3(old.x + (mob.x - old.x) * share, 2.4, old.z + (mob.z - old.z) * share),
        new Quaternion(),
        new Vector3(1, 1, 1),
      );
      this.#mobs[team]!.setMatrixAt(counts[team]!++, at);
    }
    this.#mobs.forEach((mesh, team) => {
      mesh.count = counts[team]!;
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  wreck(_mob: number, x: number, z: number): void {
    this.#effects.fire({ x, y: 2, z, size: 5 });
  }

  tread(_x: number, _z: number, _radius: number): void {}

  step(_secs: number, _eye: Vector3): void {}
}
