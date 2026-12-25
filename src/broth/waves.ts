import { clamp, sampled } from "#/math.ts";
import { halved, SHORE, SOUP_LAYERS, SOUP_SIDE, STEEP } from "#/gloss/index.ts";
import type { Patch } from "#/gloss/index.ts";
import { diceOf, heatAt, tint } from "#/rules/index.ts";
import type { Arena, Side } from "#/rules/index.ts";

const N = SOUP_SIDE;
const STEP = 1 / 30;
const EDGE = 0.86;
const SPRING = 0.13;
const CALM = 0.955;
const BLOOM = 0.3;
const RUSH = 2.3;
const BRISK = STEP * 0.75;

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

const WHOLE: Patch = { left: -Infinity, right: Infinity, top: -Infinity, bottom: Infinity };
const BANDS = 8;
const MARGIN = 6;
const HUSH = 0.4;
const RIM = 4;

export class Waves {
  readonly span: number;
  readonly #arena: Arena;
  readonly #cell: number;
  readonly #still = new Float32Array(N * N).fill(1);
  readonly #lows = new Int16Array(N);
  readonly #highs = new Int16Array(N).fill(-1);
  readonly #from = new Int16Array(N);
  readonly #to = new Int16Array(N);
  readonly #dice = diceOf(5);
  readonly #high = new Float32Array(N * N);
  readonly #pace = new Float32Array(N * N);
  readonly #dye = new Float32Array(N * N);
  readonly #goal = new Float32Array(N * N);
  readonly #flow = new Float32Array(N * N);
  readonly #shade = new Float32Array(N * N);
  #view = WHOLE;
  #frame = { left: 1, right: N - 2, top: 1, bottom: N - 2 };
  #band = 0;
  #pours: Pour[] = [];
  #tide: Tide | undefined;
  #spare = 0;
  #moved = false;
  #soup: Uint8Array | undefined;

  constructor(arena: Arena) {
    this.#arena = arena;
    this.span = arena.radius * 1.03;
    this.#cell = (this.span * 2) / N;
    const { floor } = SOUP_LAYERS;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = this.#place(i);
        const z = this.#place(j);
        const at = j * N + i;
        const out = Math.sqrt(x * x + z * z);
        if (out < arena.radius + RIM) {
          if (this.#highs[j]! < 0) this.#lows[j] = i;
          this.#highs[j] = i;
        }
        this.#still[at] = clamp((arena.radius - out) / 4, 0, 1) * 0.4 + 0.6;
        floor.data[at * 4 + 1] = clamp((heatAt(arena, x, z) - 1) / 0.7, 0, 1) * 255;
      }
    for (const { x, z, r } of arena.rocks) this.#under(x, z, r, 2.2, 0.5);
    for (const { x, z, r } of arena.leaves) this.#under(x, z, r * 0.8, 2.4, 0.45);
    for (const { x, z } of arena.posts) this.#under(x, z, 2, 2.6, 0.45);
    for (let at = 0; at < N * N; at++) floor.data[at * 4] = this.#still[at]! * 255;
    floor.map.needsUpdate = true;
  }

