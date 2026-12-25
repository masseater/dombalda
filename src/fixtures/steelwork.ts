import { Matrix4, Quaternion, Vector3 } from "three/webgpu";
import type { Fleet } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { clamp, wrapTurn } from "#/math.ts";
import { lotsNear, nearestIn } from "#/rules/index.ts";
import type { Dice, PostSpot } from "#/rules/index.ts";
import { BUILDS, FRAILTY } from "./builds.ts";
import type { Build, Frailty, Wound } from "./builds.ts";
import { Collapse, QUIET, weigh } from "./collapse.ts";
import type { Way } from "./collapse.ts";
import type { Foot } from "./convoy.ts";
import { finale } from "./finale.ts";
import type { Shot } from "./finale.ts";
import type { Beams } from "./beams.ts";
import type { Halos } from "./halos.ts";
import { Lights } from "./lights.ts";
import { faded } from "./sight.ts";
import type { Sight } from "./sight.ts";
import { Surge } from "./surge.ts";
import { HEAVY, SEA, Truss } from "./truss.ts";
import type { V3 } from "#/vec.ts";
import type { Limb } from "./truss.ts";

interface Loose {
  limb: Limb;
  heart: Vector3;
  at: Vector3;
  turn: Quaternion;
  go: Vector3;
  spin: Vector3;
  out: Vector3;
  still: boolean;
}

export interface Raze {
  lot: number;
  face: number;
}

interface Hung {
  node: number;
  hinge: number;
  long: number;
}

interface Wave {
  a: number;
  v: number;
}

const UP = new Vector3(0, 1, 0);
const RING = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
] as const;

const ASLEEP = 13;
const CRUSHES = { slack: 2, deck: 9, high: 60 } as const;
const ASLANT = 0.46;
const SWERVE = 0.22;
const [SPREAD, MAST] = [30, 4.4];
const THICK = { gone: 3.2, here: 1.6 } as const;
const BILLOWS = [
  { up: 13, on: 0, size: 42, rise: 3 },
  { up: 24, on: 14, size: 40, rise: 7 },
  { up: 11, on: 34, size: 32, rise: 4 },
] as const;

export const atSea = (x: number, z: number) => Math.abs(x) > SEA.x || Math.abs(z) > SEA.z;

export class Steelwork {
  readonly #fleet: Fleet;
  readonly #row: number;
  readonly #spot: PostSpot;
  readonly #effects: Effects;
  readonly #dice: Dice;
  readonly #build: Build;
  readonly #frailty: Frailty;
  readonly #out: 1 | -1;
  readonly #tips: 1 | -1;
  readonly #high: number;
  #truss: Truss;
  #wounds: readonly Wound[];
  #next = 0;
  #hurt = 0;
  #charge = 0;
  #loose: Loose[] = [];
  #hung: Hung[] = [];
  #bend = [0, 0, 0, 0];
  #bent = [0, 0, 0, 0];
  #lean = 0;
  #leant = 0;
  #slow: Wave[] = [];
  #quick: Wave[] = [];
  #fall: Collapse | null = null;
  readonly #surge: Surge;
  readonly #lights: Lights;
  readonly #razed = new Set<number>();
  #hits: Raze[] = [];
  #trod: Foot[] = [];
  #crashed = 0;
  #down: number | null = null;
  #way: Way = { x: 1, z: 0 };
  #spare = { snaps: 0, strikes: 0 };
  #clock = 0;
  #busy = 0;
  readonly #poses: Matrix4[];
  readonly #gone: Float32Array;
  #hidden = false;
  readonly #raw: number[] = Array.from({ length: 16 }, () => 0);

