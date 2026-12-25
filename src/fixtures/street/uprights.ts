import { Matrix4, Vector3 } from "three/webgpu";
import type { Fleet } from "#/cast/index.ts";
import { lotsNear, nearestIn } from "#/rules/index.ts";
import type { Foot } from "../convoy.ts";
import { faded } from "../sight.ts";
import type { Sight } from "../sight.ts";
import { HEAVY } from "../truss.ts";
import { leapAt } from "./hops.ts";
import type { Stand } from "./layout.ts";

interface Upright extends Stand {
  size: number;
  body: Matrix4;
  top: Matrix4;
  axis: Vector3;
  tilt: number;
  spin: number;
  rest: number;
  state: "up" | "falls" | "down";
  worn: string;
  hidden: boolean;
  gone: number;
  sway: Sway;
}

interface Sway {
  x: number;
  z: number;
  goX: number;
  goZ: number;
}

export interface Give {
  by: number;
  beats: number;
  drags: number;
}

interface Breed {
  long: number;
  wide: number;
  flat: number;
  gives?: Give;
}

const UP = new Vector3(0, 1, 0);
const GONE = new Matrix4().makeScale(0, 0, 0);
const TURNS = [0, 0.7, -0.7, 1.3, -1.3, 1.9, -1.9] as const;
const STRIDE = 1.5;
const PUSH = 1.3;
const BOWS = 0.3;
const STILL = 0.002;

function openTo(x: number, z: number, turn: number, long: number): number {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  for (let far = STRIDE; far < long; far += STRIDE) {
    const [u, w] = [x + c * far, z + s * far];
    if (lotsNear(u, w, 0).some((lot) => nearestIn(lot, u, w).far === 0)) return far - STRIDE;
  }
  return long;
}

export class Uprights {
  readonly long: number;
  readonly #fleet: Fleet;
  readonly #flat: number;
  readonly #wide: number;
  readonly #gives: Give | undefined;
  readonly #swaying = new Set<number>();
  readonly #bow = new Vector3();
  readonly #each: readonly Upright[];
  readonly #pivot: Vector3;
  readonly #turned = new Matrix4();

