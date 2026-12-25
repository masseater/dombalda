import type { Model } from "#/cast/index.ts";
import { cross, dot, sub, unit } from "#/vec.ts";
import type { V3 } from "#/vec.ts";

type Head = Model["head"];

export const HEAVY = 25;
export const SEA = { x: 347, z: 181, level: -3, deep: -13 } as const;
const HZ = 600;
const LONGEST = 0.1;

export interface Link {
  a: number;
  b: number;
  long: number;
  pull: number;
  push: number;
  load: number;
  live: boolean;
  tall: boolean;
}

interface Bar {
  bone: number;
  name: string;
  a: number;
  b: number;
  c: number;
  lo: V3;
  hi: V3;
}

export interface Limb extends Bar {
  link: number;
  via: number;
  from: V3;
  rest: Float64Array;
  long: number;
  side: V3;
  rigid: boolean;
}

export interface Tale {
  snap(x: number, y: number, z: number, force: number): void;
  strike(x: number, z: number, speed: number, heft: number): void;
  buckle(x: number, z: number): void;
}

const across = (x: V3, toward: V3): V3 => {
  const by = dot(x, toward);
  const y: V3 = [toward[0] - x[0] * by, toward[1] - x[1] * by, toward[2] - x[2] * by];
  return dot(y, y) < 1e-9 ? unit(across(x, [x[1], x[2] + 0.3, x[0] + 0.1])) : unit(y);
};

export class Truss {
  readonly at: Float64Array;
  readonly go: Float64Array;
  readonly light: Float64Array;
  readonly rest: Float64Array;
  readonly links: Link[] = [];
  readonly limbs: Limb[] = [];
  readonly nodes: number;
  count = 0;
  floor: (x: number, z: number) => number = () => 0;
  readonly field = { x: 0, z: 0, from: 0, over: 1 };
  grace = 1;
  calm = 0;
  readonly #was: Float64Array;
  readonly #wet: Uint8Array;
  readonly #pairs = new Map<number, number>();
  #left = 0;

  constructor({ joints, spots }: Head) {
    const most = (joints.length + Object.keys(spots).length) * 2;
    [this.at, this.go, this.rest, this.#was] = [0, 1, 2, 3].map(
      () => new Float64Array(most * 3),
    ) as [Float64Array, Float64Array, Float64Array, Float64Array];
    this.light = new Float64Array(most);
    this.#wet = new Uint8Array(most);
    const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const bars: Bar[] = [];
    joints.forEach(({ name, at }, bone) => {
      const far = spots[name];
      if (!far) return;
      const [a, b] = [this.#node(at), this.#node(plus(at, far.at))];
      const third = spots[name + "^"];
      const [lo, hi] = ["<", ">"].map((end) => plus(at, spots[name + end]?.at ?? [0, 0, 0]));
      const c = third ? this.#node(plus(at, third.at)) : -1;
      bars.push({ bone, name, a, b, c, lo: lo!, hi: hi! });
      if (!third) this.#tie(a, b);
    });
    for (const [name, { at }] of Object.entries(spots))
      if (name.startsWith("~") && name.endsWith("<"))
        this.#tie(this.#node(at), this.#node(spots[name.slice(0, -1) + ">"]!.at));
    this.nodes = this.count;
    this.links.sort((p, q) => this.#mid(p) - this.#mid(q));
    this.links.forEach(({ a, b }, n) => this.#pairs.set(this.#key(a, b), n));
    for (const bar of bars) this.limbs.push(this.#limb(bar));
    this.rest.set(this.at);
  }

  #mid({ a, b }: Link): number {
    return this.at[a * 3 + 1]! + this.at[b * 3 + 1]!;
  }

  #key(a: number, b: number): number {
    return Math.min(a, b) * 4096 + Math.max(a, b);
  }

  #node(spot: V3): number {
    for (let n = 0; n < this.count; n++) {
      const off = sub(this.spot(n), spot);
      if (dot(off, off) < 0.02) return n;
    }
    this.at.set(spot, this.count * 3);
    return this.count++;
  }

  #tie(a: number, b: number): void {
    if (this.#pairs.has(this.#key(a, b))) return;
    this.#pairs.set(this.#key(a, b), this.links.length);
    const way = sub(this.spot(b), this.spot(a));
    const long = Math.sqrt(dot(way, way));
    const tall = Math.abs(way[1]) > long * 0.93;
    this.links.push({ a, b, long, pull: 1e9, push: 1e9, load: 0, live: true, tall });
  }

  linkOf(a: number, b: number): number {
    return this.#pairs.get(this.#key(a, b)) ?? -1;
  }

  #limb({ a, b, c, ...own }: Bar): Limb {
    const link = this.linkOf(a, b);
    const [from, to] = [this.spot(a), this.spot(b)];
    const x = unit(sub(to, from));
    const rigid = c >= 0;
    let [third, via] = [c, c >= 0 ? this.linkOf(a, c) : -1];
    let most = 0;
    if (!rigid)
      this.links.forEach((each, n) => {
        for (const own of [a, b]) {
          const other = each.a === own ? each.b : each.b === own ? each.a : -1;
          if (other < 0 || other === a || other === b) continue;
          const way = sub(this.spot(other), from);
          const off = dot(way, way) - dot(way, x) ** 2;
          if (off <= most) continue;
          [most, third, via] = [off, other, n];
        }
      });
    const y = across(x, sub(this.spot(third), from));
    const long = Math.sqrt(dot(sub(to, from), sub(to, from)));
    const rest = Float64Array.from([...x, ...y, ...cross(x, y)]);
    return { ...own, link, via, a, b, c: third, from, rest, long, side: y, rigid };
  }

