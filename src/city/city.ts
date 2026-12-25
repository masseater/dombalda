import {
  abs,
  float,
  floor,
  fract,
  hash,
  instanceIndex,
  mix,
  normalWorld,
  positionWorld,
  smoothstep,
  step,
  vec3,
} from "three/tsl";
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three/webgpu";
import type { Node, Object3D, WebGPURenderer } from "three/webgpu";
import type { Effects } from "#/effects/index.ts";
import { AVENUE, LOTS, RAIL } from "#/rules/index.ts";
import type { HourLook } from "#/sky/index.ts";

function facade(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ roughness: 0.82 });
  const side = step(0.5, abs(normalWorld.y).oneMinus());
  const across = mix(positionWorld.x, positionWorld.z, step(0.5, abs(normalWorld.x)));
  const own = hash(instanceIndex) as unknown as Node<"float">;
  const bay = mix(float(2.6), float(4.2), hash(instanceIndex.add(77)));
  const u = fract(across.div(bay));
  const v = fract(positionWorld.y.div(3.5));
  const pane = smoothstep(0.1, 0.13, u)
    .mul(smoothstep(0.9, 0.87, u))
    .mul(smoothstep(0.26, 0.29, v))
    .mul(smoothstep(0.88, 0.85, v))
    .mul(side)
    .mul(step(4.5, positionWorld.y));
  const spot = floor(across.div(bay)).add(floor(positionWorld.y.div(3.5)).mul(131));
  const shade = hash(spot.add(own.mul(977)));
  const wall = mix(vec3(0.62, 0.6, 0.56), vec3(0.8, 0.78, 0.73), own);
  const tint = mix(wall, vec3(0.55, 0.42, 0.34), step(0.8, hash(instanceIndex.add(31))));
  m.colorNode = mix(tint, mix(vec3(0.04, 0.06, 0.08), vec3(0.2, 0.24, 0.27), shade), pane);
  m.roughnessNode = mix(float(0.85), float(0.12), pane);
  return m;
}

function street(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ roughness: 0.92 });
  const { x, z } = positionWorld;
  const lane = smoothstep(0.35, 0.25, abs(abs(z).sub(8))).mul(step(0.45, fract(x.div(14))));
  const kerb = step(AVENUE - 7, abs(z)).mul(step(abs(z), AVENUE + 1));
  const mid = smoothstep(0.3, 0.2, abs(abs(z).sub(0.5)));
  m.colorNode = mix(
    mix(vec3(0.16, 0.165, 0.175), vec3(0.5, 0.49, 0.46), kerb),
    vec3(0.85, 0.85, 0.82),
    lane.add(mid).min(1),
  );
  return m;
}

function between(eye: Vector3, subject: Vector3, lot: (typeof LOTS)[number], wide: number) {
  const [w, d] = [lot.w / 2 + wide * 0.5, lot.d / 2 + wide * 0.5];
  for (let n = 0; n < 12; n++) {
    const t = n / 13;
    const x = eye.x + (subject.x - eye.x) * t;
    const y = eye.y + (subject.y - eye.y) * t;
    const z = eye.z + (subject.z - eye.z) * t;
    if (Math.abs(x - lot.x) < w && Math.abs(z - lot.z) < d && y < lot.h + 4) return true;
  }
  return false;
}

const put = new Matrix4();
const none = new Matrix4().makeScale(0, 0, 0);

export class City {
  readonly object: Object3D = new Group();
  readonly #blocks: InstancedMesh;
  readonly #effects: Effects;
  readonly #left = new Uint8Array(LOTS.length);
  readonly #hidden = new Set<number>();

  private constructor(effects: Effects) {
    this.#effects = effects;
    this.#blocks = new InstancedMesh(new BoxGeometry(1, 1, 1), facade(), LOTS.length);
    this.#blocks.castShadow = this.#blocks.receiveShadow = true;
    const ground = new Mesh(new PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), street());
    ground.receiveShadow = true;
    this.object.add(this.#blocks, ground);
    this.sync(new Uint8Array(LOTS.length).fill(255));
  }

  static async open(_renderer: WebGPURenderer, _look: HourLook, effects: Effects): Promise<City> {
    return await Promise.resolve(new City(effects));
  }

  sync(town: Uint8Array): void {
    this.#left.set(town);
    this.#hidden.clear();
    for (const lot of LOTS) this.#stand(lot.id, this.#shareOf(lot.id));
    this.#blocks.instanceMatrix.needsUpdate = true;
  }

  #shareOf(id: number): number {
    return this.#left[id]! > 0 ? 1 : 0.06;
  }

  #stand(id: number, share: number): void {
    const lot = LOTS[id]!;
    if (share <= 0) {
      this.#blocks.setMatrixAt(id, none);
      return;
    }
    const lift = lot.kind === "rail" ? RAIL.high - 2 : 0;
    const high = (lot.kind === "rail" ? 2 : lot.h) * share;
    put.compose(
      new Vector3(lot.x, (share === 1 ? lift : 0) + high / 2, lot.z),
      new Quaternion(),
      new Vector3(lot.w, high, lot.d),
    );
    this.#blocks.setMatrixAt(id, put);
  }

  crack(_lot: number, x: number, z: number, _face: number, power: number): void {
    this.#effects.puff({ x, y: 12, z, size: 6 + power * 0.03 });
  }

  crumble(lot: number, _face: number, _power: number): void {
    const at = LOTS[lot]!;
    this.#left[lot] = 0;
    this.#stand(lot, 0.06);
    this.#blocks.instanceMatrix.needsUpdate = true;
    this.#effects.puff({ x: at.x, y: at.h * 0.3, z: at.z, size: Math.max(at.w, at.d) });
  }

  clear(eye: Vector3, subject: Vector3, wide: number): void {
    for (const lot of LOTS) {
      const blocks = lot.kind !== "rail" && between(eye, subject, lot, wide);
      if (blocks === this.#hidden.has(lot.id)) continue;
      if (blocks) this.#hidden.add(lot.id);
      else this.#hidden.delete(lot.id);
      this.#stand(lot.id, blocks ? 0.06 : this.#shareOf(lot.id));
      this.#blocks.instanceMatrix.needsUpdate = true;
    }
  }

  step(_secs: number, _eye: Vector3): void {}
}
