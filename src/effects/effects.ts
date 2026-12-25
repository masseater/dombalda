import { Group, Vector3 } from "three/webgpu";
import type {
  Camera,
  DataArrayTexture,
  DirectionalLight,
  Object3D,
  WebGPURenderer,
} from "three/webgpu";
import { clamp } from "#/math.ts";
import { lamps, type Quality, type V } from "#/render/index.ts";
import { Blows, type Blow } from "./blows.ts";
import { Bolts } from "./bolts.ts";
import { CHUNK, Chunks, type Chunk } from "./chunks.ts";
import { Clouds, type CloudLook } from "./clouds.ts";
import { Dice } from "./dice.ts";
import { Glints } from "./glints.ts";
import { Lamps, type Lamp } from "./lamps.ts";
import { Masses, type Blaze, type Puff } from "./masses.ts";
import { openMarks, openPlumes } from "./plume.ts";
import { Ribbons } from "./ribbons.ts";
import { MARK, Scars } from "./scars.ts";
import { dustSkin } from "./skin.ts";
import { POWDER, Trails } from "./trails.ts";

export interface Burst {
  x: number;
  y: number;
  z: number;
  dirX?: number;
  dirY?: number;
  dirZ?: number;
  spread?: number;
  speed: number;
  count: number;
  size: number;
  tint?: V;
}

export interface Scar {
  x: number;
  z: number;
  size: number;
  face?: number;
  kind: "crack" | "crater" | "scorch" | "drag";
}

export type Streak = "dust" | "sparks" | "arc";