  constructor(
    fleet: Fleet,
    row: number,
    { spot, foe }: { spot: PostSpot; foe: boolean },
    effects: Effects,
    dice: Dice,
  ) {
    this.#fleet = fleet;
    this.#row = row;
    this.#spot = spot;
    this.#effects = effects;
    this.#dice = dice;
    this.#surge = new Surge(effects, dice);
    this.#build = BUILDS[spot.post];
    this.#frailty = FRAILTY[spot.post];
    this.#out = spot.x > 0 ? 1 : -1;
    this.#tips = spot.post === "tower" ? (-this.#out as 1 | -1) : this.#out;
    this.#wounds = this.#frailty.wounds(this.#tips);
    this.#poses = fleet.head.joints.map(() => new Matrix4().makeTranslation(spot.x, 0, spot.z));
    this.#gone = new Float32Array(fleet.head.joints.length);
    this.#truss = this.#raised();
    this.#high = Math.max(...this.#truss.rest);
    this.#lights = new Lights(fleet, row, spot, foe, dice);
    fleet.tint(row, { foe, damage: 0, bright: 1 });
    fleet.lay(row, 0, this.#poses[0]!);
    fleet.show(row, true);
  }

  #raised(): Truss {
    const truss = new Truss(this.#fleet.head);
    const { x, z } = this.#spot;
    truss.floor = (u, w) => (atSea(x + u, z + w) ? SEA.deep : 0);
    weigh(truss, this.#build);
    truss.go.fill(0);
    truss.at.set(truss.rest);
    this.#slow = [
      { a: 0, v: 0 },
      { a: 0, v: 0 },
    ];
    this.#quick = [
      { a: 0, v: 0 },
      { a: 0, v: 0 },
    ];
    this.#busy = 0.1;
    return truss;
  }

  get fallen(): boolean {
    return this.#fall !== null;
  }

  torn(turn: number): boolean {
    return this.#fall !== null && this.#fall.age > 1.5 + (turn % 7) * 0.2;
  }

  get moving(): boolean {
    return this.#busy > 0;
  }

  hurt(share: number, charged: boolean): void {
    if (this.#fall) {
      if (share < 1) this.#revive();
      else return;
    }
    const gone = share >= 1;
    const quiet = this.#clock === 0 || share - this.#hurt > 0.5;
    if (share > this.#hurt && !quiet) this.#jolted(share - this.#hurt);
    this.#hurt = share;
    this.#charge = charged ? 1 : 0;
    for (let wound = this.#wounds[this.#next]; wound && wound.at <= share && !gone;) {
      this.#wounded(wound, quiet);
      wound = this.#wounds[++this.#next];
    }
  }

  #revive(): void {
    this.#fall = null;
    this.#truss = this.#raised();
    this.#next = this.#hurt = this.#lean = this.#leant = 0;
    this.#loose = [];
    this.#hung = [];
    this.#bend.fill(0);
    this.#bent.fill(0);
    this.#crashed = 0;
    this.#down = null;
    this.#razed.clear();
  }

  #jolted(by: number): void {
    const { give } = this.#frailty;
    const push = give * Math.min(1, by * 22 + 0.25);
    const [x, z] = [this.#tips, this.#dice.between(-0.7, 0.7)];
    this.#slow[0]!.v += x * push * 0.9;
    this.#slow[1]!.v += z * push * 0.9;
    this.#quick[0]!.v += x * push * 4;
    this.#quick[1]!.v += z * push * 4;
    this.#busy = Math.max(this.#busy, 14);
    this.stir(0.12 + by * 6);
  }

