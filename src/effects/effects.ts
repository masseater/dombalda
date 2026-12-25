import { Group, Vector3 } from "three/webgpu";
import type {
  Camera,
  DataArrayTexture,
  DirectionalLight,
  Object3D,
  WebGPURenderer,
} from "three/webgpu";
import { lamps, type Quality, type V } from "#/render/index.ts";
import { Blows, type Blow } from "./blows.ts";
import { Bolts } from "./bolts.ts";
import { Chunks } from "./chunks.ts";
import { Clouds, type CloudLook } from "./clouds.ts";
import { Debris, type Burst, type Crumbs } from "./debris.ts";
import { Dice } from "./dice.ts";
import { Gathers, type Gather } from "./gathers.ts";
import { Glints } from "./glints.ts";
import { Lamps, type Lamp } from "./lamps.ts";
import { Masses, type Blaze, type Puff } from "./masses.ts";
import { Peels, type Peel } from "./peels.ts";
import { openMarks, openPlumes } from "./plume.ts";
import { Ribbons } from "./ribbons.ts";
import { MARK, Scars } from "./scars.ts";
import { dustSkin } from "./skin.ts";
import { Stand, type Fighter } from "./stand.ts";
import { Sweeps, type Sweep } from "./sweeps.ts";
import { POWDER, Trails } from "./trails.ts";

export interface Scar {
  x: number;
  z: number;
  size: number;
  face?: number;
  kind: "crack" | "crater" | "scorch" | "drag";
}

export type Streak = "dust" | "sparks" | "arc";

const SHOWER = 1.6;
const FLAME: V = [1, 0.52, 0.2];
const WELD: V = [1, 0.8, 0.55];
const ELECTRIC: V = [0.78, 0.93, 1];
const HEADLIGHT: V = [1, 0.84, 0.6];
const BEAM = 1.8;
const FLICKER = 0.07;
const FEEL = 62;
const TAPS: Record<Quality, number> = { low: 1, mid: 2, high: 4 };

export class Effects {
  readonly object: Object3D = new Group();
  shake = 0;
  readonly thuds: { x: number; z: number; power: number }[] = [];
  readonly #dice = new Dice(20261);
  readonly #lamps: Lamps;
  readonly #clouds: Clouds;
  readonly #masses: Masses;
  readonly #glints: Glints;
  readonly #chunks: Chunks;
  readonly #scars: Scars;
  readonly #ribbons: Ribbons;
  readonly #trails: Trails;
  readonly #bolts: Bolts;
  readonly #blows: Blows;
  readonly #debris: Debris;
  readonly #sweeps: Sweeps;
  readonly #gathers: Gathers;
  readonly #peels: Peels;
  readonly #stand = new Stand();
  readonly #eye = this.#stand.eye;
  #secs = 1 / 60;

  private constructor(look: CloudLook, marks: DataArrayTexture, quality: Quality) {
    const dice = this.#dice;
    const share = quality === "low" ? 0.5 : 1;
    this.#lamps = new Lamps(quality === "low" ? 1 : 3);
    this.#scars = new Scars(60 * share, marks, look.sun, dice, 1);
    this.#ribbons = new Ribbons(5000 * share, 4);
    this.#clouds = new Clouds(500 * share, look, this.#stand, dice, 5);
    this.#masses = new Masses(this.#clouds, this.#scars, this.#stand, dice);
    this.#glints = new Glints(1200 * share, dice, 6);
    this.#chunks = new Chunks(900 * share, dice);
    this.#trails = new Trails();
    this.#bolts = new Bolts(dice);
    this.#blows = new Blows(this.#glints, this.#lamps, this.#masses, dice);
    this.#debris = new Debris(this.#chunks, this.#trails, this.#eye, dice);
    this.#sweeps = new Sweeps(this.#glints, this.#stand, dice);
    this.#gathers = new Gathers(this.#chunks, this.#glints, this.#lamps, dice);
    this.#peels = new Peels(this.#chunks, this.#masses, this.#glints, this.#scars, dice);
    this.object.add(
      this.#scars.mesh,
      this.#ribbons.mesh,
      this.#clouds.mesh,
      this.#glints.mesh,
      ...this.#chunks.objects,
      ...this.#lamps.objects,
    );
  }

  static async open(
    renderer: WebGPURenderer,
    quality: Quality = "high",
    sun: DirectionalLight | null = null,
  ): Promise<Effects> {
    const [sheets, marks] = await Promise.all([
      openPlumes(renderer, quality === "low" ? 1 : 0),
      openMarks(),
    ]);
    const look = { sheets, skin: dustSkin(renderer), sun, taps: TAPS[quality] };
    return new Effects(look, marks, quality);
  }

  puff(puff: Puff): void {
    this.#masses.puff(puff);
  }

  rubble(burst: Burst): void {
    this.#debris.rubble(burst);
  }

  glass(burst: Burst): void {
    this.#debris.glass(burst);
  }

  crumbs(crumbs: Crumbs): void {
    this.#debris.crumbs(crumbs);
  }

  sweep(owner: object, sweep: Sweep): void {
    this.#sweeps.add(owner, sweep, this.#secs);
  }

  gather(owner: object, gather: Gather): void {
    this.#gathers.pull(owner, gather);
  }

  peel(peel: Peel): void {
    this.#peels.start(peel);
  }

