import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  Quaternion,
  Vector3,
} from "three/webgpu";
import type { Object3D } from "three/webgpu";
import { openView } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import type { MobState, PostState, Side } from "#/rules/index.ts";
import { Grid } from "./grid.ts";

const MOST = 128;

const paint = (color: number) =>
  new MeshStandardNodeMaterial({ color: new Color(color), roughness: 0.55 });

export class Fixtures {
  readonly object: Object3D = new Group();
  readonly #grid: Grid;
  readonly #mobs: readonly InstancedMesh[];
  readonly #effects: Effects;
  readonly #own: Side;

  private constructor(grid: Grid, effects: Effects, own: Side) {
    this.#grid = grid;
    this.#effects = effects;
    this.#own = own;
    this.#mobs = [0x2f6f8c, 0xb0452f].map((color) => {
      const mesh = new InstancedMesh(new BoxGeometry(9.5, 4.6, 4.4), paint(color), MOST);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.object.add(mesh);
      return mesh;
    });
    this.object.add(...grid.objects);
  }

  static async open(effects: Effects, own: Side): Promise<Fixtures> {
    return new Fixtures(await Grid.open(effects, own), effects, own);
  }

  posts(states: readonly PostState[]): void {
    this.#grid.posts(states);
  }

  topple(post: number, face: number): void {
    this.#grid.topple(post, face);
  }

  top(post: number, into: Vector3): Vector3 {
    return this.#grid.top(post, into);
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

  tread(x: number, z: number, radius: number): void {
    this.#grid.tear(x, z, radius, radius * 2.6);
  }

  clear(eye: Vector3, subject: Vector3, wide: number): void {
    openView(eye, subject, wide);
  }

  step(secs: number, eye: Vector3): void {
    this.#grid.step(secs, eye);
  }
}
