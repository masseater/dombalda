import {
  attribute,
  float,
  mix,
  normalLocal,
  positionGeometry,
  smoothstep,
  step,
  texture,
  vec2,
  vec3,
} from "three/tsl";
import {
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  Quaternion,
  Vector3,
} from "three/webgpu";
import type { BufferGeometry, Material, Object3D } from "three/webgpu";
import { f1, f3, f4, grainTexture, lin, type V } from "#/render/index.ts";
import { Dice } from "./dice.ts";
import { FACED, STEEL, box, broken, chipped, geometryOf, rod } from "./solid.ts";

export const CHUNK = { lump: 0, slab: 1, post: 2, crumb: 3, pane: 4 } as const;
export type Chunk = (typeof CHUNK)[keyof typeof CHUNK];

interface Loose {
  kind: Chunk;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: V;
  turn: Quaternion;
  spin: Vector3;
  age: number;
  stay: number;
  tint: V;
  grain: number;
  rest: boolean;
  dusty: number;
}

export type Landed = (x: number, z: number, size: number, speed: number) => void;

const GRAVITY = 9.8;
const SINK = 1.4;
const SHARES = [0.2, 0.16, 0.1, 0.34, 0.2] as const;

export const FACINGS: readonly V[] = [
  lin(0xd8d2c4),
  lin(0xb9b4a8),
  lin(0xa9795c),
  lin(0xe6e3da),
  lin(0x8d8f8c),
  lin(0xc7b89c),
];

const rebar = (from: V, way: V, bend: V): V[] =>
  [0, 0.4, 0.75, 1].map((t): V => [
    from[0] + way[0] * t + bend[0] * t * t,
    from[1] + way[1] * t + bend[1] * t * t,
    from[2] + way[2] * t + bend[2] * t * t,
  ]);

function shapes(dice: Dice): BufferGeometry[] {
  const lump = chipped(box([0.9, 0.7, 0.8], [0]), 9, 0.42, dice);
  const slab = [
    ...broken(
      broken(chipped(box([1.3, 0.16, 1], [0, 1]), 3, 0.3, dice), [1, 0.25, 0.7], 0.95),
      [-1, -0.2, 0.55],
      0.98,
    ),
    ...[-0.5, -0.12, 0.3].flatMap((z, n) =>
      rod(rebar([0.7, 0, z], [0.75 + n * 0.13, 0.05, 0.05], [0, 0.34 - n * 0.3, 0.12]), 0.022),
    ),
    ...[-0.35, 0.2].flatMap((z) => rod(rebar([-0.7, 0, z], [-0.6, 0, 0.06], [0, -0.28, 0]), 0.022)),
  ];
  const post = [
    ...broken(
      broken(chipped(box([1.5, 0.3, 0.3], [0, 1, 4, 5]), 2, 0.12, dice), [1, 0.35, 0.2], 1.15),
      [-1, 0.4, -0.25],
      1.05,
    ),
    ...([-1, 1] as const).flatMap((y) =>
      ([-1, 1] as const).flatMap((z) =>
        rod(
          rebar([0.9, y * 0.2, z * 0.2], [0.85, y * 0.08, z * 0.06], [0, 0.18 * y, 0.2 * z]),
          0.026,
        ),
      ),
    ),
  ];
  const crumb = chipped(box([0.8, 0.6, 0.7]), 4, 0.5, dice);
  const pane = broken(broken(box([1, 0.012, 0.8]), [1, 0, 0.5], 0.55), [-0.6, 0, 1], 0.5);
  return [lump, slab, post, crumb, pane].map(geometryOf);
}

function concrete(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const own = f4(attribute("own", "vec4"));
  const skin = f1(attribute("skin", "float"));
  const p = positionGeometry;
  const n = normalLocal.abs();
  const flat = vec2(
    mix(p.x, p.z, step(0.6, n.x)).mul(0.23).add(own.w),
    mix(p.y, p.z, step(0.6, n.y)).mul(0.23).add(own.w.mul(2.7)),
  );
  const grain = f4(texture(grainTexture(), flat));
  const stone = f1(smoothstep(0.52, 0.6, grain.y));
  const raw = f3(
    mix(vec3(0.44, 0.42, 0.385), vec3(0.62, 0.6, 0.56), grain.x).mul(
      mix(float(1), float(0.66), stone),
    ),
  );
  const faced = f3(own.xyz.mul(mix(float(0.72), float(1.05), grain.w)));
  const rust = f3(mix(vec3(0.07, 0.045, 0.034), vec3(0.2, 0.09, 0.045), grain.w));
  const color = mix(mix(raw, faced, step(FACED - 0.5, skin)), rust, step(STEEL - 0.5, skin));
  m.colorNode = color;
  m.roughnessNode = mix(float(0.94), float(0.6), step(STEEL - 0.5, skin));
  return m;
}

function glass(): MeshStandardNodeMaterial {
  return new MeshStandardNodeMaterial({
    color: 0x9fb4b0,
    roughness: 0.06,
    metalness: 0.85,
    side: DoubleSide,
  });
}

export class Chunks {
  readonly meshes: readonly InstancedMesh[];
  readonly #own: readonly InstancedBufferAttribute[];
  readonly #limits: readonly number[];
  readonly #list: Loose[] = [];
  readonly #dice: Dice;
  readonly #matrix = new Matrix4();
  readonly #at = new Vector3();
  readonly #size = new Vector3();
  readonly #spun = new Quaternion();

