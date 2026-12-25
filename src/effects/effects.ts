import { Group, Vector3 } from "three/webgpu";
import type { Camera, Object3D, WebGPURenderer } from "three/webgpu";
import { clamp } from "#/math.ts";
import { lin, type Quality, type V } from "#/render/index.ts";
import { Bolts } from "./bolts.ts";
import { CHUNK, Chunks, type Chunk } from "./chunks.ts";
import { Clouds } from "./clouds.ts";
import { Dice } from "./dice.ts";
import { Glints } from "./glints.ts";
import { Lamps } from "./lamps.ts";
import { BOOK, openPlumes, type Sheets } from "./plume.ts";
import { Ribbons } from "./ribbons.ts";
import { MARK, Scars } from "./scars.ts";
import { Trails } from "./trails.ts";

export type Tone = "concrete" | "earth" | "smoke" | "steam";

export interface Puff {
  x: number;
  y: number;
  z: number;
  size: number;
  driftX?: number;
  driftY?: number;
  driftZ?: number;
  secs?: number;
  tone?: Tone;
}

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
}

export interface Blaze {
  x: number;
  y: number;
  z: number;
  size: number;
  secs?: number;
}

export interface Scar {
  x: number;
  z: number;
  size: number;
  face?: number;
  kind: "crack" | "crater" | "scorch" | "drag";
}

export type Streak = "dust" | "sparks" | "arc";

interface Matter {
  tint: V;
  secs: number;
  thick: number;
  lift: number;
}

const MATTER: Record<Tone, Matter> = {
  concrete: { tint: lin(0xd3ccbf), secs: 3.6, thick: 0.92, lift: 0.5 },
  earth: { tint: lin(0xa58f74), secs: 2.4, thick: 0.75, lift: 0.3 },
  smoke: { tint: [0.05, 0.047, 0.045], secs: 4.2, thick: 0.92, lift: 3 },
  steam: { tint: [0.9, 0.92, 0.94], secs: 1.7, thick: 0.6, lift: 2.4 },
};

const STONES: readonly Chunk[] = [
  CHUNK.lump,
  CHUNK.crumb,
  CHUNK.slab,
  CHUNK.crumb,
  CHUNK.lump,
  CHUNK.post,
  CHUNK.crumb,
  CHUNK.crumb,
];
const BOULDERS: readonly Chunk[] = [CHUNK.lump, CHUNK.slab, CHUNK.lump, CHUNK.post];
const HANDFUL = 9;
const FLAME: V = [1, 0.52, 0.2];
const WELD: V = [1, 0.8, 0.55];
const ELECTRIC: V = [0.78, 0.93, 1];
const GLARE: V = [8, 6, 3.8];
const FLICKER = 0.06;
const FEEL = 62;

export class Effects {
  readonly object: Object3D = new Group();
  shake = 0;
  readonly #dice = new Dice(20261);
  readonly #lamps: Lamps;
  readonly #clouds: Clouds;
  readonly #glints: Glints;
  readonly #chunks: Chunks;
  readonly #scars: Scars;
  readonly #ribbons: Ribbons;
  readonly #trails: Trails;
  readonly #bolts: Bolts;
  readonly #eye = new Vector3(0, 40, 0);
  #secs = 1 / 60;

  private constructor(sheets: Sheets, quality: Quality) {
    const dice = this.#dice;
    const share = quality === "low" ? 0.5 : 1;
    this.#lamps = new Lamps(quality === "low" ? 1 : 3);
    this.#scars = new Scars(60 * share, dice, 1);
    this.#ribbons = new Ribbons(5000 * share, 4);
    this.#clouds = new Clouds(500 * share, sheets, dice, 5);
    this.#glints = new Glints(700 * share, dice, 6);
    this.#chunks = new Chunks(900 * share, dice);
    this.#trails = new Trails();
    this.#bolts = new Bolts(dice);
    this.object.add(
      this.#scars.mesh,
      this.#ribbons.mesh,
      this.#clouds.mesh,
      this.#glints.mesh,
      ...this.#chunks.objects,
      ...this.#lamps.objects,
    );
  }

  static async open(renderer: WebGPURenderer, quality: Quality = "high"): Promise<Effects> {
    return new Effects(await openPlumes(renderer), quality);
  }

