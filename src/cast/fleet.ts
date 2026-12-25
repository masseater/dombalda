import {
  attribute,
  cameraPosition,
  dot,
  Fn,
  int,
  ivec2,
  length,
  max,
  mix,
  normalLocal,
  normalWorld,
  positionGeometry,
  positionLocal,
  positionWorld,
  texture,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  Color,
  DataTexture,
  DynamicDrawUsage,
  FloatType,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  RGBAFormat,
} from "three/webgpu";
import type { BufferGeometry, Material, Matrix4, Node, Vector3 } from "three/webgpu";
import type { Head } from "#/parcel/index.ts";
import { f1, f2, f3, f4 } from "#/render/index.ts";
import type { F1, F3, F4 } from "#/render/index.ts";
import { coat, LIVERY } from "./coat.ts";
import type { Livery } from "./coat.ts";
import type { Model } from "./model.ts";
import { CASTERS } from "./rig.ts";
import { veiled } from "./veil.ts";

const LEAD = 2;
const ROWS = 3;
const MOVED = 6;

export interface Own {
  dye: F3;
  crush: F1;
  seed: F1;
}

export type Bend = (at: F3, facing: F3, own: Own) => { at: F3; facing: F3 };

export interface Wiring {
  flood: (at: F3, facing: F3, dark: F1) => F3;
  power: (at: F3, dark: F1) => F1;
  beat: (at: F3, dark: F1) => F1;
}

export interface FleetShape {
  most: number;
  near?: number;
  far?: number;
  shade?: number;
  dyed?: boolean;
  fat?: number;
  dust?: number;
  livery?: { friend: Livery; foe: Livery };
  veil?: boolean;
  bend?: Bend;
  wiring?: Wiring;
}

export interface Tinge {
  color: number;
  crush: number;
  damage: number;
  bright: number;
  foe: boolean;
  seed: number;
}

interface Rank {
  mesh: Mesh;
  shape: InstancedBufferGeometry;
  rows: InstancedBufferAttribute;
  count: number;
}

const tinted = (hex: number): F3 => {
  const { r, g, b } = new Color(hex);
  return f3(vec3(r, g, b));
};

export class Fleet {
  readonly object = new Group();
  readonly head: Head;
  readonly most: number;
  readonly #cells: Float32Array;
  readonly #wide: number;
  readonly #veils: number;
  readonly #sheet: DataTexture;
  readonly #ranks: readonly Rank[];
  readonly #near: number;
  readonly #far: number;
  readonly #shade: number;
  readonly #shown: Uint8Array;
  readonly #spots: Float32Array;
  readonly #seen = { x: 1e9, y: 1e9, z: 1e9 };
  #stale = true;
  #ranked = false;

  constructor({ head, levels, decals }: Model, shape: FleetShape) {
    const { most, near = 150, far = 1e9, shade = 1e9 } = shape;
    this.head = head;
    this.most = most;
    this.#near = near;
    this.#far = far;
    this.#shade = shade;
    this.#veils = LEAD + head.joints.length * ROWS;
    this.#wide = this.#veils + (shape.veil ? head.joints.length : 0);
    this.#cells = new Float32Array(this.#wide * most * 4);
    this.#sheet = new DataTexture(this.#cells, this.#wide, most, RGBAFormat, FloatType);
    this.#shown = new Uint8Array(most);
    this.#spots = new Float32Array(most * 3);
    const material = this.#painted(decals, head.wear, shape);
    const [fine, rough] = [levels[0]!, levels.at(-1)!];
    this.#ranks = [fine, rough, rough].map((level, n) => this.#rank(level, material, n === 2));
    for (let row = 0; row < most; row++) this.tint(row, {});
  }