  #under(x: number, z: number, r: number, wide: number, dark: number): void {
    this.#around(x, z - 0.7, r + wide, (at, near) => {
      const close = clamp((near * (r + wide)) / wide, 0, 1);
      this.#still[at]! *= 1 - dark * close * close;
    });
  }

  #place(cell: number): number {
    return (cell + 0.5) * this.#cell - this.span;
  }

  renew(): void {
    this.#high.fill(0);
    this.#pace.fill(0);
    this.#pours = [];
    this.#tide = undefined;
    this.#soup = undefined;
    this.#spare = 0;
  }

  follow(soup: Uint8Array): void {
    if (soup === this.#soup || this.#tide) return;
    const fresh = !this.#soup;
    this.#soup = soup;
    const { radius } = this.#arena;
    const cells = Math.sqrt(soup.length);
    const scale = cells / (radius * 2);
    const spots = Float32Array.from({ length: N }, (_, at) =>
      clamp((this.#place(at) + radius) * scale - 0.5, 0, cells - 1.001),
    );
    const goal = this.#goal;
    for (let j = 0; j < N; j++) {
      const row = Math.floor(spots[j]!) * cells;
      const down = spots[j]! % 1;
      for (let i = this.#lows[j]!; i <= this.#highs[j]!; i++) {
        const at = row + Math.floor(spots[i]!);
        const side = spots[i]! % 1;
        const near = soup[at]! * (1 - side) + soup[at + 1]! * side;
        const far = soup[at + cells]! * (1 - side) + soup[at + cells + 1]! * side;
        goal[j * N + i] = (near * (1 - down) + far * down) / 7.5 - 1;
      }
    }
    if (!fresh) return;
    this.#dye.set(goal);
    this.#flow.fill(0);
    this.#shade.set(this.#still);
    this.#look(WHOLE);
    this.#pack();
  }

  #look(view: Patch): void {
    this.#view = view;
    const cell = (value: number) => clamp((value + this.span) / this.#cell, 1, N - 2);
    const left = Math.floor(cell(view.left));
    const right = Math.ceil(cell(view.right));
    const top = Math.floor(cell(view.top));
    const bottom = Math.ceil(cell(view.bottom));
    this.#frame = { left, right, top, bottom };
    this.#band = (this.#band + 1) % BANDS;
    for (let j = 0; j < N; j++) {
      const low = Math.max(1, this.#lows[j]!);
      const high = Math.min(N - 2, this.#highs[j]!);
      const whole = j % BANDS === this.#band && j > 0 && j < N - 1;
      const seen = j >= top && j <= bottom;
      this.#from[j] = whole ? low : Math.max(low, left);
      this.#to[j] = whole ? high : seen ? Math.min(high, right) : -1;
    }
  }

  #seen(x: number, z: number): boolean {
    const { left, right, top, bottom } = this.#view;
    return x > left && x < right && z > top && z < bottom;
  }

  splash(x: number, z: number, size: number, power: number): void {
    if (!this.#seen(x, z)) return;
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

  #rows(each: (from: number, to: number) => void): void {
    for (let j = 1; j < N - 1; j++) each(j * N + this.#from[j]!, j * N + this.#to[j]!);
  }

  #framed(each: (from: number, to: number) => void): void {
    const { left, right, top, bottom } = this.#frame;
    for (let j = top; j <= bottom; j++)
      each(j * N + Math.max(left, this.#lows[j]!), j * N + Math.min(right, this.#highs[j]!));
  }

  #ripple(): void {
    const high = this.#high;
    const pace = this.#pace;
    this.#framed((from, to) => {
      for (let at = from; at <= to; at++) {
        const pull = high[at - 1]! + high[at + 1]! + high[at - N]! + high[at + N]! - 4 * high[at]!;
        pace[at] = (pace[at]! + pull * SPRING) * CALM;
      }
    });
    this.#framed((from, to) => {
      for (let at = from; at <= to; at++) high[at] = (high[at]! + pace[at]!) * 0.995;
    });
  }

  #hush(): void {
    const { left, right, top, bottom } = this.#frame;
    this.#rows((from, to) => {
      const j = Math.floor(from / N);
      const [low, end] = j < top || j > bottom ? [to + 1, to] : [j * N + left, j * N + right];
      for (let at = from; at <= to; at++) {
        if (at >= low && at <= end) continue;
        this.#high[at]! *= HUSH;
        this.#pace[at] = 0;
      }
    });
  }

  #soak(): void {
    const dye = this.#dye;
    const goal = this.#goal;
    const flow = this.#flow;
    this.#rows((from, to) => {
      for (let at = from; at <= to; at++) {
        const c = dye[at]!;
        const spread = dye[at - 1]! + dye[at + 1]! + dye[at - N]! + dye[at + N]! - 4 * c;
        const wish = c + spread * 0.17 + 0.2 * c * (1 - c * c) + 0.16 * (goal[at]! - c);
        const after = wish < -1 ? -1 : wish > 1 ? 1 : wish;
        const rush = (flow[at]! + (after - c) * 1.5) * 0.88;
        dye[at] = after;
        flow[at] = rush < -1 ? -1 : rush > 1 ? 1 : rush;
      }
    });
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
        const push = (at % 2 === 0 ? 0.05 : -0.05) * power;
        this.splash(x + Math.cos(turn) * out, z + Math.sin(turn) * out, 1.9, push);
      }
  }

  update(
    secs: number,
    stirrers: readonly Stirrer[],
    shades: readonly Shade[],
    power: number,
    view: Patch = WHOLE,
  ): void {
    if (this.#moved) this.#pack();
    this.#spare = Math.min(this.#spare + secs, 0.12);
    if (this.#spare < STEP) return;
    this.#look({
      left: view.left - MARGIN,
      right: view.right + MARGIN,
      top: view.top - MARGIN,
      bottom: view.bottom + MARGIN,
    });
    const near = stirrers.filter(({ x, z }) => this.#seen(x, z));
    while (this.#spare >= STEP) {
      this.#spare -= STEP;
      for (const each of near) this.#stir(each);
      this.#boil(power);
      this.#ripple();
      this.#soak();
    }
    this.#hush();
    this.#shade.set(this.#still);
    for (const each of near)
      this.#around(each.x, each.z + 0.35, each.size * 1.9, (at, close) => {
        this.#shade[at]! *= 1 - each.shade * Math.min(1, close * 1.7);
      });
    for (const shade of shades) this.#shadow(shade);
    this.#moved = secs < BRISK;
    if (!this.#moved) this.#pack();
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
    this.#moved = false;
    const { sea, drift } = SOUP_LAYERS;
    const [seas, drifts] = [sea.data, drift.data];
    const high = this.#high;
    const dye = this.#dye;
    const flow = this.#flow;
    const shade = this.#shade;
    const slope = 1 / (this.#cell * 2);
    const tilt = slope / STEEP;
    this.#rows((from, end) => {
      for (let at = from; at <= end; at++) {
        const to = at * 4;
        const c = dye[at]!;
        const gx = (dye[at + 1]! - dye[at - 1]!) * slope;
        const gz = (dye[at + N]! - dye[at - N]!) * slope;
        const steep = Math.sqrt(gx * gx + gz * gz) + 1e-4;
        const loose = (1 - c * c) / (EDGE * steep);
        const slack = loose < 1 ? 1 : loose > 9 ? 9 : loose;
        const deep = ((c + 1) * 256) | 0;
        seas[to] = halved((FAR[deep > 511 ? 511 : deep]! * slack) / SHORE);
        seas[to + 1] = halved((high[at + 1]! - high[at - 1]!) * tilt);
        seas[to + 2] = halved((high[at + N]! - high[at - N]!) * tilt);
        seas[to + 3] = halved(shade[at]!);
        drifts[to] = (gx / steep) * 127.5 + 127.5;
        drifts[to + 1] = (gz / steep) * 127.5 + 127.5;
        drifts[to + 2] = flow[at]! * 127.5 + 127.5;
      }
    });
    sea.map.needsUpdate = true;
    drift.map.needsUpdate = true;
  }
}