  puff({ x, y, z, size, driftX = 0, driftY = 0, driftZ = 0, secs, tone = "concrete" }: Puff): void {
    const dice = this.#dice;
    const { tint, thick, lift, secs: usual } = MATTER[tone];
    const long = secs ?? usual + size * 0.06;
    const n = clamp(Math.round(2 + size * 0.2), 2, 12);
    for (let i = 0; i < n; i++) {
      const [dx, dy, dz] = dice.way(0.8);
      const far = size * dice.roll(0.08, 0.42);
      const half = size * dice.roll(0.34, 0.58);
      const shade = dice.roll(0.86, 1.08);
      this.#clouds.add({
        at: [x + dx * far, Math.max(half * 0.5, y + dy * far), z + dz * far],
        way: [
          driftX + dx * size * 0.55,
          driftY + Math.abs(dy) * size * 0.3,
          driftZ + dz * size * 0.55,
        ],
        book: BOOK.puff,
        size: half,
        grow: 0.45,
        secs: long * dice.roll(0.75, 1.15),
        tint: [tint[0] * shade, tint[1] * shade, tint[2] * shade],
        thick,
        lift,
        drag: 2.2,
        from: dice.roll(2, 9),
        rush: 1.7,
        delay: dice.roll(0, 0.06),
      });
    }
    if (y < size * 0.6 && size > 4 && tone !== "steam") this.#skirt(x, z, size * 0.75, tone, long);
  }

  #skirt(x: number, z: number, reach: number, tone: Tone, secs: number, rush = 1): void {
    const dice = this.#dice;
    const { tint, thick } = MATTER[tone];
    const n = clamp(Math.round(6 + reach * 0.5), 6, 26);
    for (let i = 0; i < n; i++) {
      const turn = ((i + dice.roll(-0.4, 0.4)) / n) * Math.PI * 2;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const half = Math.max(reach * 0.2, 1) * dice.roll(0.7, 1.3);
      const quick = reach * dice.roll(1.4, 2.3) * rush;
      this.#clouds.add({
        at: [x + c * reach * 0.35, half * 0.5, z + s * reach * 0.35],
        way: [c * quick, half * 0.4, s * quick],
        book: BOOK.puff,
        size: half,
        grow: 0.9,
        secs: secs * dice.roll(0.55, 0.95),
        tint,
        thick: thick * 0.8,
        from: dice.roll(4, 14),
        drag: 2.6,
        rush: 1.5,
      });
    }
  }

  rubble({ x, y, z, dirX = 0, dirY = 1, dirZ = 0, spread = 1, speed, count, size }: Burst): void {
    const dice = this.#dice;
    for (let i = 0; i < count; i++) {
      const [dx, dy, dz] = dice.way();
      const kind = STONES[i % STONES.length]!;
      const small = kind === CHUNK.crumb;
      const k = speed * dice.roll(0.3, 1) * (small ? 1 : 0.8);
      const big = size * (small ? dice.roll(0.2, 0.5) : dice.roll(0.6, 1.3));
      this.#chunks.add(
        kind,
        [x + dx * size, Math.max(0.5, y + dy * size), z + dz * size],
        [(dirX + dx * spread) * k, (dirY + dy * spread * 0.8) * k, (dirZ + dz * spread) * k],
        big,
        dice.roll(6, 13),
        !small && i % 3 === 0 ? 1 : 0,
      );
    }
    for (let i = 0; i < Math.floor(count / HANDFUL); i++) {
      const [dx, dy, dz] = dice.way();
      const k = speed * dice.roll(0.35, 0.65);
      this.#chunks.add(
        BOULDERS[i % BOULDERS.length]!,
        [x + dx * size, Math.max(2, y + dy * size), z + dz * size],
        [(dirX + dx * spread) * k, (dirY * 1.1 + dy * spread * 0.4) * k, (dirZ + dz * spread) * k],
        clamp(size * dice.roll(1.7, 2.7), 1.5, 3.2),
        dice.roll(8, 15),
        1,
      );
    }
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
      this.#chunks.add(
        CHUNK.pane,
        [x + dx * 3, Math.max(0.5, y + dy * 4), z + dz * 3],
        way,
        size * this.#dice.roll(0.25, 0.8),
        this.#dice.roll(3, 7),
      );
    });
  }

  sparks(burst: Burst): void {
    const { x, y, z, size } = burst;
    this.#throw(burst, [0.2, 1.15, 1], ([dx, dy, dz], way) => {
      this.#glints.spark({
        at: [x + dx * 0.4, y + dy * 0.4, z + dz * 0.4],
        way,
        size: size * this.#dice.roll(0.05, 0.12),
        secs: this.#dice.roll(0.35, 1.5),
      });
    });
  }

  fire({ x, y, z, size, secs = 1.4 }: Blaze): void {
    const dice = this.#dice;
    const life = secs * 1.7;
    this.#lamps.add([x, y + size * 0.4, z], FLAME, size * size * 7, 0.35 + secs * 0.3);
    this.#glints.glow([x, y, z], size * 0.9, GLARE, FLICKER);
    const n = 5 + Math.round(size * 0.35);
    for (let i = 0; i < n; i++) {
      const [dx, dy, dz] = dice.way(0.85);
      const far = i ? size * dice.roll(0.25, 0.62) : 0;
      this.#clouds.add({
        at: [x + dx * far, Math.max(1, y + dy * far), z + dz * far],
        way: [dx * size * 0.9, Math.abs(dy) * size * 0.6 + size * 0.2, dz * size * 0.9],
        book: BOOK.blast,
        size: size * (i ? dice.roll(0.5, 0.85) : 1.1),
        grow: 0.4,
        secs: life * dice.roll(0.7, 1.15),
        tint: MATTER.smoke.tint,
        thick: 0.96,
        fire: dice.roll(1, 1.5),
        lift: 3.2,
        drag: 2.4,
        rush: 1.9,
        delay: i ? dice.roll(0, 0.08) : 0,
      });
    }
    this.sparks({ x, y, z, dirY: 0.4, spread: 1.2, speed: size * 3, count: 14 + size, size: 1 });
    if (y < size * 1.4) this.#skirt(x, z, size * 1.5, "earth", 1.8);
  }

  scar({ x, z, size, face, kind }: Scar): void {
    this.#scars.add(MARK[kind], x, z, size, face);
  }

  flash(x: number, y: number, z: number, size: number): void {
    this.#lamps.add([x, y, z], WELD, size * size * 4, 0.14);
    this.#glints.glow([x, y, z], size * 0.45, GLARE, FLICKER);
  }

  shock(x: number, y: number, z: number, size: number): void {
    if (y < size) this.#skirt(x, z, size, "concrete", 1.6, 1.5);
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

  thud(x: number, z: number, power: number): void {
    const far = Math.max(0, Math.hypot(x - this.#eye.x, z - this.#eye.z) - FEEL);
    this.shake = Math.min(1, this.shake + (power * 0.1) / (1 + (far / FEEL) ** 2));
  }

  step(secs: number, camera: Camera, subject: Vector3 | null = null): void {
    this.#secs = Math.max(secs, 1 / 240);
    this.shake = Math.max(0, this.shake - secs * 1.8);
    const eye = this.#eye.setFromMatrixPosition(camera.matrixWorld);
    this.#clouds.step(secs);
    this.#glints.step(secs);
    this.#lamps.step(secs);
    this.#scars.step(secs);
    this.#trails.step(secs);
    this.#bolts.step(secs);
    this.#chunks.step(
      secs,
      (at, z, size, speed) => {
        this.#landed(at, z, size, speed);
      },
      ({ x, y, z, size }) => {
        if (this.#dice.roll() > secs * 14) return;
        this.#clouds.add({
          at: [x, y, z],
          size: size[0] * 1.3,
          grow: 1.2,
          secs: 1.3,
          tint: MATTER.concrete.tint,
          book: BOOK.puff,
          thick: 0.4,
          from: 8,
        });
      },
    );
    this.#clouds.look(eye, subject, 24);
    this.#clouds.write(this.#lamps.shone);
    this.#glints.write(eye);
    this.#chunks.write();
    this.#scars.write();
    this.#ribbons.begin();
    this.#trails.draw(this.#ribbons);
    this.#bolts.draw(this.#ribbons);
    this.#ribbons.end();
  }

  #landed(x: number, z: number, size: number, speed: number): void {
    if (size < 0.7) return;
    this.#clouds.add({
      at: [x, size * 0.7, z],
      size: size * (1 + speed * 0.04),
      grow: 1,
      secs: 1.6,
      tint: MATTER.concrete.tint,
      book: BOOK.puff,
      thick: 0.55,
      from: 4,
    });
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
    this.shake = 0;
  }
}
