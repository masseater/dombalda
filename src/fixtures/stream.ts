import {
  attribute,
  cos,
  cross,
  Fn,
  mix,
  normalize,
  normalLocal,
  positionLocal,
  sin,
  smoothstep,
  vec3,
} from "three/tsl";
import {
  BufferAttribute,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
} from "three/webgpu";
import type { Node, Vector3 } from "three/webgpu";
import { f1, f3, f4 } from "#/render/index.ts";
import { HEAVY } from "./truss.ts";

const RINGS = 26;
const SIDES = 7;
const THICK = 0.17;

function tube(): InstancedBufferGeometry {
  const shape = new InstancedBufferGeometry();
  const spots = Array.from({ length: (RINGS + 1) * (SIDES + 1) }, (_, n) => [
    (n % (SIDES + 1)) / SIDES,
    Math.floor(n / (SIDES + 1)) / RINGS,
    0,
  ]).flat();
  const faces = Array.from({ length: RINGS * SIDES }, (_, n) => {
    const at = Math.floor(n / SIDES) * (SIDES + 1) + (n % SIDES);
    const next = at + SIDES + 1;
    return [at, next, at + 1, at + 1, next, next + 1];
  }).flat();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(spots), 3));
  shape.setAttribute("normal", new BufferAttribute(new Float32Array(spots.length), 3));
  shape.setIndex(faces);
  shape.instanceCount = 0;
  return shape;
}

export class Stream {
  readonly mesh: Mesh;
  readonly #shape = tube();
  readonly #from: InstancedBufferAttribute;
  readonly #go: InstancedBufferAttribute;
  readonly #most: number;
  #count = 0;

  constructor(most: number) {
    this.#most = most;
    const row = (name: string) => {
      const list = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
      list.setUsage(DynamicDrawUsage);
      this.#shape.setAttribute(name, list);
      return list;
    };
    this.#from = row("aFrom");
    this.#go = row("aGo");
    const material = new MeshStandardNodeMaterial({ roughness: 0.42 });
    material.color = new Color(0x8a8980);
    const [from, go] = [f4(attribute("aFrom", "vec4")), f4(attribute("aGo", "vec4"))];
    material.positionNode = Fn(() => {
      const along = f1(positionLocal.y);
      const turn = f1(positionLocal.x.mul(Math.PI * 2));
      const since = f1(mix(from.w, go.w, along).toConst());
      const drop = vec3(0, -HEAVY, 0);
      const spot = f3(from.xyz.add(go.xyz.mul(since)).add(drop.mul(since.mul(since).mul(0.5))));
      const way = f3(normalize(go.xyz.add(drop.mul(since))).toConst());
      const aside = f3(normalize(cross(way, vec3(0, 1, 0))).toConst());
      const above = f3(cross(aside, way));
      const out = f3(
        aside
          .mul(cos(turn))
          .add(above.mul(sin(turn)))
          .toVar(),
      );
      const born = f1(since.sub(go.w).toConst());
      const lumps = sin(born.mul(47))
        .mul(0.26)
        .add(sin(born.mul(83).add(turn)).mul(0.3))
        .add(sin(born.mul(139).sub(turn.mul(2))).mul(0.24));
      const ends = smoothstep(0, 0.03, along).mul(smoothstep(1, 0.9, along));
      const wide = f1(lumps.add(1).add(since.mul(1.5)).mul(ends).mul(THICK));
      normalLocal.assign(out);
      return spot.add(out.mul(wide));
    })() as unknown as Node<"vec3">;
    this.mesh = new Mesh(this.#shape, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.visible = false;
  }

  pour(from: Vector3, to: Vector3, secs: number, tail: number, head: number): void {
    if (this.#count >= this.#most || head <= tail) return;
    const at = this.#count++ * 4;
    this.#from.array.set([from.x, from.y, from.z, tail], at);
    const [x, z] = [(to.x - from.x) / secs, (to.z - from.z) / secs];
    this.#go.array.set([x, (to.y - from.y) / secs + (HEAVY * secs) / 2, z, head], at);
  }

  step(): void {
    this.mesh.visible = this.#count > 0;
    this.#shape.instanceCount = this.#count;
    this.#from.needsUpdate = this.#go.needsUpdate = true;
    this.#count = 0;
  }
}
