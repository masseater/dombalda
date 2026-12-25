import {
  Color,
  DynamicDrawUsage,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  Quaternion,
  Vector3,
} from "three/webgpu";
import type { Dice } from "#/rules/index.ts";
import { Y } from "./jointed.ts";
import { HEAVY } from "./truss.ts";

export type Matter = "earth" | "slurry";

interface Clod {
  at: Vector3;
  go: Vector3;
  axis: Vector3;
  spin: number;
  turn: Quaternion;
  size: number;
  due: number;
  hit: boolean;
  flat: boolean;
  left: number;
  matter: Matter;
}

const TINT: Record<Matter, readonly [number, number]> = {
  earth: [0x4b3220, 0x866443],
  slurry: [0x74736c, 0xa3a299],
};
const LASTS: Record<Matter, number> = { earth: 2.6, slurry: 3.2 };

function lumpy(): IcosahedronGeometry {
  const shape = new IcosahedronGeometry(1, 1);
  const at = shape.getAttribute("position");
  for (let n = 0; n < at.count; n++) {
    const [x, y, z] = [at.getX(n), at.getY(n), at.getZ(n)];
    const by = 1 + 0.2 * Math.sin(x * 5.1 + y * 3.7) + 0.16 * Math.sin(z * 6.3 - y * 4.1);
    at.setXYZ(n, x * by, y * by * 0.86, z * by);
  }
  shape.computeVertexNormals();
  return rounded(shape);
}

function rounded(shape: IcosahedronGeometry): IcosahedronGeometry {
  const [at, normal] = [shape.getAttribute("position"), shape.getAttribute("normal")];
  const sums = new Map<string, Vector3>();
  const sum = (n: number) => {
    const key = [at.getX(n), at.getY(n), at.getZ(n)].map((each) => each.toFixed(3)).join();
    const own = sums.get(key) ?? new Vector3();
    sums.set(key, own);
    return own;
  };
  for (let n = 0; n < at.count; n++)
    sum(n).add(new Vector3(normal.getX(n), normal.getY(n), normal.getZ(n)));
  for (let n = 0; n < at.count; n++) {
    const { x, y, z } = sum(n).normalize();
    normal.setXYZ(n, x, y, z);
  }
  return shape;
}

export class Muck {
  readonly mesh: InstancedMesh;
  readonly #clods: (Clod | undefined)[];
  readonly #dice: Dice;
  readonly #put = new Matrix4();
  readonly #size = new Vector3();
  readonly #spun = new Quaternion();
  readonly #tint = new Color();
  readonly #pale = new Color();
  #next = 0;

  constructor(most: number, dice: Dice) {
    this.#dice = dice;
    this.#clods = Array.from({ length: most }, () => undefined);
    const material = new MeshStandardNodeMaterial({ roughness: 0.86 });
    this.mesh = new InstancedMesh(lumpy(), material, most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    for (let n = 0; n < most; n++) this.mesh.setColorAt(n, this.#tint);
  }

  throw(from: Vector3, to: Vector3, secs: number, size: number, matter: Matter): void {
    const dice = this.#dice;
    const row = this.#next++ % this.#clods.length;
    const go = to.clone().sub(from).divideScalar(secs);
    go.y += (HEAVY * secs) / 2;
    const axis = new Vector3(dice.between(-1, 1), dice.between(-1, 1), dice.between(-1, 1));
    this.#clods[row] = {
      at: from.clone(),
      go,
      axis: axis.normalize(),
      spin: dice.between(3, 11),
      turn: new Quaternion(),
      size,
      due: secs,
      hit: false,
      flat: false,
      left: LASTS[matter] * dice.between(0.8, 1.1),
      matter,
    };
    const [dark, pale] = TINT[matter];
    this.#tint.set(dark).lerp(this.#pale.set(pale), dice.next());
    this.mesh.setColorAt(row, this.#tint);
    this.mesh.instanceColor!.needsUpdate = true;
    this.mesh.count = Math.min(this.#clods.length, this.#next);
  }

  step(secs: number): void {
    let live = false;
    this.#clods.forEach((clod, row) => {
      if (!clod) return;
      live = true;
      clod.left -= secs;
      if (!clod.flat) this.#fly(clod, secs);
      this.mesh.setMatrixAt(row, this.#shape(clod));
      if (clod.left <= 0) this.#clods[row] = undefined;
    });
    if (live) this.mesh.instanceMatrix.needsUpdate = true;
  }

  #fly(clod: Clod, secs: number): void {
    const { at, go, axis, spin, turn, size } = clod;
    go.y -= HEAVY * secs;
    at.addScaledVector(go, secs);
    clod.due -= secs;
    if (clod.due < 0 && !clod.hit) {
      clod.hit = true;
      go.set(go.x * -0.08, Math.min(go.y * 0.2, 1.5), go.z * -0.08);
    }
    turn.premultiply(this.#spun.setFromAxisAngle(axis, spin * secs));
    if (at.y > size * 0.3 || go.y > 0) return;
    at.y = 0.03;
    clod.flat = true;
    turn.setFromAxisAngle(Y, spin);
  }

  #shape({ at, turn, size, flat, left, matter }: Clod): Matrix4 {
    const fade = Math.min(1, Math.max(0, left) * 2.2) * size;
    if (flat) this.#size.set(1.5, matter === "slurry" ? 0.16 : 0.42, 1.3);
    else this.#size.set(1, 1, 1);
    return this.#put.compose(at, turn, this.#size.multiplyScalar(fade));
  }
}
