import { clamp, sampled } from "#/math.ts";
import { halved, SHORE, SOUP_LAYERS, SOUP_SIDE, STEEP } from "#/gloss/index.ts";
import { diceOf, heatAt, tint } from "#/rules/index.ts";
import type { Arena, Side } from "#/rules/index.ts";

const N = SOUP_SIDE;
const STEP = 1 / 30;
const EDGE = 0.86;
const SPRING = 0.13;
const CALM = 0.955;
const BLOOM = 0.3;
const RUSH = 2.3;

export interface Stirrer {
  x: number;
  z: number;
  vx: number;
  vz: number;
  size: number;
  shade: number;
}

export interface Shade {
  x: number;
  z: number;
  toX: number;
  toZ: number;
  wide: number;
  dark: number;
}

interface Pour {
  x: number;
  z: number;
  size: number;
  value: 1 | -1;
  age: number;
}

interface Tide {
  x: number;
  z: number;
  value: 1 | -1;
  age: number;
}

const FAR = Float32Array.from({ length: 512 }, (_, at) => {
  const c = clamp((at + 0.5) / 256 - 1, -0.998, 0.998);
  return EDGE * Math.atanh(c);
});

export class Waves {
  readonly span: number;
  readonly #arena: Arena;
  readonly #cell: number;
  readonly #inside = new Uint8Array(N * N);
  readonly #still = new Float32Array(N * N).fill(1);
  readonly #dice = diceOf(5);
  #high = new Float32Array(N * N);
  #pace = new Float32Array(N * N);
  #dye = new Float32Array(N * N);
  #next = new Float32Array(N * N);
  #goal = new Float32Array(N * N);
  #flow = new Float32Array(N * N);
  #shade = new Float32Array(N * N);
  #pours: Pour[] = [];
  #tide: Tide | undefined;
  #spare = 0;
  #soup: Uint8Array | undefined;

