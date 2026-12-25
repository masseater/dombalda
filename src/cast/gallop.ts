import { Vector3 } from "three/webgpu";
import { clamp, ease, mix, mixTurn } from "#/math.ts";
import type { Walker } from "./stride.ts";

export interface Paw {
  readonly name: string;
  x: number;
  z: number;
  readonly walk: number;
  readonly run: number;
  readonly lift: number;
  readonly reach: number;
}

export interface Rhythm {
  readonly long: number;
  readonly share: number;
}

export interface Paces {
  readonly walk: Rhythm;
  readonly run: Rhythm;
  readonly from: number;
  readonly to: number;
}

export interface Plant {
  readonly paw: Paw;
  readonly at: Vector3;
  face: number;
  swing: number;
  aloft: boolean;
  struck: boolean;
}

interface Held extends Plant {
  readonly from: Vector3;
  fromFace: number;
  secs: number;
  high: number;
  fresh: boolean;
}

const STILL = 3;
const turned = (value: number) => value - Math.floor(value);

export class Gallop {
  readonly plants: readonly Plant[];
  phase = 0;
  rush = 0;
  readonly #held: Held[];
  readonly #paces: Paces;
  readonly #goal = new Vector3();
  #placed = false;

  constructor(paws: readonly Paw[], paces: Paces) {
    this.#paces = paces;
    this.#held = paws.map((paw) => ({
      paw,
      at: new Vector3(),
      from: new Vector3(),
      face: 0,
      fromFace: 0,
      swing: 1,
      secs: 0,
      high: paw.lift,
      aloft: false,
      struck: false,
      fresh: true,
    }));
    this.plants = this.#held;
  }

  reset(): void {
    this.#placed = false;
    this.phase = 0;
    this.rush = 0;
  }

  #find(name: string): Held {
    return this.#held.find(({ paw }) => paw.name === name)!;
  }

  #home({ x, z, face }: Walker, { paw }: Held, size: number): Vector3 {
    const [c, s] = [Math.cos(face), Math.sin(face)];
    return this.#goal.set(
      x + (paw.x * c - paw.z * s) * size,
      0,
      z + (paw.x * s + paw.z * c) * size,
    );
  }

  carry(name: string, at: Vector3, face: number): void {
    const plant = this.#find(name);
    plant.at.copy(at);
    plant.from.copy(at);
    plant.face = plant.fromFace = face;
    plant.aloft = true;
    plant.swing = 0;
    plant.secs = 0.22;
    plant.high = 0.6;
  }

  hop(name: string, secs: number, high: number): void {
    const plant = this.#find(name);
    this.#raise(plant, secs);
    plant.high = high;
  }

  plant(): void {
    for (const plant of this.#held) this.#land(plant);
  }

  #raise(plant: Held, secs: number): void {
    plant.from.copy(plant.at);
    plant.fromFace = plant.face;
    plant.aloft = true;
    plant.swing = 0;
    plant.secs = secs;
    plant.high = plant.paw.lift;
  }

  #land(plant: Held): void {
    plant.aloft = false;
    plant.struck = true;
    plant.fresh = true;
    plant.swing = 1;
    plant.at.y = 0;
  }

  step(body: Walker, size: number, secs: number, roam: boolean): readonly Plant[] {
    if (!this.#placed)
      for (const plant of this.#held) {
        plant.at.copy(this.#home(body, plant, size));
        plant.face = body.face;
        plant.aloft = false;
        plant.swing = 1;
      }
    this.#placed = true;
    const speed = Math.hypot(body.vx, body.vz) / size;
    const { walk, run, from, to } = this.#paces;
    const goal = roam ? ease((speed - from) / (to - from)) : 0;
    this.rush += (goal - this.rush) * Math.min(1, secs * 7);
    const long = mix(walk.long, run.long, this.rush);
    const share = mix(walk.share, run.share, this.rush);
    const going = roam && speed > STILL;
    if (going) this.phase = turned(this.phase + (speed * secs) / long);
    const loose = this.#held.some(({ aloft, swing }) => aloft && swing < 0.7);
    let [worst, most]: [Held | undefined, number] = [undefined, 1.7 * size];
    for (const plant of this.#held) {
      plant.struck = false;
      if (plant.aloft) {
        this.#swing(plant, body, size, secs, going ? speed : 0, long, share);
        continue;
      }
      const home = this.#home(body, plant, size);
      const gap = home.distanceTo(plant.at);
      if (going) {
        const at = turned(this.phase - mix(plant.paw.walk, plant.paw.run, this.rush));
        if (at < share) plant.fresh = false;
        if ((at >= share && !plant.fresh) || gap > plant.paw.reach * size)
          this.#raise(plant, ((1 - share) * long) / speed);
      } else {
        const twist = Math.abs(mixTurn(0, body.face - plant.face, 1)) * 6 * size;
        if (gap + twist > most) [worst, most] = [plant, gap + twist];
      }
    }
    if (worst && !loose) this.#raise(worst, 0.24 + 0.08 * size);
    return this.#held;
  }

  #swing(
    plant: Held,
    body: Walker,
    size: number,
    secs: number,
    speed: number,
    long: number,
    share: number,
  ): void {
    const left = speed > 0 ? Math.min(plant.secs, ((1 - share) * long) / speed) : plant.secs;
    plant.swing = Math.min(1, plant.swing + secs / Math.max(0.05, left));
    const goal = this.#home(body, plant, size);
    const rest = (1 - plant.swing) * left;
    const lead = speed > 0 ? (share * long * 0.5) / speed : 0;
    goal.x += body.vx * (rest + lead);
    goal.z += body.vz * (rest + lead);
    const s = ease(clamp(plant.swing * 1.06, 0, 1));
    plant.at.lerpVectors(plant.from, goal, s);
    const arc = Math.sin(Math.PI * plant.swing ** 0.8);
    plant.at.y = plant.from.y * (1 - s) + arc * plant.high * size;
    plant.face = mixTurn(plant.fromFace, body.face, s);
    if (plant.swing >= 1) this.#land(plant);
  }
}
