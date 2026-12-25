import {
  attribute,
  float,
  floor,
  fract,
  mix,
  normalGeometry,
  positionGeometry,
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
import { f1, f2, f3, f4, grainTexture, gravelAt, lin, type V } from "#/render/index.ts";
import { Dice } from "./dice.ts";
import { FINE, SPANS, VARIED, goodsOf, painted, type Goods } from "./goods.ts";
import { farFrom, kept } from "./near.ts";
import {
  FACED,
  STEEL,
  broken,
  chipped,
  column,
  faced,
  geometryOf,
  plate,
  rock,
  rod,
} from "./solid.ts";
import type { Stand } from "./stand.ts";

export const CHUNK = { lump: 0, slab: 1, post: 2, crumb: 3, pane: 4, goods: 5 } as const;
export type Chunk = (typeof CHUNK)[keyof typeof CHUNK];

interface Loose {
  kind: Chunk;
  span: number;
  lead: Lead | null;
  whole: boolean;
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
  dusty: boolean;
}

export type Landed = (x: number, z: number, long: number, speed: number) => void;
export type Led = Pick<Loose, "x" | "y" | "z" | "vx" | "vy" | "vz" | "turn" | "age" | "stay">;
export type Lead = (body: Led, secs: number) => "held" | "rest" | "gone" | "freed";

export interface Hurled {
  kind: Chunk;
  goods?: Goods;
  at: V;
  way: V;
  long: number;
  stay: number;
  tint?: V | undefined;
  dusty?: boolean;
  shape?: V;
  lead?: Lead;
}

const GRAVITY = 19;
const SINK = 1.4;
const LARGEST = 0.045;
const SHARES = [0.13, 0.11, 0.07, 0.38, 0.15, 0.16] as const;
const LENGTHS = [2.2, 2.3, 2.6, 1.5, 1.4] as const;

export const FACINGS: readonly V[] = [
  lin(0xb4afa4),
  lin(0x9b978e),
  lin(0x86695a),
  lin(0xc3c0b7),
  lin(0x7b7d7a),
  lin(0xa79d8b),
];

const rebar = (from: V, way: V, bend: V): V[] =>
  [0, 0.4, 0.75, 1].map((t): V => [
    from[0] + way[0] * t + bend[0] * t * t,
    from[1] + way[1] * t + bend[1] * t * t,
    from[2] + way[2] * t + bend[2] * t * t,
  ]);

function shapes(dice: Dice): BufferGeometry[] {
  const lump = faced(
    broken(chipped(rock([1.15, 0.8, 0.95], 0.4, 1, dice), 4, 0.42, dice), [0.2, 1, 0.1], 0.4),
  );
  const slab = [
    ...plate([1.2, 0.15, 0.95], 13, 0.34, dice),
    ...[-0.5, -0.12, 0.3].flatMap((z, n) =>
      rod(rebar([0.7, 0, z], [0.75 + n * 0.13, 0.05, 0.05], [0, 0.34 - n * 0.3, 0.12]), 0.022),
    ),
    ...[-0.35, 0.2].flatMap((z) => rod(rebar([-0.7, 0, z], [-0.6, 0, 0.06], [0, -0.28, 0]), 0.022)),
  ];
  const post = [
    ...column([0.3, 0.3], [-1.25, -0.9, 0.8, 1.3], dice),
    ...([-1, 1] as const).flatMap((y) =>
      ([-1, 1] as const).flatMap((z) =>
        rod(
          rebar([0.9, y * 0.2, z * 0.2], [0.85, y * 0.08, z * 0.06], [0, 0.18 * y, 0.2 * z]),
          0.026,
        ),
      ),
    ),
  ];
  const crumb = rock([0.85, 0.6, 0.75], 0.42, 1, dice);
  const pane = plate([0.8, 0.01, 0.6], 5, 0.55, dice);
  return [...[lump, slab, post, crumb, pane].map(geometryOf), goodsOf(dice)];
}

function concrete(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const own = f4(attribute("own", "vec4"));
  const skin = f1(attribute("skin", "float"));
  const [scale, seed] = [f1(floor(own.w).div(FINE)), f1(fract(own.w))];
  const metres = f3(positionGeometry.mul(scale));
  const wall = f4(texture(grainTexture(), f2(vec2(metres.x, metres.z).mul(0.21).add(seed))));
  const [side, top] = [step(0.6, normalGeometry.x.abs()), step(0.6, normalGeometry.y.abs())];
  const flat = vec2(mix(metres.x, metres.z, side), mix(metres.y, metres.z, top));
  const raw = gravelAt(f2(flat.add(vec2(seed.mul(3.2), seed.mul(23.4)))));
  const painted = f3(own.xyz.mul(wall.w.mul(0.3).add(0.72)).mul(wall.y.mul(0.14).add(0.93)));
  const rust = f3(mix(vec3(0.07, 0.045, 0.034), vec3(0.2, 0.09, 0.045), wall.w));
  m.colorNode = mix(mix(raw, painted, step(FACED - 0.5, skin)), rust, step(STEEL - 0.5, skin));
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
    const stone = concrete();
    const skins: Material[] = [stone, stone, stone, stone, glass(), painted()];
    const own: InstancedBufferAttribute[] = [];
    this.meshes = shapes(new Dice(4711)).map((shape, kind) => {
      const most = this.#limits[kind]!;
      const tone = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
      tone.setUsage(DynamicDrawUsage);
      shape.setAttribute("own", tone);
      own.push(tone);
      const mesh = new InstancedMesh(shape, skins[kind], most);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.castShadow = kind !== CHUNK.crumb && kind !== CHUNK.pane;
      return mesh;
    });
    this.#own = own;
  }

  get objects(): readonly Object3D[] {
    return this.meshes;
  }

  add({ kind, goods = 0, at, way, long, stay, tint, dusty = false, shape, lead }: Hurled): void {
    const dice = this.#dice;
    const same = this.#list.filter((each) => each.kind === kind);
    if (same.length >= this.#limits[kind]!) this.#list.splice(this.#list.indexOf(same[0]!), 1);
    const whole = kind === CHUNK.goods;
    const span = whole ? SPANS[goods] : LENGTHS[kind];
    const size = long / span;
    const quick = 5.5 / Math.sqrt(Math.max(0.35, long / 2.2));
    const uneven = (low: number, high: number): number => size * (whole ? 1 : dice.roll(low, high));
    this.#list.push({
      kind,
      span,
      lead: lead ?? null,
      whole: !!lead,
      x: at[0],
      y: at[1],
      z: at[2],
      vx: way[0],
      vy: way[1],
      vz: way[2],
      size: shape ?? [uneven(0.75, 1.15), uneven(0.75, 1.25), uneven(0.75, 1.25)],
      turn: new Quaternion().setFromAxisAngle(new Vector3(...dice.way()), dice.roll(0, 6.28)),
      spin: new Vector3(...dice.way()).multiplyScalar(dice.roll(0.3, 1) * quick),
      age: 0,
      stay,
      tint: tint ?? dice.pick(FACINGS),
      grain: goods * VARIED + Math.round(size * FINE) + dice.roll(0.01, 0.98),
      rest: false,
      dusty,
    });
  }

  step(secs: number, landed: Landed, trail: (chunk: Readonly<Loose>) => void): void {
    let kept = 0;
    for (const s of this.#list) {
      s.age += secs;
      if (s.age > s.stay + SINK) continue;
      const led = s.rest ? null : s.lead?.(s, secs);
      if (led === "gone") continue;
      if (led === "rest") s.rest = true;
      if (led === "freed") s.lead = null;
      this.#list[kept++] = s;
      if (s.rest || s.lead) continue;
      if (s.dusty) trail(s);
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
    const low = s.kind === CHUNK.pane ? 0.05 : s.size[1] * (s.kind === CHUNK.goods ? 0.2 : 0.34);
    if (s.y > low || s.vy > 0) return;
    s.y = low;
    const speed = -s.vy;
    if (speed > 5) landed(s.x, s.z, big * s.span, speed);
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

  write(eye: Vector3, stand: Stand): void {
    const counts = this.meshes.map(() => 0);
    for (const s of this.#list) {
      const [far, big] = [farFrom(eye, s), Math.max(...s.size)];
      const small = s.whole ? 1 : Math.min(1, (LARGEST * far) / (big * s.span));
      const shown = kept(far - big) * small * stand.shown(s.x, s.y, s.z);
      if (shown < 0.02) continue;
      const n = counts[s.kind]!++;
      const gone = Math.max(0, s.age - s.stay) / SINK;
      this.#at.set(s.x, s.y - gone * gone * s.size[1] * 2.2, s.z);
      this.#matrix.compose(this.#at, s.turn, this.#size.set(...s.size).multiplyScalar(shown));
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
