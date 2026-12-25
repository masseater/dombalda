import {
  attribute,
  cameraPosition,
  cross,
  Fn,
  length,
  max,
  mix,
  normalize,
  positionLocal,
  transformNormalToView,
  vec3,
} from "three/tsl";
import {
  BufferAttribute,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  Vector3,
} from "three/webgpu";
import type { Node } from "three/webgpu";
import { veiled } from "#/cast/index.ts";
import { f1, f3, f4 } from "#/render/index.ts";
import type { V3 } from "#/vec.ts";
import { faded } from "./sight.ts";
import type { Sight } from "./sight.ts";
import { HEAVY, SEA } from "./truss.ts";

const BITS = 14;
const FINE = 0.00062;
const LASTS = 7;
const RECOIL = 26;
const PIECES = [0, 5, 9, BITS] as const;
const HALO = { here: 0.6, gone: 2.2 } as const;

export type End = "a" | "b";

export interface Span {
  sag: number;
  thick: number;
}

interface Wire extends Span {
  a: Vector3;
  b: Vector3;
  long: number;
  row: number;
  at: Float32Array;
  go: Float32Array;
  bit: number;
  loose: { a: boolean; b: boolean } | null;
  left: number;
  veil: number;
  gone: number;
}

function drawn(most: number) {
  const shape = new InstancedBufferGeometry();
  const spots = new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]);
  shape.setAttribute("position", new BufferAttribute(spots, 3));
  shape.setIndex([0, 1, 2, 0, 2, 3]);
  const [from, to] = [0, 1].map(() => {
    const list = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    list.setUsage(DynamicDrawUsage);
    return list;
  }) as [InstancedBufferAttribute, InstancedBufferAttribute];
  shape.setAttribute("aFrom", from);
  shape.setAttribute("aTo", to);
  shape.instanceCount = 0;
  const material = new MeshStandardNodeMaterial({
    roughness: 0.6,
    metalness: 0.3,
    side: DoubleSide,
  });
  material.color = new Color(0x26282a);
  const [head, tail] = ["aFrom", "aTo"].map((name) => f4(attribute(name, "vec4")));
  material.positionNode = Fn(() => {
    const { x: along, y: side } = positionLocal;
    const spot = f3(mix(head!.xyz, tail!.xyz, along).toVar());
    const way = f3(normalize(tail!.xyz.sub(head!.xyz)).toConst());
    const view = f3(cameraPosition.sub(spot).toConst());
    const across = f3(normalize(cross(way, view)).toConst());
    const wide = f1(max(head!.w, length(view).mul(FINE)));
    return spot.add(across.mul(side).mul(wide));
  })() as unknown as Node<"vec3">;
  material.normalNode = transformNormalToView(vec3(0, 1, 0));
  veiled(material, f1(tail!.w.toVarying()));
  const mesh = new Mesh(shape, material);
  mesh.frustumCulled = false;
  return { mesh, shape, from, to };
}

export class Wires {
  readonly mesh: Mesh;
  readonly #shape: InstancedBufferGeometry;
  readonly #from: InstancedBufferAttribute;
  readonly #to: InstancedBufferAttribute;
  readonly #wires: Wire[] = [];
  readonly #most: number;

