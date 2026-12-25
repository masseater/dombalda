import {
  attribute,
  cameraViewMatrix,
  dot,
  Fn,
  int,
  ivec2,
  normalLocal,
  OnObjectUpdate,
  positionLocal,
  positionWorld,
  texture,
  varyingProperty,
  vec3,
  vec4,
} from "three/tsl";
import { DataTexture, FloatType, Matrix4, Mesh, RGBAFormat, Sphere, Vector3 } from "three/webgpu";
import type { Bone, BufferGeometry, Material, Node, NodeMaterial } from "three/webgpu";
import { f1, f3, f4 } from "#/render/index.ts";
import type { F1, F3, F4 } from "#/render/index.ts";
import type { Depot } from "./depot.ts";

const TURNS = 3;
const ROWS = TURNS + 1;
const BLANK = new DataTexture(new Float32Array(ROWS * 4), ROWS, 1, RGBAFormat, FloatType);
const into = new Matrix4();

export const shine = f1(varyingProperty("float", "vShine"));

export class Joints {
  readonly bones: readonly Bone[];
  readonly rest: readonly Matrix4[];
  readonly shines: Float32Array;
  readonly sheet: DataTexture;
  whole = 1;
  readonly #depot: () => Depot;
  readonly #skins: Matrix4[];
  readonly #rows: Float32Array;
  #frame = -1;

  constructor(bones: readonly Bone[], rest: readonly Matrix4[], depot: () => Depot) {
    this.bones = bones;
    this.rest = rest;
    this.#depot = depot;
    this.#skins = bones.map(() => new Matrix4());
    this.shines = new Float32Array(bones.length).fill(1);
    this.#rows = new Float32Array(bones.length * ROWS * 4);
    this.sheet = new DataTexture(this.#rows, bones.length * ROWS, 1, RGBAFormat, FloatType);
  }

  pose(frame: number, root: Matrix4): void {
    if (frame === this.#frame) return;
    this.#frame = frame;
    into.copy(root).invert();
    this.#skins.forEach((skin, i) => {
      skin.multiplyMatrices(into, this.bones[i]!.matrixWorld).multiply(this.rest[i]!);
    });
    if (this.whole < 1) this.#depot().scatter(this.#skins, this.whole);
    this.#skins.forEach(({ elements }, i) => {
      for (let r = 0; r < TURNS; r++)
        for (let c = 0; c < 4; c++) this.#rows[(i * ROWS + r) * 4 + c] = elements[c * 4 + r]!;
      this.#rows[(i * ROWS + TURNS) * 4] = this.shines[i]!;
    });
    this.sheet.needsUpdate = true;
  }
}

export class Jointed extends Mesh {
  readonly joints: Joints;

  constructor(shape: BufferGeometry, material: Material, joints: Joints, wide: number) {
    super(shape, material);
    this.joints = joints;
    this.boundingSphere = new Sphere(new Vector3(0, wide * 0.3, 0), wide);
  }

  declare boundingSphere: Sphere;
}

export function joint<M extends NodeMaterial>(material: M): M {
  material.positionNode = Fn(() => {
    const sheet = texture(BLANK);
    OnObjectUpdate(({ object, frameId }) => {
      const { joints, matrixWorld } = object as Jointed;
      joints.pose(frameId, matrixWorld);
      sheet.value = joints.sheet;
    });
    const at = int(attribute("aBone", "uint") as unknown as F1)
      .mul(ROWS)
      .toConst();
    const rows = Array.from({ length: ROWS }, (_, r) =>
      f4((sheet.load(ivec2(at.add(r), 0)) as unknown as F4).toConst()),
    );
    const [x, y, z, lit] = rows as [F4, F4, F4, F4];
    const by = (v: F4): F3 => f3(vec3(dot(x, v), dot(y, v), dot(z, v)));
    shine.assign(lit.x);
    normalLocal.assign(by(f4(vec4(normalLocal, 0))));
    return by(f4(vec4(positionLocal, 1)));
  })() as unknown as Node<"vec3">;
  material.setupPositionView = () =>
    cameraViewMatrix.mul(vec4(positionWorld, 1)).xyz as unknown as Node<"vec3">;
  return material;
}