const STONES: readonly Chunk[] = [
  CHUNK.crumb,
  CHUNK.lump,
  CHUNK.crumb,
  CHUNK.crumb,
  CHUNK.slab,
  CHUNK.crumb,
  CHUNK.crumb,
  CHUNK.post,
  CHUNK.crumb,
];
const BOULDERS: readonly Chunk[] = [CHUNK.slab, CHUNK.post, CHUNK.lump];
const CROWD = 1.6;
const HANDFUL = 9;
const HEAVY = { most: 2, within: 40, secs: 1.6, loft: 7 } as const;
const LOFT = 13;
const STRAY = 0.75;
const SHUNNED = 1.35;
const HANDY = 2.2;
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
  readonly #eye = new Vector3(0, 40, 0);
  #heavy: { x: number; z: number; left: number }[] = [];
  #secs = 1 / 60;

  private constructor(look: CloudLook, marks: DataArrayTexture, quality: Quality) {
    const dice = this.#dice;
    const share = quality === "low" ? 0.5 : 1;
    this.#lamps = new Lamps(quality === "low" ? 1 : 3);
    this.#scars = new Scars(60 * share, marks, look.sun, dice, 1);
    this.#ribbons = new Ribbons(5000 * share, 4);
    this.#clouds = new Clouds(500 * share, look, dice, 5);
    this.#masses = new Masses(this.#clouds, this.#scars, dice);
    this.#glints = new Glints(1200 * share, dice, 6);
    this.#chunks = new Chunks(900 * share, dice);
    this.#trails = new Trails();
    this.#bolts = new Bolts(dice);
    this.#blows = new Blows(this.#glints, this.#lamps, this.#masses, dice);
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
    const { count, size } = burst;
    const dice = this.#dice;
    for (let i = 0; i < count * CROWD; i++) {
      const kind = STONES[i % STONES.length]!;
      const small = kind === CHUNK.crumb;
      const long = Math.min(HANDY, size * (small ? dice.roll(0.25, 0.7) : dice.roll(0.65, 1.25)));
      this.#hurl(burst, kind, long, dice.roll(0.3, 1), LOFT);
    }
    for (let left = Math.floor(count / HANDFUL); left > 0 && this.#spared(burst); left--) {
      this.#heavy.push({ x: burst.x, z: burst.z, left: HEAVY.secs });
      const long = clamp(size * dice.roll(2, 3), 2.6, 5);
      this.#hurl(burst, dice.pick(BOULDERS), long, dice.roll(0.35, 0.6), HEAVY.loft);
    }
  }

  #spared({ x, z }: Burst): boolean {
    const near = this.#heavy.filter((each) => Math.hypot(each.x - x, each.z - z) < HEAVY.within);
    return near.length < HEAVY.most;
  }

  #hurl(burst: Burst, kind: Chunk, long: number, k: number, loft: number): void {
    const { x, y, z, dirX = 0, dirY = 1, dirZ = 0, spread = 1, speed, size, tint } = burst;
    const [dx, dy, dz] = this.#dice.way();
    const at: V = [x + dx * size, Math.max(long * 0.4, y + dy * size), z + dz * size];
    const sway = spread * STRAY;
    const [vx, vz] = [(dirX + dx * sway) * speed * k, (dirZ + dz * sway) * speed * k];
    const [ex, ez] = [this.#eye.x - at[0], this.#eye.z - at[2]];
    const closing = Math.max(0, vx * ex + vz * ez) / Math.max(1, ex * ex + ez * ez);
    const way: V = [
      vx - ex * closing * SHUNNED,
      Math.min(loft, (dirY + dy * sway) * speed * k),
      vz - ez * closing * SHUNNED,
    ];
    const stay = this.#dice.roll(6, 13);
    this.#chunks.add({ kind, at, way, long, stay, tint, dusty: long > HANDY });
  }

  #throw(
    { dirX = 0, dirY = 0, dirZ = 0, spread = 1, speed, count }: Burst,
    [slow, swift, loft]: V,
    each: (out: V, way: V) => void,
  ): void {
    for (let i = 0; i < count; i++) {
      const [x, y, z] = this.#dice.way();
      const k = speed * this.#dice.roll(slow, swift);
      each(
        [x, y, z],
        [(dirX + x * spread) * k, (dirY + y * spread * loft) * k, (dirZ + z * spread) * k],
      );
    }
  }

  glass(burst: Burst): void {
    const { x, y, z, size } = burst;
    this.#throw(burst, [0.25, 1, 0.7], ([dx, dy, dz], way) => {
      this.#chunks.add({
        kind: CHUNK.pane,
        at: [x + dx * 3, Math.max(0.5, y + dy * 4), z + dz * 3],
        way,
        long: size * this.#dice.roll(0.3, 1.1),
        stay: this.#dice.roll(3, 7),
      });
    });
  }

  sparks(burst: Burst): void {
    const { x, y, z, size, count } = burst;
    this.#throw({ ...burst, count: count * SHOWER }, [0.2, 1.15, 1], ([dx, dy, dz], way) => {
      this.#glints.spark({
        at: [x + dx * 0.4, y + dy * 0.4, z + dz * 0.4],
        way,
        size: size * this.#dice.roll(0.06, 0.15),
        secs: 0.14 + 0.8 * this.#dice.roll(0, 1) ** 2.2,
      });
    });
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
    const far = Math.max(0, Math.hypot(x - this.#eye.x, z - this.#eye.z) - FEEL);
    this.shake = Math.min(1, this.shake + (power * 0.1) / (1 + (far / FEEL) ** 2));
  }

  step(secs: number, camera: Camera, subject: Vector3 | null = null, wide = 15): void {
    this.#secs = Math.max(secs, 1 / 240);
    this.shake = Math.max(0, this.shake - secs * 1.8);
    const eye = this.#eye.setFromMatrixPosition(camera.matrixWorld);
    for (const each of this.#heavy) each.left -= secs;
    this.#heavy = this.#heavy.filter(({ left }) => left > 0);
    this.#masses.step(secs);
    this.#clouds.step(secs);
    this.#glints.step(secs);
    this.#lamps.step(secs);
    this.#scars.step(secs);
    this.#trails.step(secs);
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
    this.#clouds.look({ eye, lens }, subject, wide, secs);
    this.#clouds.write(this.#lamps.shone);
    this.#lamps.dim();
    this.#glints.write(eye);
    this.#chunks.write(eye);
    this.#scars.write();
    this.#ribbons.begin();
    this.#trails.draw(this.#ribbons, eye);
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
    ])
      each.clear();
    this.#heavy = [];
    this.shake = 0;
  }
}
