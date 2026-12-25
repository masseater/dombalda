import { Euler, Matrix4, Quaternion, Vector3 } from "three";

export type V3 = readonly [number, number, number];
export type Axis = "x" | "y" | "z";

const RIGHT = Math.PI / 180;
const SPECK = 1e-16;
const KEYS = ["pos", "nor", "uv", "label", "paint", "ridge", "tone", "bone"] as const;
const spot = new Vector3();
const onto = new Matrix4();
const spun = new Quaternion();
const bent = new Euler();

export class Piece {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly uv: number[] = [];
  readonly label: number[] = [];
  readonly paint: number[] = [];
  readonly ridge: number[] = [];
  readonly tone: number[] = [];
  readonly bone: number[] = [];
  readonly idx: number[] = [];

  get count(): number {
    return this.paint.length;
  }

  point(p: V3, n: V3, paint: number, ridge = 0): number {
    this.pos.push(...p);
    this.nor.push(...n);
    this.uv.push(0, 0);
    this.label.push(0);
    this.paint.push(paint);
    this.ridge.push(ridge);
    this.tone.push(0.5);
    this.bone.push(0);
    return this.count - 1;
  }

  spot(id: number): V3 {
    return [this.pos[id * 3]!, this.pos[id * 3 + 1]!, this.pos[id * 3 + 2]!];
  }

  tri(a: number, b: number, c: number, out: V3): this {
    const [p, q, r] = [this.spot(a), this.spot(b), this.spot(c)];
    const [ux, uy, uz] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const [vx, vy, vz] = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    if (x * x + y * y + z * z < SPECK) return this;
    if (x * out[0] + y * out[1] + z * out[2] >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
    return this;
  }

  quad(a: number, b: number, c: number, d: number, out: V3): this {
    return this.tri(a, b, c, out).tri(a, c, d, out);
  }

  add(...others: (Piece | null | false | undefined)[]): this {
    for (const other of others) {
      if (!other) continue;
      const from = this.count;
      for (const key of KEYS) for (const value of other[key]) this[key].push(value);
      for (const value of other.idx) this.idx.push(value + from);
    }
    return this;
  }

  apply(m: Matrix4): this {
    const { pos, nor } = this;
    const tilt = new Matrix4().copy(m).invert().transpose();
    for (let i = 0; i < this.count; i++) {
      spot
        .fromArray(pos, i * 3)
        .applyMatrix4(m)
        .toArray(pos, i * 3);
      spot
        .fromArray(nor, i * 3)
        .transformDirection(tilt)
        .toArray(nor, i * 3);
    }
    if (m.determinant() < 0)
      for (let i = 0; i < this.idx.length; i += 3) {
        const held = this.idx[i + 1]!;
        this.idx[i + 1] = this.idx[i + 2]!;
        this.idx[i + 2] = held;
      }
    return this;
  }

  at(x: number, y: number, z: number): this {
    return this.apply(onto.makeTranslation(x, y, z));
  }

  turn(x: number, y: number, z: number): this {
    spun.setFromEuler(bent.set(x * RIGHT, y * RIGHT, z * RIGHT, "YXZ"));
    return this.apply(onto.makeRotationFromQuaternion(spun));
  }

  grow(x: number, y = x, z = x): this {
    return this.apply(onto.makeScale(x, y, z));
  }

  flip(axis: Axis): this {
    for (let i = 0; i < this.count; i++) if (this.label[i]) this.uv[i * 2] = 1 - this.uv[i * 2]!;
    const sign = (each: Axis) => (each === axis ? -1 : 1);
    return this.apply(onto.makeScale(sign("x"), sign("y"), sign("z")));
  }

  aim(from: V3, to: V3): this {
    const way = new Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
    spun.setFromUnitVectors(new Vector3(1, 0, 0), way);
    return this.apply(onto.makeRotationFromQuaternion(spun)).at(...from);
  }

  dye(paint: number): this {
    this.paint.fill(paint);
    return this;
  }

  shade(tone: number): this {
    this.tone.fill(tone);
    return this;
  }

  copy(): Piece {
    return new Piece().add(this);
  }

  bounds(): { lo: [number, number, number]; hi: [number, number, number] } {
    const lo: [number, number, number] = [Infinity, Infinity, Infinity];
    const hi: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    this.pos.forEach((value, i) => {
      lo[i % 3] = Math.min(lo[i % 3]!, value);
      hi[i % 3] = Math.max(hi[i % 3]!, value);
    });
    return { lo, hi };
  }
}

export function joined(...pieces: (Piece | null | false | undefined)[]): Piece {
  return new Piece().add(...pieces);
}
