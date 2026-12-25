import { Vector3 } from "three/webgpu";
import { LIVERY } from "#/cast/index.ts";
import type { Fleet } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { lamps, lin } from "#/render/index.ts";
import type { V } from "#/render/index.ts";
import type { Dice, PostSpot } from "#/rules/index.ts";
import type { Beams } from "./beams.ts";
import { lampOut, WARM } from "./floods.ts";
import type { Halos } from "./halos.ts";

export interface Plight {
  hurt: number;
  charged: boolean;
  age: number | null;
  down: number | null;
}

interface Lamp {
  name: string;
  bone: number;
  at: Vector3;
  out: number;
}

const DARKENS = { tower: 3.1, pylon: 1.1 } as const;
const FALLING = 1.25;
const LINGERS = 1.3;
const CLEARS = 3.4;
const BEAM = { tower: 74, pylon: 40 } as const;
const HALO = { tower: 3.4, pylon: 2.4 } as const;

export class Lights {
  readonly #fleet: Fleet;
  readonly #row: number;
  readonly #spot: PostSpot;
  readonly #dice: Dice;
  readonly #tint: V;
  readonly #floods: Lamp[] = [];
  readonly #flashes: Lamp[] = [];
  readonly #way = new Vector3();
  #dark = 0;
  #bright = 1;
  #haze = 0;
  #blink = 0;

  constructor(fleet: Fleet, row: number, spot: PostSpot, foe: boolean, dice: Dice) {
    this.#fleet = fleet;
    this.#row = row;
    this.#spot = spot;
    this.#dice = dice;
    this.#tint = lin(LIVERY[foe ? "foe" : "friend"].lamp);
    for (const [name, { bone }] of Object.entries(fleet.head.spots)) {
      const [kind, own = ""] = name.split(".");
      const lamp = { name, bone, at: new Vector3() };
      if (kind === "flood") this.#floods.push({ ...lamp, out: lampOut(spot.post, own) });
      if (kind === "flash") this.#flashes.push({ ...lamp, out: 2 });
    }
  }

  stir(by: number): void {
    this.#haze = Math.min(1, this.#haze + by);
  }

  place(find: (name: string, into: Vector3) => Vector3): void {
    for (const { name, at } of [...this.#floods, ...this.#flashes]) find(name, at);
  }

  step(secs: number, { hurt, charged, age, down }: Plight, effects: Effects): void {
    this.#haze *= Math.exp(-secs / CLEARS);
    const night = 0.34 + lamps.value * 0.66;
    const was = this.#dark;
    this.#blink = this.#flickers(secs, hurt);
    this.#dark = age === null ? this.#blink : Math.min(1, age / DARKENS[this.#spot.post]);
    this.#bright = night * (charged ? 1.5 : 1) * (this.#blink > 0 ? 0.3 : 1);
    if (age !== null) this.#bright = night * FALLING;
    if (down !== null) this.#bright = this.#dice.next() < 1 - down / LINGERS ? night * FALLING : 0;
    if (age !== null && down === null) this.#popped(was, effects);
    this.#fleet.worn(this.#row, Math.min(0.85, hurt * 0.8), this.#bright);
    this.#fleet.darken(this.#row, this.#dark);
  }

  #flickers(secs: number, hurt: number): number {
    const roll = this.#dice.next();
    if (this.#blink > 0) return roll < secs * 9 ? 0 : this.#blink;
    if (hurt < 0.45 || roll > secs * (hurt - 0.4) * 3) return 0;
    return this.#dice.between(0.2, 0.75);
  }

  #popped(was: number, effects: Effects): void {
    if (lamps.value < 0.3) return;
    for (const { at, out } of this.#floods) {
      if (out < was || out >= this.#dark) continue;
      const { x, y, z } = at;
      effects.sparks({ x, y, z, dirY: 0.6, spread: 1.1, speed: 24, count: 10, size: 1.1 });
      effects.flash(x, y, z, 7);
    }
  }

  draw(halos: Halos, beams: Beams, flash: number, gone: Float32Array): void {
    const night = lamps.value;
    const { x, z, post } = this.#spot;
    for (const { at, bone } of this.#flashes) {
      const bright = this.#bright * flash * (0.25 + night * 1.05);
      halos.put(at, HALO[post], this.#tint, bright * (1 - gone[bone]!));
    }
    for (const { at, out, bone } of this.#floods) {
      if (this.#dark >= out) continue;
      halos.put(at, HALO[post] * 0.8, WARM as unknown as V, night * 0.55 * (1 - gone[bone]!));
      if (at.y > 4) continue;
      const way = this.#way.set(x - at.x, 0, z - at.z).multiplyScalar(0.55);
      way.y = BEAM[post] * 0.78;
      beams.put(at, way.normalize(), BEAM[post], this.#haze * night);
    }
  }
}