  constructor(most: number) {
    this.#most = most;
    const { mesh, shape, from, to } = drawn(most * BITS);
    [this.mesh, this.#shape, this.#from, this.#to] = [mesh, shape, from, to];
  }

  hang(a: Vector3, b: Vector3, { sag, thick }: Span): number {
    const row = this.#wires.length;
    if (row >= this.#most) throw new Error("電線が多すぎる");
    const chord = a.distanceTo(b);
    const wire: Wire = {
      a: a.clone(),
      b: b.clone(),
      long: chord + (8 * sag * sag) / (3 * chord),
      sag,
      thick,
      row,
      at: new Float32Array((BITS + 1) * 3),
      go: new Float32Array((BITS + 1) * 3),
      bit: 0,
      loose: null,
      left: 0,
      veil: 0,
      gone: 0,
    };
    this.#wires.push(wire);
    this.#shape.instanceCount = this.#wires.length * BITS;
    this.#slack(wire);
    return row;
  }

  mend(row: number): void {
    const wire = this.#wires[row]!;
    wire.loose = null;
    this.#slack(wire);
  }

  move(row: number, end: End, to: Vector3): void {
    const wire = this.#wires[row]!;
    if (wire[end].distanceToSquared(to) < 1e-6) return;
    wire[end].copy(to);
    if (!wire.loose) this.#slack(wire);
  }

  #covers({ a, b, at, veil }: Wire, sight: Sight): boolean {
    const half = Math.hypot(b.x - a.x, b.z - a.z) / 2;
    if (!sight.passes((a.x + b.x) / 2, (a.z + b.z) / 2, half)) return false;
    const [p0, p1, p2, p3] = PIECES.map((n): V3 => [at[n * 3]!, at[n * 3 + 1]!, at[n * 3 + 2]!]);
    const slack = veil > 0 ? HALO.gone : HALO.here;
    return (
      sight.crossed(p0!, p1!, slack) ||
      sight.crossed(p1!, p2!, slack) ||
      sight.crossed(p2!, p3!, slack)
    );
  }

  fade(row: number, ends: number, sight: Sight, secs: number): void {
    const wire = this.#wires[row]!;
    wire.veil = faded(wire.veil, this.#covers(wire, sight), secs);
    const gone = Math.max(ends, wire.veil);
    if (wire.gone === gone) return;
    wire.gone = gone;
    for (let n = 0; n < BITS; n++) this.#to.array[(row * BITS + n) * 4 + 3] = gone;
    this.#to.needsUpdate = true;
  }

  strain(row: number): number {
    const { a, b, long } = this.#wires[row]!;
    return a.distanceTo(b) / long;
  }

  #recoil({ a, b, go }: Wire, end: End): void {
    const way = end === "a" ? b.clone().sub(a) : a.clone().sub(b);
    way.normalize().multiplyScalar(RECOIL);
    for (let n = 0; n <= BITS; n++) {
      const near = (end === "a" ? BITS - n : n) / BITS;
      go[n * 3]! += way.x * near;
      go[n * 3 + 1]! += (way.y + RECOIL * 0.3) * near;
      go[n * 3 + 2]! += way.z * near;
    }
  }

  cut(row: number, end: End): boolean {
    const wire = this.#wires[row]!;
    if (wire.loose?.[end]) return false;
    if (!wire.loose && this.strain(row) > 1) this.#recoil(wire, end);
    wire.loose ??= { a: false, b: false };
    wire.loose[end] = true;
    wire.left = LASTS;
    return true;
  }

  lay(row: number): void {
    const wire = this.#wires[row]!;
    this.cut(row, "a");
    this.cut(row, "b");
    for (let k = 1; k < wire.at.length; k += 3) wire.at[k] = SEA.deep;
    wire.left = 0;
    this.#write(wire);
  }

  near(x: number, z: number, radius: number, tall: number): [row: number, at: Vector3][] {
    const found: [number, Vector3][] = [];
    for (const { at, row, loose, a, b } of this.#wires) {
      if (loose) continue;
      if (Math.min(a.x, b.x) - radius > x || Math.max(a.x, b.x) + radius < x) continue;
      if (Math.min(a.z, b.z) - radius > z || Math.max(a.z, b.z) + radius < z) continue;
      for (let k = 3; k < at.length - 3; k += 3) {
        if (at[k + 1]! > tall || Math.hypot(at[k]! - x, at[k + 2]! - z) > radius) continue;
        found.push([row, new Vector3(at[k], at[k + 1], at[k + 2])]);
        break;
      }
    }
    return found;
  }

  tip(row: number, end: End, into: Vector3): Vector3 {
    return this.along(row, end === "a" ? 0 : 1, into);
  }

  along(row: number, share: number, into: Vector3): Vector3 {
    return into.fromArray(this.#wires[row]!.at, Math.round(share * BITS) * 3);
  }

  #slack(wire: Wire): void {
    const { a, b, at, long } = wire;
    const chord = a.distanceTo(b);
    const sag = Math.sqrt((3 / 8) * chord * Math.max(0, long - chord));
    for (let n = 0; n <= BITS; n++) {
      const s = n / BITS;
      at[n * 3] = a.x + (b.x - a.x) * s;
      at[n * 3 + 1] = a.y + (b.y - a.y) * s - 4 * sag * s * (1 - s);
      at[n * 3 + 2] = a.z + (b.z - a.z) * s;
    }
    wire.bit = Math.hypot(at[3]! - at[0]!, at[4]! - at[1]!, at[5]! - at[2]!);
    wire.go.fill(0);
    this.#write(wire);
  }

  #write({ at, row, thick }: Wire): void {
    for (let n = 0; n < BITS; n++) {
      const k = (row * BITS + n) * 4;
      for (let j = 0; j < 3; j++) {
        this.#from.array[k + j] = at[n * 3 + j]!;
        this.#to.array[k + j] = at[n * 3 + 3 + j]!;
      }
      this.#from.array[k + 3] = thick;
    }
    this.#from.needsUpdate = this.#to.needsUpdate = true;
  }

  step(secs: number): void {
    for (const wire of this.#wires) {
      if (!wire.loose || wire.left <= 0) continue;
      wire.left -= secs;
      const steps = Math.ceil(secs / 0.006);
      for (let n = 0; n < steps; n++) this.#fall(wire, wire.loose, secs / steps);
      this.#write(wire);
    }
  }

  #fall({ a, b, at, go, bit }: Wire, loose: { a: boolean; b: boolean }, h: number): void {
    const was = at.slice();
    const last = BITS * 3;
    for (let k = 0; k <= last; k += 3) {
      go[k + 1]! -= HEAVY * h;
      for (let j = 0; j < 3; j++) at[k + j]! += go[k + j]! * h;
    }
    const pin = () => {
      if (!loose.a) at.set([a.x, a.y, a.z], 0);
      if (!loose.b) at.set([b.x, b.y, b.z], last);
    };
    for (let round = 0; round < 6; round++) {
      pin();
      for (let i = 0; i < last; i += 3) {
        const k = round % 2 ? last - 3 - i : i;
        const [dx, dy, dz] = [
          at[k + 3]! - at[k]!,
          at[k + 4]! - at[k + 1]!,
          at[k + 5]! - at[k + 2]!,
        ];
        const by = (1 - bit / (Math.hypot(dx, dy, dz) || 1)) / 2;
        for (const [j, d] of [dx, dy, dz].entries()) {
          at[k + j]! += d * by;
          at[k + 3 + j]! -= d * by;
        }
      }
    }
    pin();
    for (let k = 0; k <= last; k += 3) {
      const sea = Math.abs(at[k]!) > SEA.x || Math.abs(at[k + 2]!) > SEA.z;
      const base = sea ? SEA.deep : 0.12;
      const down = at[k + 1]! < base;
      if (down) at[k + 1] = base;
      const slow = down ? 0.86 : 1 - h * 0.7;
      for (let j = 0; j < 3; j++) go[k + j] = ((at[k + j]! - was[k + j]!) / h) * slow;
    }
  }
}