  #painted(decals: Model["decals"], wear: number, shape: FleetShape): Material {
    const { dyed = false, fat = 0, livery = LIVERY, veil = false, dust = 0.6, bend } = shape;
    const { wiring } = shape;
    const sheet = texture(this.#sheet);
    const row = int(attribute("aRow", "uint") as unknown as F1);
    const cell = (at: F1 | number): F4 =>
      f4((sheet as unknown as { load(at: unknown): F4 }).load(ivec2(at as never, row)));
    const [dye, state] = [0, 1].map((at) => f4(cell(at).toVarying())) as [F4, F4];
    const { friend, foe } = livery;
    const sided = (key: "first" | "second" | "lamp"): F3 =>
      f3(mix(tinted(friend[key]), tinted(foe[key]), state.z));
    const [own, dark] = [f3(positionGeometry), f1(dye.w)];
    const wired = wiring && {
      power: wiring.power(own, dark),
      flood: wiring.flood(f3(positionWorld), f3(normalWorld), dark),
      bright: f1(state.y.mul(wiring.beat(own, dark))),
    };
    const coating = coat(decals, wear, friend, {
      first: dyed ? f3(dye.xyz) : sided("first"),
      second: sided("second"),
      lamp: sided("lamp"),
      damage: f1(state.x),
      bright: f1(state.y),
      shift: f2(vec2(state.w.mul(37), state.w.mul(91))),
      backlit: true,
      ...wired,
    });
    const { material } = coating;
    coating.dust.value = dust;
    if (veil) {
      const bone = int(attribute("aBone", "uint") as unknown as F1).add(this.#veils);
      veiled(material, f1(cell(bone as unknown as F1).x.toVarying()));
    }
    material.positionNode = Fn(() => {
      const at = int(attribute("aBone", "uint") as unknown as F1)
        .mul(ROWS)
        .add(LEAD)
        .toConst();
      const rows = Array.from({ length: ROWS }, (_, r) => f4(cell(at.add(r) as never).toConst()));
      const by = (v: F4): F3 => f3(vec3(...(rows.map((r) => dot(r, v)) as [F1, F1, F1])));
      const [first, second] = [f4(cell(0).toConst()), f4(cell(1).toConst())];
      const own = { dye: f3(first.xyz), crush: f1(first.w), seed: f1(second.w) };
      const bent = bend
        ? bend(f3(positionLocal), f3(normalLocal), own)
        : { at: f3(positionLocal), facing: f3(normalLocal) };
      const facing = f3(by(f4(vec4(bent.facing, 0))).toVar());
      const spot = f3(by(f4(vec4(bent.at, 1))).toVar());
      normalLocal.assign(facing);
      if (!fat) return spot;
      const swell = max(length(spot.sub(cameraPosition)).mul(fat).sub(0.05), 0);
      return spot.add(facing.normalize().mul(swell.min(0.4)));
    })() as unknown as Node<"vec3">;
    return material;
  }

  #rank(level: BufferGeometry, material: Material, casts: boolean): Rank {
    const shape = new InstancedBufferGeometry();
    shape.setIndex(level.index);
    for (const [name, each] of Object.entries(level.attributes)) shape.setAttribute(name, each);
    const rows = new InstancedBufferAttribute(new Uint32Array(this.most), 1);
    rows.setUsage(DynamicDrawUsage);
    shape.setAttribute("aRow", rows);
    shape.instanceCount = 0;
    const mesh = new Mesh(shape, material);
    mesh.frustumCulled = false;
    mesh.visible = false;
    if (casts) {
      mesh.castShadow = true;
      mesh.layers.set(CASTERS);
    } else mesh.receiveShadow = true;
    this.object.add(mesh);
    return { mesh, shape, rows, count: 0 };
  }

  show(row: number, seen: boolean): void {
    if ((this.#shown[row] === 1) === seen) return;
    this.#shown[row] = seen ? 1 : 0;
    this.#ranked = false;
  }

  tint(row: number, tinge: Partial<Tinge>): void {
    const { color = 0xffffff, crush = 0, damage = 0, bright = 1, foe = false } = tinge;
    const { seed = (row * 0.618034) % 1 } = tinge;
    const { r, g, b } = new Color(color);
    this.#cells.set([r, g, b, crush, damage, bright, foe ? 1 : 0, seed], row * this.#wide * 4);
    this.#stale = true;
  }

  darken(row: number, share: number): void {
    this.crush(row, share);
  }

  crush(row: number, by: number): void {
    this.#cells[row * this.#wide * 4 + 3] = by;
    this.#stale = true;
  }

  worn(row: number, damage: number, bright: number): void {
    const at = (row * this.#wide + 1) * 4;
    if (this.#cells[at] === damage && this.#cells[at + 1] === bright) return;
    this.#cells[at] = damage;
    this.#cells[at + 1] = bright;
    this.#stale = true;
  }

  hide(row: number, bone: number, share: number): void {
    const at = (row * this.#wide + this.#veils + bone) * 4;
    if (this.#cells[at] === share) return;
    this.#cells[at] = share;
    this.#stale = true;
  }

  lay(row: number, bone: number, { elements: e }: Matrix4): void {
    const from = (row * this.#wide + LEAD + bone * ROWS) * 4;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < 4; c++) this.#cells[from + r * 4 + c] = e[c * 4 + r]!;
    this.#stale = true;
    if (bone > 0) return;
    const at = row * 3;
    const moved =
      Math.abs(this.#spots[at]! - e[12]!) + Math.abs(this.#spots[at + 2]! - e[14]!) > MOVED;
    if (!moved) return;
    this.#spots.set([e[12]!, e[13]!, e[14]!], at);
    this.#ranked = false;
  }

  view({ x, y, z }: Vector3): void {
    if (this.#stale) this.#sheet.needsUpdate = true;
    this.#stale = false;
    const seen = this.#seen;
    const far = Math.abs(seen.x - x) + Math.abs(seen.y - y) + Math.abs(seen.z - z);
    if (this.#ranked && far < MOVED) return;
    Object.assign(seen, { x, y, z });
    this.#ranked = true;
    const [fine, rough, cast] = this.#ranks as [Rank, Rank, Rank];
    for (const rank of this.#ranks) rank.count = 0;
    const put = (rank: Rank, row: number) => (rank.rows.array[rank.count++] = row);
    for (let row = 0; row < this.most; row++) {
      if (!this.#shown[row]) continue;
      const at = row * 3;
      const [px, py, pz] = [this.#spots[at]!, this.#spots[at + 1]!, this.#spots[at + 2]!];
      const out = Math.hypot(px - x, py - y, pz - z);
      if (out < this.#far) put(out < this.#near ? fine : rough, row);
      if (out < this.#shade) put(cast, row);
    }
    for (const { mesh, shape, rows, count } of this.#ranks) {
      shape.instanceCount = count;
      mesh.visible = count > 0;
      rows.needsUpdate = true;
    }
  }
}