  yield(): void {
    for (const link of this.links) {
      const way = sub(this.spot(link.b), this.spot(link.a));
      link.long = Math.sqrt(dot(way, way));
    }
  }

  spot(n: number): V3 {
    return [this.at[n * 3]!, this.at[n * 3 + 1]!, this.at[n * 3 + 2]!];
  }

  split(link: number, end: "a" | "b"): number {
    const own = this.links[link]!;
    const old = own[end];
    const fresh = this.count++;
    for (let k = 0; k < 3; k++) {
      this.at[fresh * 3 + k] = this.at[old * 3 + k]!;
      this.go[fresh * 3 + k] = this.go[old * 3 + k]!;
    }
    this.light[fresh] = Math.max(this.light[own.a]!, this.light[own.b]!, 0.2) * 2.5;
    own[end] = fresh;
    own.pull = own.push = 1e9;
    for (const limb of this.limbs) {
      if (limb.link === link && !limb.rigid) {
        if (limb.a === old) limb.a = fresh;
        else limb.b = fresh;
        limb.via = -1;
        limb.c = -1;
      } else if (limb.link === link || limb.via === link) {
        limb.via = -1;
        limb.c = -1;
      }
    }
    return fresh;
  }

  loosen(node: number, keep: (link: Link) => boolean): void {
    this.links.forEach((link, n) => {
      if (!link.live || (link.a !== node && link.b !== node) || keep(link)) return;
      this.split(n, link.a === node ? "a" : "b");
    });
  }

  step(secs: number, tale: Tale): void {
    this.#left = Math.min(LONGEST, this.#left + secs);
    const h = 1 / HZ;
    while (this.#left >= h) {
      this.#left -= h;
      this.#substep(h, tale);
    }
  }