  sparks(burst: Burst): void {
    const { x, y, z, size, count } = burst;
    this.#debris.scatter(
      { ...burst, count: count * SHOWER },
      [0.2, 1.15, 1],
      ([dx, dy, dz], way) => {
        this.#glints.spark({
          at: [x + dx * 0.4, y + dy * 0.4, z + dz * 0.4],
          way,
          size: size * this.#dice.roll(0.06, 0.15),
          secs: 0.14 + 0.8 * this.#dice.roll(0, 1) ** 2.2,
        });
      },
    );
  }

  fire(blaze: Blaze): void {
    const { x, y, z, size, secs = 1.4 } = blaze;
    this.#lamps.add([x, y + size * 0.4, z], FLAME, size * size * 6, 0.3 + secs * 0.2);
    this.#masses.fire(blaze);
    this.sparks({ x, y, z, dirY: 0.4, spread: 1.2, speed: size * 3, count: 14 + size, size: 1 });
  }

  impact(blow: Blow): void {
    this.#blows.strike(blow, this.#eye);
  }

  scar({ x, z, size, face, kind }: Scar): void {
    this.#scars.add(MARK[kind], x, z, size, face);
  }

  flash(x: number, y: number, z: number, size: number): void {
    this.#lamps.add([x, y, z], WELD, size * size * 4, 0.14);
    this.#glints.flare({ at: [x, y, z], size: size * 0.6, secs: FLICKER, ahead: size * 0.5 });
  }

  shock(x: number, y: number, z: number, size: number): void {
    const low = 1 - y / (size * 0.5);
    if (low > 0) this.#masses.ring(x, z, size * (0.6 + low * 0.4), "concrete", 2.2);
  }

  arc(from: Vector3, to: Vector3, wide: number): void {
    this.#bolts.add([from.x, from.y, from.z], [to.x, to.y, to.z], wide);
    this.#lamps.add([to.x, to.y + 3, to.z], ELECTRIC, 420 * wide, 0.22);
  }

  trail(owner: object, { x, y, z }: Vector3, wide: number, streak: Streak): void {
    const gone = this.#trails.add(owner, [x, y, z], wide);
    if (streak === "dust" || !gone) return;
    const [dx, dy, dz] = gone;
    const pace = Math.hypot(dx, dy, dz) / this.#secs;
    if (pace < 2) return;
    if (streak === "arc") {
      this.#bolts.add([x - dx * 2, y - dy * 2, z - dz * 2], [x, y, z], wide * 0.6, 0.12);
      return;
    }
    const k = 1 / Math.max(0.01, Math.hypot(dx, dy, dz));
    this.sparks({
      x,
      y,
      z,
      dirX: dx * k * 0.6,
      dirY: 0.3,
      dirZ: dz * k * 0.6,
      spread: 0.4,
      speed: Math.min(60, pace * 0.7),
      count: Math.max(1, Math.round(this.#secs * 160)),
      size: 1,
    });
  }

  shine(lamp: Lamp): void {
    this.#lamps.shine(lamp);
  }

  #headlit(subject: Vector3, wide: number): void {
    const [dx, dz] = [subject.x - this.#eye.x, subject.z - this.#eye.z];
    const k = (wide * 0.9) / Math.max(1, Math.hypot(dx, dz));
    this.shine({
      x: subject.x + dx * k,
      y: subject.y + wide * 0.4,
      z: subject.z + dz * k,
      tint: HEADLIGHT,
      power: wide * wide * BEAM * lamps.value,
    });
  }

  thud(x: number, z: number, power: number): void {
    this.thuds.push({ x, z, power });
    const far = Math.max(0, Math.hypot(x - this.#eye.x, z - this.#eye.z) - FEEL);
    this.shake = Math.min(1, this.shake + (power * 0.1) / (1 + (far / FEEL) ** 2));
  }

  shown(x: number, y: number, z: number): number {
    return this.#stand.shown(x, y, z);
  }

  step(
    secs: number,
    camera: Camera,
    subject: Vector3 | null = null,
    wide = 15,
    foe: Fighter | null = null,
  ): void {
    this.#secs = Math.max(secs, 1 / 240);
    this.thuds.length = 0;
    this.shake = Math.max(0, this.shake - secs * 1.8);
    this.#stand.see(camera, subject && { at: subject, wide }, foe);
    const eye = this.#eye;
    this.#debris.step(secs);
    this.#gathers.step(secs);
    this.#peels.step(secs);
    this.#masses.step(secs);
    this.#clouds.step(secs);
    this.#glints.step(secs);
    this.#lamps.step(secs);
    this.#scars.step(secs);
    this.#trails.step(secs);
    this.#sweeps.step(secs);
    this.#bolts.step(secs);
    this.#chunks.step(
      secs,
      (at, z, long, speed) => {
        this.#masses.thump(at, z, long, speed);
      },
      (chunk) => {
        const { x, y, z, size } = chunk;
        this.#trails.add(chunk, [x, y, z], Math.max(...size) * 0.5, POWDER);
      },
    );
    const { elements } = camera.projectionMatrix;
    const lens = (elements[0]! * elements[5]! * Math.PI) / 4;
    if (subject && lamps.value > 0) this.#headlit(subject, wide);
    this.#clouds.look({ eye, lens }, secs);
    this.#clouds.write(this.#lamps.shone);
    this.#lamps.dim();
    this.#glints.write(eye);
    this.#chunks.write(eye, this.#stand);
    this.#scars.write();
    this.#ribbons.begin();
    this.#trails.draw(this.#ribbons, eye);
    this.#sweeps.draw(this.#ribbons, eye);
    this.#gathers.draw(this.#ribbons, eye);
    this.#bolts.draw(this.#ribbons);
    this.#ribbons.end();
  }

  clear(): void {
    for (const each of [
      this.#clouds,
      this.#glints,
      this.#lamps,
      this.#scars,
      this.#trails,
      this.#bolts,
      this.#chunks,
      this.#debris,
      this.#sweeps,
      this.#gathers,
      this.#peels,
    ])
      each.clear();
    this.shake = 0;
  }
}