  constructor(
    fleet: Fleet,
    stands: readonly (Stand & { size?: number })[],
    { long, wide, flat, gives }: Breed,
  ) {
    this.long = long;
    this.#gives = gives;
    this.#wide = wide;
    this.#fleet = fleet;
    this.#flat = flat;
    this.#pivot = new Vector3(...fleet.head.joints[1]!.at);
    this.#each = stands.map(({ x, z, face, size = 1 }) => ({
      x,
      z,
      face,
      size,
      body: new Matrix4()
        .makeRotationY(-face)
        .scale(new Vector3(size, size, size))
        .setPosition(x, 0, z),
      top: new Matrix4(),
      axis: new Vector3(1, 0, 0),
      tilt: 0,
      spin: 0,
      rest: flat,
      state: "up",
      worn: "",
      hidden: false,
      gone: 0,
      sway: { x: 0, z: 0, goX: 0, goZ: 0 },
    }));
    this.#each.forEach((one, row) => {
      fleet.lay(row, 0, one.body);
      this.#lay(one, row);
      fleet.show(row, true);
    });
  }

  stands(row: number): boolean {
    return this.#each[row]!.state === "up";
  }

  falls(row: number): boolean {
    return this.#each[row]!.state === "falls";
  }

  tread({ x, z, radius }: Foot): number[] {
    const felled: number[] = [];
    this.#each.forEach((one, row) => {
      if (one.state !== "up" || Math.hypot(one.x - x, one.z - z) > radius) return;
      this.#fell(one, Math.atan2(one.z - z, one.x - x));
      felled.push(row);
    });
    return felled;
  }

  shaken(x: number, z: number, power: number): void {
    const gives = this.#gives;
    if (!gives) return;
    this.#each.forEach((one, row) => {
      const [u, w] = [one.x - x, one.z - z];
      const far = Math.hypot(u, w);
      const push = (leapAt(power, far) * gives.by) / Math.max(1, far);
      if (push === 0 || one.state !== "up") return;
      one.sway.goX += u * push;
      one.sway.goZ += w * push;
      this.#swaying.add(row);
    });
  }

  #sways(row: number, { beats, drags }: Give, secs: number): void {
    const one = this.#each[row]!;
    const { sway } = one;
    const pull = (beats * Math.PI * 2) ** 2;
    sway.goX -= (sway.x * pull + sway.goX * drags) * secs;
    sway.goZ -= (sway.z * pull + sway.goZ * drags) * secs;
    sway.x += sway.goX * secs;
    sway.z += sway.goZ * secs;
    const over = Math.hypot(sway.x, sway.z) / BOWS;
    if (over > 1) {
      sway.x /= over;
      sway.z /= over;
    }
    const moves = Math.hypot(sway.x, sway.z) + Math.hypot(sway.goX, sway.goZ) / (beats * 6);
    if (one.state !== "up" || moves < STILL) {
      Object.assign(sway, { x: 0, z: 0, goX: 0, goZ: 0 });
      this.#swaying.delete(row);
    }
    this.#lay(one, row);
  }

  #fell(one: Upright, away: number): void {
    const { long } = this;
    const ways = TURNS.map((by) => {
      const turn = away + by;
      return { turn, free: openTo(one.x, one.z, turn, long) };
    });
    const { turn, free } =
      ways.find((way) => way.free >= long) ?? ways.toSorted((a, b) => b.free - a.free)[0]!;
    one.axis.set(Math.sin(turn), 0, -Math.cos(turn)).applyAxisAngle(UP, one.face);
    one.rest = Math.min(this.#flat, Math.asin(Math.min(1, free / long)));
    one.spin = PUSH;
    one.state = "falls";
  }

  gone(row: number): number {
    return this.#each[row]!.gone;
  }

  #veil(one: Upright, row: number, sight: Sight, secs: number): void {
    const { x, z, size, state } = one;
    const pillar = { x, z, wide: this.#wide * size, low: 1, high: this.long * size };
    one.hidden = state === "up" && sight.hides(pillar, one.hidden);
    const gone = faded(one.gone, one.hidden, secs);
    if (gone === one.gone) return;
    one.gone = gone;
    this.#fleet.head.joints.forEach((_, bone) => {
      if (bone > 0) this.#fleet.hide(row, bone, gone);
    });
  }

  step(secs: number, sight: Sight): number[] {
    const landed: number[] = [];
    if (this.#gives) for (const row of this.#swaying) this.#sways(row, this.#gives, secs);
    this.#each.forEach((one, row) => {
      this.#veil(one, row, sight, secs);
      if (one.state !== "falls") return;
      one.spin += ((1.5 * HEAVY) / this.long) * Math.sin(one.tilt + 0.02) * secs;
      one.tilt = Math.min(one.rest, one.tilt + one.spin * secs);
      if (one.tilt >= one.rest) {
        one.state = "down";
        landed.push(row);
      }
      this.#lay(one, row);
    });
    return landed;
  }

  wear(row: number, worn: string): void {
    const one = this.#each[row]!;
    if (one.worn === worn) return;
    one.worn = worn;
    this.#lay(one, row);
  }

  #lay({ body, top, axis, tilt, worn, face, sway }: Upright, row: number): void {
    const { x, y, z } = this.#pivot;
    top.copy(body).multiply(this.#turned.makeTranslation(x, y, z));
    const bows = Math.hypot(sway.x, sway.z);
    if (bows > 0) {
      const bow = this.#bow.set(sway.z / bows, 0, -sway.x / bows).applyAxisAngle(UP, face);
      top.multiply(this.#turned.makeRotationAxis(bow, bows));
    }
    top.multiply(this.#turned.makeRotationAxis(axis, tilt));
    top.multiply(this.#turned.makeTranslation(-x, -y, -z));
    this.#fleet.head.joints.forEach(({ name }, bone) => {
      if (bone > 0) this.#fleet.lay(row, bone, bone === 1 || name === worn ? top : GONE);
    });
  }

  up(row: number, high: number, into: Vector3): Vector3 {
    return into.set(0, high, 0).applyMatrix4(this.#each[row]!.top);
  }

  place(row: number, name: string, into: Vector3): Vector3 {
    const { joints, spots } = this.#fleet.head;
    const spot = spots[name];
    const joint = spot ? joints[spot.bone]! : joints.find((each) => each.name === name)!;
    const [x, y, z] = spot?.at ?? [0, 0, 0];
    into.set(joint.at[0] + x, joint.at[1] + y, joint.at[2] + z);
    return into.applyMatrix4(this.#each[row]!.top);
  }
}