  #substep(h: number, tale: Tale): void {
    const { at, go, light, count, field } = this;
    const was = this.#was;
    for (let n = 0, k = 0; n < count; n++, k += 3) {
      was[k] = at[k]!;
      was[k + 1] = at[k + 1]!;
      was[k + 2] = at[k + 2]!;
      if (light[n] === 0) continue;
      const high = Math.max(0, at[k + 1]! - field.from) / field.over;
      go[k + 1]! -= HEAVY * h;
      at[k]! += (go[k]! + field.x * high * h) * h;
      at[k + 1]! += go[k + 1]! * h;
      at[k + 2]! += (go[k + 2]! + field.z * high * h) * h;
    }
    for (let n = 0; n < this.links.length; n++) this.#hold(n, h, tale);
    for (let n = this.links.length - 1; n >= 0; n--) this.#hold(n, h, tale);
    const slow = 0.99985 * Math.exp(-this.calm * h);
    for (let n = 0, k = 0; n < count; n++, k += 3) {
      if (light[n] === 0) continue;
      const base = this.floor(at[k]!, at[k + 2]!);
      const sea = base < SEA.level;
      const skin = sea ? SEA.level : base + 0.5;
      if (at[k + 1]! < skin && !this.#wet[n]) {
        this.#wet[n] = 1;
        tale.strike(at[k]!, at[k + 2]!, (was[k + 1]! - at[k + 1]!) / h, 1 / light[n]!);
      }
      const down = at[k + 1]! < base + 0.5;
      if (down) {
        at[k + 1] = base + 0.5;
        at[k]! += (was[k]! - at[k]!) * 0.14;
        at[k + 2]! += (was[k + 2]! - at[k + 2]!) * 0.14;
      }
      const drag = sea && at[k + 1]! < skin ? slow * 0.993 : slow;
      for (let j = 0; j < 3; j++)
        go[k + j] = Math.max(-140, Math.min(140, (at[k + j]! - was[k + j]!) / h)) * drag;
      if (down) go[k + 1] = Math.max(0, go[k + 1]!) * 0.5;
    }
  }

  #hold(n: number, h: number, tale: Tale): void {
    const link = this.links[n]!;
    if (!link.live) return;
    const { at, light } = this;
    const [i, j] = [link.a * 3, link.b * 3];
    const [la, lb] = [light[link.a]!, light[link.b]!];
    const heft = la + lb;
    if (heft === 0) return;
    const [dx, dy, dz] = [at[j]! - at[i]!, at[j + 1]! - at[i + 1]!, at[j + 2]! - at[i + 2]!];
    const far = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    const off = far - link.long;
    const by = off / (far * heft);
    at[i]! += dx * by * la;
    at[i + 1]! += dy * by * la;
    at[i + 2]! += dz * by * la;
    at[j]! -= dx * by * lb;
    at[j + 1]! -= dy * by * lb;
    at[j + 2]! -= dz * by * lb;
    link.load += (off / (heft * h * h) - link.load) * 0.06;
    const { grace } = this;
    if (link.load < link.pull * grace && link.load > -link.push * grace) return;
    const weak = this.at[i + 1]! > this.at[j + 1]! ? "a" : "b";
    tale.snap(
      (at[i]! + at[j]!) / 2,
      (at[i + 1]! + at[j + 1]!) / 2,
      (at[i + 2]! + at[j + 2]!) / 2,
      Math.abs(link.load),
    );
    this.split(n, weak);
  }

  pose(limb: Limb, into: number[]): void {
    const { a, b, c, rest, long, from, rigid } = limb;
    const [p, q] = [this.spot(a), this.spot(b)];
    const way = sub(q, p);
    const x = unit(way);
    const y = across(x, c >= 0 ? sub(this.spot(c), p) : limb.side);
    limb.side = y;
    const z = cross(x, y);
    const s = rigid ? 1 : Math.min(1.15, Math.sqrt(dot(way, way)) / long);
    for (let r = 0; r < 3; r++) {
      for (let k = 0; k < 3; k++)
        into[k * 4 + r] = s * x[r]! * rest[k]! + y[r]! * rest[3 + k]! + z[r]! * rest[6 + k]!;
      into[12 + r] = p[r]! - into[r]! * from[0] - into[4 + r]! * from[1] - into[8 + r]! * from[2];
    }
    into[3] = into[7] = into[11] = 0;
    into[15] = 1;
  }
}