  constructor(arena: Arena) {
    this.#arena = arena;
    this.span = arena.radius * 1.03;
    this.#cell = (this.span * 2) / N;
    const floor = SOUP_LAYERS.floor;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = this.#place(i);
        const z = this.#place(j);
        const at = j * N + i;
        const out = Math.sqrt(x * x + z * z);
        if (out < arena.radius) this.#inside[at] = 1;
        let shade = clamp((arena.radius - out) / 4, 0, 1) * 0.4 + 0.6;
        const under = (body: { x: number; z: number }, r: number, wide: number, dark: number) => {
          const near = clamp(1 - (Math.hypot(x - body.x, z - body.z + 0.7) - r) / wide, 0, 1);
          shade *= 1 - dark * near * near;
        };
        for (const rock of arena.rocks) under(rock, rock.r, 2.2, 0.5);
        for (const leaf of arena.leaves) under(leaf, leaf.r * 0.8, 2.4, 0.45);
        for (const post of arena.posts) under(post, 2, 2.6, 0.45);
        this.#still[at] = shade;
        this.#dye[at] = arena.start(x, z);
        this.#goal[at] = this.#dye[at]!;
        floor.data[at * 4] = shade * 255;
        floor.data[at * 4 + 1] = clamp((heatAt(arena, x, z) - 1) / 0.7, 0, 1) * 255;
      }
    floor.map.needsUpdate = true;
    this.#pack();
  }

  #place(cell: number): number {
    return (cell + 0.5) * this.#cell - this.span;
  }

  follow(soup: Uint8Array): void {
    if (soup === this.#soup || this.#tide) return;
    this.#soup = soup;
    const { radius } = this.#arena;
    const cells = Math.sqrt(soup.length);
    const scale = cells / (radius * 2);
    for (let j = 0; j < N; j++) {
      const fz = clamp((this.#place(j) + radius) * scale - 0.5, 0, cells - 1.001);
      const iz = Math.floor(fz);
      const sz = fz - iz;
      for (let i = 0; i < N; i++) {
        const fx = clamp((this.#place(i) + radius) * scale - 0.5, 0, cells - 1.001);
        const ix = Math.floor(fx);
        const sx = fx - ix;
        const row = iz * cells + ix;
        const value =
          (soup[row]! * (1 - sx) + soup[row + 1]! * sx) * (1 - sz) +
          (soup[row + cells]! * (1 - sx) + soup[row + cells + 1]! * sx) * sz;
        this.#goal[j * N + i] = value / 7.5 - 1;
      }
    }
  }

  settle(): void {
    this.#dye.set(this.#goal);
    this.#flow.fill(0);
  }

  splash(x: number, z: number, size: number, power: number): void {
    this.#around(x, z, size, (at, near) => {
      this.#high[at]! -= power * Math.sin(near * Math.PI) * near;
    });
  }

  pour(x: number, z: number, size: number, side: Side): void {
    this.#pours.push({ x, z, size, value: tint(side), age: 0 });
  }

  flood(x: number, z: number, side: Side): void {
    this.#tide ??= { x, z, value: tint(side), age: 0 };
  }

  #within(
    [ax, bx]: readonly [number, number],
    [az, bz]: readonly [number, number],
    size: number,
    each: (at: number, x: number, z: number) => void,
  ): void {
    const cell = (value: number) => (value + this.span) / this.#cell;
    const low = Math.max(1, Math.floor(cell(Math.min(ax, bx) - size)));
    const high = Math.min(N - 2, Math.ceil(cell(Math.max(ax, bx) + size)));
    const top = Math.max(1, Math.floor(cell(Math.min(az, bz) - size)));
    const bottom = Math.min(N - 2, Math.ceil(cell(Math.max(az, bz) + size)));
    for (let j = top; j <= bottom; j++)
      for (let i = low; i <= high; i++) each(j * N + i, this.#place(i), this.#place(j));
  }

  #around(x: number, z: number, size: number, each: (at: number, near: number) => void): void {
    this.#within([x, x], [z, z], size, (at, cx, cz) => {
      const near = 1 - Math.hypot(cx - x, cz - z) / size;
      if (near > 0) each(at, near);
    });
  }

  #shadow({ x, z, toX, toZ, wide, dark }: Shade): void {
    const dx = toX - x;
    const dz = toZ - z;
    const long = dx * dx + dz * dz || 1;
    this.#within([x, toX], [z, toZ], wide * 2, (at, cx, cz) => {
      const share = clamp(((cx - x) * dx + (cz - z) * dz) / long, 0, 1);
      const off = Math.hypot(cx - x - dx * share, cz - z - dz * share);
      const near = clamp(1 - off / (wide * (1 + share)), 0, 1);
      this.#shade[at]! *= 1 - dark * (1 - share * 0.75) * near * (2 - near);
    });
  }

  #sample(field: Float32Array, x: number, z: number): number {
    return sampled(
      field,
      N,
      (x + this.span) / this.#cell - 0.5,
      (z + this.span) / this.#cell - 0.5,
    );
  }

  #ripple(): void {
    const high = this.#high;
    const pace = this.#pace;
    for (let j = 1; j < N - 1; j++)
      for (let i = 1; i < N - 1; i++) {
        const at = j * N + i;
        if (!this.#inside[at]) continue;
        const pull = high[at - 1]! + high[at + 1]! + high[at - N]! + high[at + N]! - 4 * high[at]!;
        pace[at] = (pace[at]! + pull * SPRING) * CALM;
      }
    for (let at = 0; at < N * N; at++) high[at] = (high[at]! + pace[at]!) * 0.995;
  }

  #soak(): void {
    const dye = this.#dye;
    const next = this.#next;
    const goal = this.#goal;
    const flow = this.#flow;
    for (let j = 1; j < N - 1; j++)
      for (let i = 1; i < N - 1; i++) {
        const at = j * N + i;
        const c = dye[at]!;
        const spread = dye[at - 1]! + dye[at + 1]! + dye[at - N]! + dye[at + N]! - 4 * c;
        const after = clamp(
          c + spread * 0.17 + 0.2 * c * (1 - c * c) + 0.16 * (goal[at]! - c),
          -1,
          1,
        );
        next[at] = after;
        flow[at] = clamp((flow[at]! + (after - c) * 1.5) * 0.88, -1, 1);
      }
    this.#dye = next;
    this.#next = dye;
    const { radius } = this.#arena;
    const tide = this.#tide;
    if (tide && tide.age < RUSH) {
      tide.age += STEP;
      const reach = radius * 2.1 * (tide.age / RUSH) ** 1.7;
      this.#spread(tide, reach, (at) => {
        goal[at] = tide.value;
      });
    }
    this.#pours = this.#pours.filter((pour) => {
      pour.age += STEP;
      const share = clamp(pour.age / BLOOM, 0, 1);
      this.#spread(pour, pour.size * (1 - (1 - share) ** 2));
      return share < 1;
    });
  }

  #spread(
    { x, z, value }: { x: number; z: number; value: 1 | -1 },
    reach: number,
    each?: (at: number) => void,
  ): void {
    const dye = this.#dye;
    const flow = this.#flow;
    const size = reach + this.#cell;
    this.#around(x, z, size, (at, near) => {
      const deep = clamp((near * size) / this.#cell - 1, -1, 1);
      const before = dye[at]!;
      const after = value > 0 ? Math.max(before, deep) : Math.min(before, -deep);
      dye[at] = after;
      flow[at] = clamp(flow[at]! + (after - before) * 0.9, -1, 1);
      each?.(at);
    });
  }

  #boil(power: number): void {
    for (const { x, z, r } of this.#arena.boils)
      for (let at = 0; at < 2 * power; at++) {
        const turn = this.#dice.next() * Math.PI * 2;
        const out = Math.sqrt(this.#dice.next()) * r;
        this.splash(x + Math.cos(turn) * out, z + Math.sin(turn) * out, 1.9, 0.05 * power);
      }
  }

  update(
    secs: number,
    stirrers: readonly Stirrer[],
    shades: readonly Shade[],
    power: number,
  ): boolean {
    this.#spare = Math.min(this.#spare + secs, 0.12);
    if (this.#spare < STEP) return false;
    while (this.#spare >= STEP) {
      this.#spare -= STEP;
      for (const each of stirrers) this.#stir(each);
      this.#boil(power);
      this.#ripple();
      this.#soak();
    }
    this.#shade.set(this.#still);
    for (const each of stirrers)
      if (each.shade > 0)
        this.#around(each.x, each.z + 0.35, each.size * 1.9, (at, near) => {
          this.#shade[at]! *= 1 - each.shade * Math.min(1, near * 1.7);
        });
    for (const shade of shades) this.#shadow(shade);
    this.#pack();
    return true;
  }

  #stir(each: Stirrer): void {
    const speed = Math.hypot(each.vx, each.vz);
    if (speed < 0.4) return;
    const push = Math.min(speed, 14) * 0.0042 * each.size;
    const ahead = each.size * 0.45;
    const nx = each.vx / speed;
    const nz = each.vz / speed;
    this.splash(each.x + nx * ahead, each.z + nz * ahead, each.size * 1.15, -push);
    this.splash(each.x - nx * ahead, each.z - nz * ahead, each.size * 1.15, push);
    const next: [number, number][] = [];
    this.#around(each.x, each.z, each.size * 1.6, (at, near) => {
      const x = this.#place(at % N);
      const z = this.#place(Math.floor(at / N));
      const share = Math.min(1, near * 1.6) * STEP * 0.8;
      next.push([at, this.#sample(this.#dye, x - each.vx * share, z - each.vz * share)]);
    });
    for (const [at, value] of next) this.#dye[at] = value;
  }

  #pack(): void {
    const { sea, drift } = SOUP_LAYERS;
    const high = this.#high;
    const dye = this.#dye;
    const flow = this.#flow;
    const tilt = 1 / (STEEP * this.#cell * 2);
    for (let j = 1; j < N - 1; j++)
      for (let i = 1; i < N - 1; i++) {
        const at = j * N + i;
        const to = at * 4;
        const c = dye[at]!;
        const gx = (dye[at + 1]! - dye[at - 1]!) / (this.#cell * 2);
        const gz = (dye[at + N]! - dye[at - N]!) / (this.#cell * 2);
        const steep = Math.sqrt(gx * gx + gz * gz) + 1e-4;
        const slack = clamp((1 - c * c) / (EDGE * steep), 1, 9);
        const far = FAR[clamp(Math.floor((c + 1) * 256), 0, 511)]! * slack;
        sea.data[to] = halved(far / SHORE);
        sea.data[to + 1] = halved((high[at + 1]! - high[at - 1]!) * tilt);
        sea.data[to + 2] = halved((high[at + N]! - high[at - N]!) * tilt);
        sea.data[to + 3] = halved(this.#shade[at]!);
        drift.data[to] = ((gx / steep) * 0.5 + 0.5) * 255;
        drift.data[to + 1] = ((gz / steep) * 0.5 + 0.5) * 255;
        drift.data[to + 2] = (flow[at]! * 0.5 + 0.5) * 255;
      }
    sea.map.needsUpdate = true;
    drift.map.needsUpdate = true;
  }
}