  #limb(name: string): Limb | undefined {
    return this.#truss.limbs.find((limb) => limb.name === name);
  }

  #wounded(wound: Wound, quiet: boolean): void {
    this.#busy = Math.max(this.#busy, 20);
    if ("drop" in wound) this.#drop(wound.drop, quiet);
    else if ("hang" in wound) this.#hang(wound.hang, quiet);
    else if ("bend" in wound) {
      this.#bend[wound.leg] = wound.bend;
      const [x, z] = RING[wound.leg]!;
      const { knee } = this.#build;
      const wide = this.#high * 0.075;
      if (!quiet) this.#groan(new Vector3(x * wide, knee, z * wide), 3);
    } else {
      this.#lean = wound.lean;
      if (!quiet) this.#groan(new Vector3(0, this.#high * 0.18, 0), 4);
    }
    if (!quiet) return;
    this.#bent = [...this.#bend];
    this.#leant = this.#lean;
  }

  stir(by: number): void {
    this.#lights.stir(by);
  }

  #groan(at: Vector3, power: number): void {
    const [x, z] = [this.#spot.x + at.x, this.#spot.z + at.z];
    const way = { x, y: at.y, z, dirY: 0.2 };
    this.#effects.sparks({ ...way, spread: 1.2, speed: 34, count: 22, size: 1.2 });
    this.#effects.puff({ x, y: at.y, z, size: 7, driftY: -5 });
    this.#effects.rubble({ ...way, dirY: -0.4, spread: 0.8, speed: 12, count: 5, size: 0.7 });
    this.#effects.thud(x, z, power);
  }

  #drop(name: string, quiet: boolean): void {
    const limb = this.#limb(name);
    if (!limb) return;
    this.#pose(limb);
    const pose = this.#poses[limb.bone]!;
    const heart = new Vector3(...limb.lo).add(new Vector3(...limb.hi)).multiplyScalar(0.5);
    const out = new Vector3(heart.x, 0, heart.z).normalize();
    const dice = this.#dice;
    const loose: Loose = {
      limb,
      heart,
      out,
      at: heart.clone().applyMatrix4(pose),
      turn: new Quaternion().setFromRotationMatrix(pose),
      go: out.clone().multiplyScalar(dice.between(2, 5)),
      spin: new Vector3(-out.z, dice.between(-0.4, 0.4), out.x).multiplyScalar(
        -dice.between(0.6, 1.5),
      ),
      still: false,
    };
    this.#loose.push(loose);
    if (quiet) {
      loose.at.addScaledVector(out, dice.between(6, 16)).setY(0.3);
      loose.turn.copy(this.#flat(loose, 1));
      loose.still = true;
    } else this.#groan(heart, 1.5);
    this.#laid(loose);
  }

  #hang(name: string, quiet: boolean): void {
    const limb = this.#limb(name);
    if (!limb || limb.link < 0) return;
    const truss = this.#truss;
    const { a, b, long } = truss.links[limb.link]!;
    const [low, hinge] = truss.rest[a * 3 + 1]! < truss.rest[b * 3 + 1]! ? [a, b] : [b, a];
    const node = truss.split(limb.link, low === a ? "a" : "b");
    this.#hung.push({ node, hinge, long });
    const from = truss.spot(low);
    if (quiet) {
      const [x, y, z] = truss.spot(hinge);
      truss.at.set([x, y - long, z], node * 3);
      truss.go.set([0, 0, 0], node * 3);
      return;
    }
    const flat = Math.hypot(from[0], from[2]) || 1;
    truss.go.set([(from[0] / flat) * 7, 3, (from[2] / flat) * 7], node * 3);
    this.#groan(new Vector3(...from), 1.5);
  }

  topple(face: number): void {
    if (this.#fall) return;
    const turn = this.#spot.post === "tower" ? this.#townward(face) : this.#onward(face);
    this.#way = { x: Math.cos(turn), z: Math.sin(turn) };
    this.#deform();
    this.#truss.yield();
    this.#fall = new Collapse(this.#truss, this.#build, this.#way);
    this.#busy = ASLEEP;
    for (const name of ["lift", "flight"]) this.#drop(name, false);
  }

  #onward(face: number): number {
    const along = Math.abs(Math.cos(face)) < 0.02 ? this.#out : Math.sign(Math.cos(face));
    const bent = this.#bend.findIndex((by) => by > 0);
    const lead = RING[bent < 0 ? 0 : bent]![1];
    const turn = (Math.sin(face) < -0.1 ? -1 : Math.sin(face) > 0.1 ? 1 : lead) * SWERVE;
    return along > 0 ? turn : Math.PI - turn;
  }

  #townward(face: number): number {
    const town = this.#out > 0 ? Math.PI : 0;
    const beaten = wrapTurn(face + Math.PI - town);
    return town + (beaten > 0 ? -ASLANT : ASLANT);
  }

  #buckled(u: number, w: number): void {
    const [x, z] = [this.#spot.x + u, this.#spot.z + w];
    const { effects, share } = { effects: this.#effects, share: this.#high / 210 };
    const y = this.#build.knee;
    effects.sparks({ x, y, z, dirY: 0.2, spread: 1.2, speed: 34, count: 22, size: 1.2 });
    effects.sparks({ x, y: 3, z, dirY: 0.7, spread: 1.3, speed: 48, count: 34, size: 1.6 });
    effects.rubble({ x, y: 2, z, dirY: 0.8, spread: 1.2, speed: 30, count: 14, size: 1.3 });
    effects.puff({ x, y: 2, z, size: 4 + share * 9, secs: 1.6 });
    effects.thud(x, z, 6);
    this.stir(0.4);
  }

  settle(): void {
    this.topple(this.#out > 0 ? 0 : Math.PI);
    for (let n = 0; n < 220; n++) this.#fall!.step(0.05, QUIET);
    this.#busy = 0;
    this.#down = ASLEEP;
    this.#poseAll();
  }

  place(name: string, into: Vector3): Vector3 {
    const spot = this.#fleet.head.spots[name];
    if (!spot) throw new Error(`印 ${name} がない`);
    const { at } = this.#fleet.head.joints[spot.bone]!;
    into.set(at[0] + spot.at[0], at[1] + spot.at[1], at[2] + spot.at[2]);
    return into.applyMatrix4(this.#poses[spot.bone]!);
  }

  step(secs: number): void {
    this.#clock += secs;
    this.#shine(secs);
    if (this.#busy <= 0) return;
    this.#busy -= this.#fall || this.#hurt < 0.35 ? secs : 0;
    if (this.#fall) this.#falling(this.#fall, secs);
    else {
      this.#swung(secs);
      this.#deform();
      this.#dangle(secs);
    }
    for (const loose of this.#loose) if (!loose.still) this.#tumble(loose, secs);
    this.#poseAll();
  }

  draw(halos: Halos, beams: Beams, flash: number): void {
    this.#lights.draw(halos, beams, flash, this.#gone);
  }

  goneAt(name: string): number {
    return this.#gone[this.#fleet.head.spots[name]!.bone]!;
  }

  #covers(sight: Sight): boolean {
    const { x, z, post } = this.#spot;
    if (post === "tower") return sight.passes(x, z, SPREAD);
    return sight.hides({ x, z, wide: MAST, low: 2, high: this.#high }, this.#hidden);
  }

  veil(sight: Sight, secs: number): void {
    const { post } = this.#spot;
    this.#hidden = !this.#fall && this.#covers(sight);
    for (const limb of this.#truss.limbs) {
      const was = this.#gone[limb.bone]!;
      if (!this.#hidden && was === 0) continue;
      const hidden = this.#hidden && (post === "pylon" || this.#between(limb, sight, was > 0));
      const gone = faded(was, hidden, secs);
      this.#gone[limb.bone] = gone;
      this.#fleet.hide(this.#row, limb.bone, gone);
    }
  }

  #between({ a, b, c, lo, hi }: Limb, sight: Sight, hidden: boolean): boolean {
    const { x, z } = this.#spot;
    if (c >= 0) {
      const [u, w] = [x + (lo[0] + hi[0]) / 2, z + (lo[2] + hi[2]) / 2];
      const wide = Math.max(hi[0] - lo[0], hi[2] - lo[2]) / 2;
      return sight.hides({ x: u, z: w, wide, low: lo[1], high: hi[1] }, hidden);
    }
    const [from, to] = [a, b].map((n): V3 => {
      const [u, y, w] = this.#truss.spot(n);
      return [x + u, y, z + w];
    }) as [V3, V3];
    return sight.crossed(from, to, hidden ? THICK.gone : THICK.here);
  }

  #shine(secs: number): void {
    const charged = this.#charge > 0 && !this.#fall;
    if (charged && this.#dice.next() < secs * 9) this.#crackle();
    if (this.#down !== null) this.#down += secs;
    const age = this.#fall?.age ?? null;
    this.#lights.step(secs, { hurt: this.#hurt, charged, age, down: this.#down }, this.#effects);
  }

  #crackle(): void {
    const names = Object.keys(this.#fleet.head.spots).filter((name) => name.startsWith("horn."));
    if (names.length < 2) return;
    const from = Math.floor(this.#dice.next() * names.length);
    const to = (from + 1 + Math.floor(this.#dice.next() * 2)) % names.length;
    this.#effects.arc(
      this.place(names[from]!, new Vector3()),
      this.place(names[to]!, new Vector3()),
      0.45,
    );
  }

  #swung(secs: number): void {
    const { slow, quick, give } = this.#frailty;
    const tired = Math.max(0, this.#hurt - 0.3);
    const ways = [this.#slow, this.#quick] as const;
    ways.forEach((pair, n) => {
      const pace = n ? quick : slow;
      const damp = n ? 0.09 : 0.05 - tired * 0.03;
      const steps = Math.ceil(secs / 0.008);
      const h = secs / steps;
      pair.forEach((wave, axis) => {
        const gust = Math.sin(this.#clock * pace * (0.93 + axis * 0.11) + axis * 1.7);
        const push = tired * give * pace * pace * (n ? 0.012 : 0.05) * gust;
        for (let i = 0; i < steps; i++) {
          wave.v += (push - pace * pace * wave.a - 2 * damp * pace * wave.v) * h;
          wave.a += wave.v * h;
        }
      });
    });
    const ease = 1 - Math.exp(-secs * 3.4);
    this.#leant += (this.#lean - this.#leant) * ease * 0.5;
    this.#bent.forEach((by, n) => (this.#bent[n] = by + (this.#bend[n]! - by) * ease));
    if (this.#hurt < 0.5 || this.#dice.next() > secs * this.#hurt * 0.55) return;
    this.#jolted(0.004);
    const hung = this.#hung[Math.floor(this.#dice.next() * this.#hung.length)];
    if (!hung) return;
    const [x, y, z] = this.#truss.spot(hung.hinge);
    this.#effects.sparks({
      x: this.#spot.x + x,
      y,
      z: this.#spot.z + z,
      dirY: -0.3,
      spread: 0.9,
      speed: 22,
      count: 12,
      size: 1,
    });
  }

  #deform(): void {
    const { at, rest, nodes } = this.#truss;
    const high = this.#high;
    const { pins, knee } = this.#build;
    const { hinge } = this.#frailty;
    const [sx, sz] = this.#slow as [Wave, Wave];
    const [qx, qz] = this.#quick as [Wave, Wave];
    const leg = this.#bent.findIndex((by) => by > 0.01);
    const lean = this.#leant;
    const [tiltX, tiltZ] = [this.#tips * lean, (leg < 0 ? 0 : RING[leg]![1]) * lean * 0.5];
    for (let k = 0; k < nodes * 3; k += 3) {
      const [x, y, z] = [rest[k]!, rest[k + 1]!, rest[k + 2]!];
      const u = y / high;
      const bow = u ** 1.8;
      const whip = u * u * (u - 0.78) * 6;
      const stiff = clamp((y - pins) / (hinge - pins), 0, 1);
      at[k] = x + tiltX * y * stiff + sx.a * bow + qx.a * whip;
      at[k + 1] = y - (tiltX * x + tiltZ * z) * stiff;
      at[k + 2] = z + tiltZ * y * stiff + sz.a * bow + qz.a * whip;
      if (Math.abs(y - knee) > 0.5) continue;
      const own = RING.findIndex(([a, b]) => a * x > 1 && b * z > 1);
      if (own < 0) continue;
      at[k]! += RING[own]![0] * this.#bent[own]!;
      at[k + 2]! += RING[own]![1] * this.#bent[own]!;
    }
  }

  #dangle(secs: number): void {
    const { at, go } = this.#truss;
    const steps = Math.ceil(secs / 0.006);
    const h = secs / steps;
    for (const { node, hinge, long } of this.#hung) {
      const [n, m] = [node * 3, hinge * 3];
      for (let i = 0; i < steps; i++) {
        const was = [at[n]!, at[n + 1]!, at[n + 2]!];
        go[n + 1]! -= HEAVY * h;
        for (let j = 0; j < 3; j++) at[n + j]! += go[n + j]! * h;
        const off = [0, 1, 2].map((j) => at[n + j]! - at[m + j]!);
        const by = long / (Math.hypot(...off) || 1);
        for (let j = 0; j < 3; j++) {
          at[n + j] = at[m + j]! + off[j]! * by;
          go[n + j] = ((at[n + j]! - was[j]!) / h) * (1 - h * 0.35);
        }
      }
    }
  }

  #flat({ out, turn }: Loose, share: number): Quaternion {
    const now = out.clone().applyQuaternion(turn);
    const down = UP.clone().multiplyScalar(now.y >= 0 ? 1 : -1);
    const lay = new Quaternion().setFromUnitVectors(now, down).multiply(turn);
    return turn.clone().slerp(lay, share);
  }

  #tumble(loose: Loose, secs: number): void {
    const { at, go, spin, turn } = loose;
    go.y -= HEAVY * secs;
    go.multiplyScalar(1 - secs * 0.16);
    at.addScaledVector(go, secs);
    const by = spin.length() * secs;
    if (by > 1e-5)
      turn.premultiply(new Quaternion().setFromAxisAngle(spin.clone().normalize(), by));
    const base = (atSea(at.x, at.z) ? SEA.deep : 0) + 0.3;
    if (at.y < base) {
      const hard = -go.y;
      at.y = base;
      go.set(go.x * 0.45, hard > 5 ? hard * 0.16 : 0, go.z * 0.45);
      spin.multiplyScalar(0.3);
      turn.copy(this.#flat(loose, hard > 5 ? 0.6 : 1));
      if (hard > 5) {
        const { x, z } = at;
        this.#effects.puff({ x, y: 1, z, size: 9 });
        this.#effects.rubble({ x, y: 1, z, spread: 1, speed: 18, count: 8, size: 0.8 });
        this.#effects.thud(x, z, 2);
      } else loose.still = true;
    }
    this.#laid(loose);
  }

  #laid({ limb, at, turn, heart }: Loose): void {
    const pose = this.#poses[limb.bone]!;
    pose.makeRotationFromQuaternion(turn);
    const off = heart.clone().applyQuaternion(turn);
    pose.setPosition(at.x - off.x, at.y - off.y, at.z - off.z);
    this.#fleet.lay(this.#row, limb.bone, pose);
  }

  #falling(fall: Collapse, secs: number): void {
    this.#spare = { snaps: 2, strikes: 2 };
    fall.step(secs, {
      snap: (x, y, z) => this.#snapped(x, y, z),
      strike: (x, z, speed, heft) => this.#struck(x, z, speed, heft),
      buckle: (x, z) => this.#buckled(x, z),
    });
    this.#fell(fall);
    if (this.#spot.post === "tower") this.#raze(fall);
    this.#surge.step(secs);
  }

  razed(): Raze[] {
    const hits = this.#hits;
    this.#hits = [];
    return hits;
  }

  trod(): Foot[] {
    const trod = this.#trod;
    this.#trod = [];
    return trod;
  }

  shot(feet: readonly Way[]): Shot | null {
    if (!this.#fall || this.#spot.post !== "tower" || this.#busy <= 0) return null;
    return finale(this.#spot, this.#way, this.#fall.age, feet);
  }

  #raze({ age }: Collapse): void {
    if (age < 1) return;
    const { nodes, at, rest } = this.#truss;
    const [, neck] = this.#build.waist;
    const face = Math.atan2(this.#way.z, this.#way.x);
    for (let n = 0, k = 0; n < nodes; n++, k += 3) {
      const y = at[k + 1]!;
      if (y > CRUSHES.high) continue;
      const [x, z] = [this.#spot.x + at[k]!, this.#spot.z + at[k + 2]!];
      const slack = Math.abs(rest[k + 1]! - neck) < 14 ? CRUSHES.deck : CRUSHES.slack;
      for (const lot of lotsNear(x, z, slack)) {
        if (lot.h < y || this.#razed.has(lot.id)) continue;
        if (nearestIn(lot, x, z).far > slack) continue;
        this.#razed.add(lot.id);
        this.#hits.push({ lot: lot.id, face: face + this.#dice.between(-0.7, 0.7) });
      }
    }
  }

  #snapped(x: number, y: number, z: number): void {
    if (this.#spare.snaps-- <= 0) return;
    const at = { x: this.#spot.x + x, y, z: this.#spot.z + z };
    this.#effects.sparks({ ...at, dirY: 0.2, spread: 1.3, speed: 42, count: 14, size: 1.3 });
    if (this.#dice.next() < 0.3) this.#effects.flash(at.x, at.y, at.z, 9);
  }

  #struck(u: number, w: number, speed: number, heft: number): void {
    if (speed < 9) return;
    const [x, z] = [this.#spot.x + u, this.#spot.z + w];
    this.#trod.push({ x, z, radius: clamp(3 + heft * 0.7, 4, 9) });
    if (this.#spare.strikes-- <= 0) return;
    const size = clamp(4 + speed * 0.13 + heft * 0.9, 5, 20);
    const dice = this.#dice;
    const [driftX, driftZ] = [this.#way.x, this.#way.z].map(
      (by) => by * speed * 0.16 + dice.between(-8, 8),
    ) as [number, number];
    if (atSea(x, z)) {
      this.#splash(x, z, size, speed);
      return;
    }
    this.#effects.puff({ x, y: size * 0.62, z, size, driftX, driftZ });
    this.#effects.rubble({ x, y: 1, z, spread: 1, speed: speed * 0.45, count: 5, size: 1.2 });
    if (heft > 4) this.#effects.scar({ x, z, size: size * 0.7, kind: "crack" });
    this.#effects.thud(x, z, Math.min(3, speed * heft * 0.012));
  }

  #splash(x: number, z: number, size: number, speed: number): void {
    const y = SEA.level + size * 0.7;
    for (const up of [0.5, 1])
      this.#effects.puff({
        x,
        y,
        z,
        size: size * (1.3 - up * 0.3),
        driftY: speed * 0.55 * up,
        driftX: this.#way.x * speed * 0.1,
        secs: 2.6,
        tone: "steam",
      });
    this.#effects.thud(x, z, 2);
  }

  #fell(fall: Collapse): void {
    if (this.#crashed > 1) return;
    const { x, z } = this.#spot;
    const share = Math.sqrt(this.#high / 210);
    const first = this.#crashed === 0;
    const reach = this.#high * 0.2;
    const spent = { x: this.#way.x * reach, z: this.#way.z * reach };
    const hit = first ? fall.landed : fall.lean > 1.3 ? spent : null;
    if (!hit) return;
    this.#crashed++;
    this.#down ??= 0;
    const [u, w] = [x + hit.x, z + hit.z];
    this.#effects.thud(u, w, 10);
    this.#effects.shock(u, 0, w, this.#high * 0.16);
    for (const { up, on, size, rise } of first ? BILLOWS : BILLOWS.slice(0, 1))
      this.#effects.puff({
        x: u + this.#way.x * on * share,
        y: up * share,
        z: w + this.#way.z * on * share,
        size: size * share,
        driftX: this.#way.x * 8,
        driftY: rise,
        driftZ: this.#way.z * 8,
        secs: 5.5,
      });
    if (first && share === 1) this.#surge.streets(u, w, 24, 80);
    this.#surge.avenue(u, 6 + 17 * share, 125 * share);
  }

  #poseAll(): void {
    const gone = new Set(this.#loose.map(({ limb }) => limb.bone));
    for (const limb of this.#truss.limbs) {
      if (gone.has(limb.bone)) continue;
      this.#pose(limb);
      this.#fleet.lay(this.#row, limb.bone, this.#poses[limb.bone]!);
    }
    this.#lights.place((name, into) => this.place(name, into));
  }

  #pose(limb: Limb): void {
    this.#truss.pose(limb, this.#raw);
    const pose = this.#poses[limb.bone]!.fromArray(this.#raw);
    pose.elements[12]! += this.#spot.x;
    pose.elements[14]! += this.#spot.z;
    if (this.#fall && limb.rigid) this.#squash(limb, pose);
  }

  #squash({ lo, hi }: Limb, pose: Matrix4): void {
    let [low, top] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    const e = pose.elements;
    for (let n = 0; n < 8; n++) {
      const [x, y, z] = [n & 1 ? hi[0] : lo[0], n & 2 ? hi[1] : lo[1], n & 4 ? hi[2] : lo[2]];
      const at = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!;
      low = Math.min(low, at);
      top = Math.max(top, at);
    }
    const base = atSea(e[12]!, e[14]!) ? SEA.deep : 0.1;
    if (low >= base) return;
    const s = Math.max(0.16, (top - base) / (top - low));
    for (const k of [1, 5, 9, 13]) e[k]! *= s;
    e[13]! += base - low * s;
  }
}
