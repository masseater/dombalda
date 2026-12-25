import type { Vector3 } from "three/webgpu";
import { clamp } from "#/math.ts";
import { lin, type V } from "#/render/index.ts";
import { CHUNK, type Chunk, type Chunks } from "./chunks.ts";
import type { Dice } from "./dice.ts";
import { GOODS, type Goods } from "./goods.ts";
import { SAND, type Trails } from "./trails.ts";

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

export interface Crumbs {
  x: number;
  y: number;
  z: number;
  power?: number;
  tint?: V;
}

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
const FROM_WALLS: readonly Goods[] = [
  GOODS.sign,
  GOODS.sash,
  GOODS.cooler,
  GOODS.sash,
  GOODS.cooler,
  GOODS.beam,
];
const LONGS: Record<Goods, readonly [number, number]> = [
  [3.6, 5.2],
  [2, 2.8],
  [2, 2.6],
  [4, 6],
  [2.4, 3.6],
  [2.4, 3.6],
];
const PAINTS: readonly V[] = [
  lin(0xc8452f),
  lin(0x2f6f96),
  lin(0x2f7d55),
  lin(0xe0a52a),
  lin(0xd8d4c8),
];
const WALL = 3;
const FITTED = 5;
const CROWD = 1.6;
const HANDFUL = 9;
const HEAVY = { most: 2, within: 40, secs: 1.6, loft: 7 } as const;
const LOFT = 13;
const STRAY = 0.75;
const SHUNNED = 1.35;
const HANDY = 2.2;
const DROPS = { grains: 34, sand: 16 } as const;
const POUR = { secs: 1.1, fall: 21 } as const;

interface Grain {
  at: V;
  way: V;
  wide: number;
  age: number;
}

export class Debris {
  readonly #chunks: Chunks;
  readonly #trails: Trails;
  readonly #dice: Dice;
  readonly #eye: Vector3;
  readonly #sand: Grain[] = [];
  #heavy: { x: number; z: number; left: number }[] = [];
  #secs = 1 / 60;

  constructor(chunks: Chunks, trails: Trails, eye: Vector3, dice: Dice) {
    this.#chunks = chunks;
    this.#trails = trails;
    this.#eye = eye;
    this.#dice = dice;
  }

  step(secs: number): void {
    this.#secs = secs;
    for (const each of this.#heavy) each.left -= secs;
    this.#heavy = this.#heavy.filter(({ left }) => left > 0);
    let kept = 0;
    for (const grain of this.#sand) {
      const { at, way, wide } = grain;
      grain.age += secs;
      if (grain.age > POUR.secs || at[1] < 0.4) continue;
      way[1] -= POUR.fall * secs;
      grain.at = [at[0] + way[0] * secs, at[1] + way[1] * secs, at[2] + way[2] * secs];
      this.#trails.add(grain, grain.at, wide, SAND);
      this.#sand[kept++] = grain;
    }
    this.#sand.length = kept;
  }

  rubble(burst: Burst): void {
    const { count, size, y } = burst;
    const dice = this.#dice;
    for (let i = 0; i < count * CROWD; i++) {
      const kind = STONES[i % STONES.length]!;
      const small = kind === CHUNK.crumb;
      const long = Math.min(HANDY, size * (small ? dice.roll(0.25, 0.7) : dice.roll(0.65, 1.25)));
      this.#hurl(burst, { kind, long }, dice.roll(0.3, 1), LOFT);
    }
    const fitted = size >= 1 ? count / FITTED : 0;
    for (let left = Math.floor(fitted + dice.roll()); left > 0; left--) {
      const goods = y > WALL ? dice.pick(FROM_WALLS) : GOODS.road;
      const long = dice.roll(...LONGS[goods]);
      const tint = dice.pick(PAINTS);
      this.#hurl(
        { ...burst, tint },
        { kind: CHUNK.goods, goods, long },
        dice.roll(0.35, 0.8),
        LOFT,
      );
    }
    for (let left = Math.floor(count / HANDFUL); left > 0 && this.#spared(burst); left--) {
      this.#heavy.push({ x: burst.x, z: burst.z, left: HEAVY.secs });
      const long = clamp(size * dice.roll(2, 3), 2.6, 5);
      this.#hurl(burst, { kind: dice.pick(BOULDERS), long }, dice.roll(0.35, 0.6), HEAVY.loft);
    }
  }

  #spared({ x, z }: Burst): boolean {
    const near = this.#heavy.filter((each) => Math.hypot(each.x - x, each.z - z) < HEAVY.within);
    return near.length < HEAVY.most;
  }

  #hurl(
    burst: Burst,
    piece: { kind: Chunk; goods?: Goods; long: number },
    k: number,
    loft: number,
  ): void {
    const { x, y, z, dirX = 0, dirY = 1, dirZ = 0, spread = 1, speed, size, tint } = burst;
    const [dx, dy, dz] = this.#dice.way();
    const at: V = [x + dx * size, Math.max(piece.long * 0.4, y + dy * size), z + dz * size];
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
    this.#chunks.add({ ...piece, at, way, stay, tint, dusty: piece.long > HANDY });
  }

  scatter(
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
    this.scatter(burst, [0.25, 1, 0.7], ([dx, dy, dz], way) => {
      this.#chunks.add({
        kind: CHUNK.pane,
        at: [x + dx * 3, Math.max(0.5, y + dy * 4), z + dz * 3],
        way,
        long: size * this.#dice.roll(0.3, 1.1),
        stay: this.#dice.roll(3, 7),
      });
    });
  }

  crumbs({ x, y, z, power = 1, tint }: Crumbs): void {
    const dice = this.#dice;
    const due = (rate: number): number => Math.floor(rate * power * this.#secs + dice.roll());
    for (let n = due(DROPS.grains); n > 0; n--) {
      const [dx, dy, dz] = dice.way();
      this.#chunks.add({
        kind: dice.roll() < 0.12 ? CHUNK.lump : CHUNK.crumb,
        at: [x + dx * 1.6, y + dy * 0.8, z + dz * 1.6],
        way: [dx * 3, dy * 2 - 2, dz * 3],
        long: dice.roll(0.25, 0.95),
        stay: dice.roll(4, 8),
        tint,
      });
    }
    for (let n = due(DROPS.sand); n > 0; n--) {
      const [dx, , dz] = dice.way();
      this.#sand.push({
        at: [x + dx * 1.3, y - 0.4, z + dz * 1.3],
        way: [dx * 0.9, -dice.roll(1, 4), dz * 0.9],
        wide: dice.roll(0.16, 0.42),
        age: 0,
      });
    }
  }

  clear(): void {
    this.#heavy = [];
    this.#sand.length = 0;
  }
}