  constructor(limit: number, dice: Dice) {
    this.#dice = dice;
    this.#limits = SHARES.map((share) => Math.ceil(limit * share));
    const [stone, pane]: Material[] = [concrete(), glass()];
    const own: InstancedBufferAttribute[] = [];
    this.meshes = shapes(new Dice(4711)).map((shape, kind) => {
      const most = this.#limits[kind]!;
      const tone = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
      tone.setUsage(DynamicDrawUsage);
      shape.setAttribute("own", tone);
      own.push(tone);
      const mesh = new InstancedMesh(shape, kind === CHUNK.pane ? pane : stone, most);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.castShadow = kind < CHUNK.crumb;
      return mesh;
    });
    this.#own = own;
  }

  get objects(): readonly Object3D[] {
    return this.meshes;
  }

  add(kind: Chunk, at: V, way: V, size: number, stay: number, dusty = 0): void {
    const dice = this.#dice;
    const same = this.#list.filter((each) => each.kind === kind);
    if (same.length >= this.#limits[kind]!) this.#list.splice(this.#list.indexOf(same[0]!), 1);
    const quick = 5.5 / Math.sqrt(Math.max(0.35, size));
    this.#list.push({
      kind,
      x: at[0],
      y: at[1],
      z: at[2],
      vx: way[0],
      vy: way[1],
      vz: way[2],
      size: [
        size * dice.roll(0.75, 1.3),
        size * dice.roll(0.75, 1.25),
        size * dice.roll(0.75, 1.3),
      ],
      turn: new Quaternion().setFromAxisAngle(new Vector3(...dice.way()), dice.roll(0, 6.28)),
      spin: new Vector3(...dice.way()).multiplyScalar(dice.roll(0.3, 1) * quick),
      age: 0,
      stay,
      tint: dice.pick(FACINGS),
      grain: dice.roll(),
      rest: false,
      dusty,
    });
  }

  step(secs: number, landed: Landed, trail: (chunk: Readonly<Loose>) => void): void {
    let kept = 0;
    for (const s of this.#list) {
      s.age += secs;
      if (s.age > s.stay + SINK) continue;
      this.#list[kept++] = s;
      if (s.rest) continue;
      if (s.dusty > 0) trail(s);
      this.#fly(s, secs, landed);
    }
    this.#list.length = kept;
  }

  #fly(s: Loose, secs: number, landed: Landed): void {
    const big = Math.max(...s.size);
    const drag = s.kind === CHUNK.pane ? 0.7 : 0.12 / Math.max(0.25, big);
    const keep = Math.exp(-drag * secs);
    s.vx *= keep;
    s.vy = s.vy * keep - GRAVITY * secs;
    s.vz *= keep;
    s.x += s.vx * secs;
    s.y += s.vy * secs;
    s.z += s.vz * secs;
    const turning = s.spin.length();
    if (turning > 0.01) {
      this.#at.copy(s.spin).divideScalar(turning);
      s.turn.premultiply(this.#spun.setFromAxisAngle(this.#at, turning * secs));
    }
    const low = s.kind === CHUNK.pane ? 0.05 : s.size[1] * 0.34;
    if (s.y > low || s.vy > 0) return;
    s.y = low;
    const speed = -s.vy;
    if (speed > 5) landed(s.x, s.z, big, speed);
    if (speed < 2.4 || s.kind === CHUNK.pane) {
      s.rest = true;
      if (s.kind === CHUNK.slab || s.kind === CHUNK.pane) this.#lie(s);
      return;
    }
    s.vy = speed * this.#dice.roll(0.18, 0.34);
    s.vx = s.vx * 0.62 + this.#dice.roll(-1, 1) * speed * 0.12;
    s.vz = s.vz * 0.62 + this.#dice.roll(-1, 1) * speed * 0.12;
    s.spin.set(s.vz / big, s.spin.y * 0.4, -s.vx / big);
  }

  #lie(s: Loose): void {
    const up = this.#at.set(0, 1, 0).applyQuaternion(s.turn);
    const flat = new Vector3(this.#dice.roll(-0.12, 0.12), up.y < 0 ? -1 : 1, 0.06).normalize();
    s.turn.premultiply(this.#spun.setFromUnitVectors(up, flat));
  }

  write(): void {
    const counts = this.meshes.map(() => 0);
    for (const s of this.#list) {
      const n = counts[s.kind]!++;
      const gone = Math.max(0, s.age - s.stay) / SINK;
      this.#at.set(s.x, s.y - gone * gone * s.size[1] * 2.2, s.z);
      this.#matrix.compose(this.#at, s.turn, this.#size.set(...s.size));
      this.meshes[s.kind]!.setMatrixAt(n, this.#matrix);
      this.#own[s.kind]!.setXYZW(n, s.tint[0], s.tint[1], s.tint[2], s.grain);
    }
    this.meshes.forEach((mesh, kind) => {
      mesh.count = counts[kind]!;
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) return;
      mesh.instanceMatrix.needsUpdate = true;
      this.#own[kind]!.needsUpdate = true;
    });
  }

  clear(): void {
    this.#list.length = 0;
  }
}
