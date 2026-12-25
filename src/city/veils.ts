import { Vector3 } from "three/webgpu";
import type { PerspectiveCamera } from "three/webgpu";
import { LOTS } from "#/rules/index.ts";
import type { Lot } from "#/rules/index.ts";
import type { Falls } from "./falls.ts";
import type { LotState } from "./state.ts";

export interface Body {
  x: number;
  y: number;
  z: number;
  high: number;
  wide: number;
}

const SECS = 0.22;
const LINGER = 1;
const FRESH = 0.9;
const COVERED = { most: 3, one: 2 } as const;
const PRESSING = { near: 6, soon: 0.3, share: 0.7 } as const;
const LEAP = 16;
const FAR = 110;
const LOOMING = { gone: 0.09, back: 0.045, within: 0.92 } as const;
const GRID = [15, 9] as const;
const SPOTS = [0.4, 0.6, 0.8, 1].flatMap((up) => [-0.7, 0, 0.7].map((aside) => ({ up, aside })));
const PANES = Array.from({ length: GRID[0] * GRID[1] }, (_, n) => ({
  x: (((n % GRID[0]) + 0.5) / GRID[0]) * 2 - 1,
  y: ((Math.floor(n / GRID[0]) + 0.5) / GRID[1]) * 2 - 1,
}));

const entry = ({ x, z, w, d, h }: Lot, eye: Vector3, way: Vector3): number => {
  let [from, to] = [0, Infinity];
  for (const [start, step, low, high] of [
    [eye.x, way.x, x - w / 2, x + w / 2],
    [eye.y, way.y, 0, h],
    [eye.z, way.z, z - d / 2, z + d / 2],
  ] as const) {
    if (Math.abs(step) < 1e-6) {
      if (start < low || start > high) return Infinity;
      continue;
    }
    const [a, b] = [(low - start) / step, (high - start) / step];
    from = Math.max(from, Math.min(a, b));
    to = Math.min(to, Math.max(a, b));
    if (from >= to) return Infinity;
  }
  return from;
};

const gapTo = ({ x, z, w, d }: Lot, at: { x: number; z: number }): number =>
  Math.hypot(Math.max(0, Math.abs(at.x - x) - w / 2), Math.max(0, Math.abs(at.z - z) - d / 2));

export class Veils {
  readonly #state: LotState;
  readonly #falls: Falls;
  readonly #fades = new Float32Array(LOTS.length);
  readonly #opens = new Float32Array(LOTS.length);
  readonly #fresh = new Float32Array(LOTS.length);
  readonly #held = new Float32Array(LOTS.length);
  readonly #way = new Vector3();
  readonly #last = new Vector3();
  readonly #soon = new Vector3();

  constructor(state: LotState, falls: Falls) {
    this.#state = state;
    this.#falls = falls;
  }

  fade(lot: number): number {
    return this.#fades[lot]!;
  }

  opened(lot: number): boolean {
    return this.#opens[lot]! > 0;
  }

  strike(lot: number): void {
    this.#fresh[lot] = FRESH;
  }

  clear(): void {
    for (const each of [this.#fades, this.#opens, this.#fresh, this.#held]) each.fill(0);
  }

  step(secs: number, camera: PerspectiveCamera, bodies: readonly Body[]): boolean {
    const eye = camera.position;
    const leapt = eye.distanceTo(this.#last) > LEAP;
    const pace = leapt ? SECS : secs;
    const ahead = leapt ? 0 : PRESSING.soon / Math.max(secs, 1e-3);
    this.#soon.copy(eye).sub(this.#last).multiplyScalar(ahead).add(eye);
    this.#last.copy(eye);
    for (const lot of this.#blocking(camera, bodies)) this.#held[lot] = LINGER;
    let changed = false;
    for (const lot of LOTS) {
      const { id } = lot;
      const [fade, open] = [this.#fades[id]!, this.#opens[id]!];
      const wanted = this.#held[id]! > 0 && !this.#falls.down(id);
      this.#held[id] = Math.max(0, this.#held[id]! - secs);
      this.#fresh[id] = Math.max(0, this.#fresh[id]! - secs);
      if (!wanted && !fade && !open) continue;
      const parts = this.#falls.has(id) && !this.#pressing(lot, eye);
      const fades = eased(fade, wanted && !parts, pace);
      const opens = eased(open, wanted && parts, pace);
      if (fades === fade && opens === open) continue;
      this.#fades[id] = fades;
      this.#opens[id] = opens;
      this.#state.veil(id, fades, opens);
      changed ||= stageOf(fades) !== stageOf(fade) || opens > 0 !== open > 0;
    }
    return changed;
  }

  #pressing(lot: Lot, eye: Vector3): boolean {
    if (lot.h < eye.y * PRESSING.share) return false;
    return Math.min(gapTo(lot, eye), gapTo(lot, this.#soon)) < PRESSING.near;
  }

  #blocking(camera: PerspectiveCamera, bodies: readonly Body[]): Set<number> {
    const found = new Set<number>();
    const [own] = bodies;
    if (!own) return found;
    const eye = camera.position;
    const away = ({ x, z }: Body) => Math.hypot(x - eye.x, z - eye.z);
    const shown = bodies.filter((body) => body === own || away(body) < FAR);
    const reach = Math.max(...shown.map(away));
    const near = LOTS.filter(
      (lot) => lot.kind !== "rail" && !this.#falls.down(lot.id) && gapTo(lot, eye) < reach,
    );
    for (const lot of near) if (this.#pressing(lot, eye)) found.add(lot.id);
    for (const body of shown) this.#covering(eye, body, near, found);
    const idle = near.filter(({ id }) => !this.#falls.has(id) && !this.#fresh[id]);
    this.#looming(camera, away(own) * LOOMING.within, idle, found);
    return found;
  }

  #covering(eye: Vector3, body: Body, near: readonly Lot[], found: Set<number>): void {
    const [dx, dz] = [body.x - eye.x, body.z - eye.z];
    const away = Math.max(1, Math.hypot(dx, dz));
    const most = 1 - (body.wide * 0.4) / away;
    const hits = new Map<number, number>();
    let covered = 0;
    for (const { up, aside } of SPOTS) {
      const off = (aside * body.wide) / 2 / away;
      this.#way.set(body.x - dz * off, body.y + up * body.high, body.z + dx * off).sub(eye);
      const met = near.filter((lot) => entry(lot, eye, this.#way) < most);
      if (met.length) covered++;
      for (const { id } of met) hits.set(id, (hits.get(id) ?? 0) + 1);
    }
    for (const [id, count] of hits)
      if (this.#held[id]! > 0 || (covered > COVERED.most && count >= COVERED.one)) found.add(id);
  }

  #looming(
    camera: PerspectiveCamera,
    most: number,
    near: readonly Lot[],
    found: Set<number>,
  ): void {
    const eye = camera.position;
    const shares = new Map<number, number>();
    for (const { x, y } of PANES) {
      const way = this.#way.set(x, y, 0.5).unproject(camera).sub(eye);
      way.divideScalar(Math.max(1e-6, Math.hypot(way.x, way.z)));
      const ground = way.y < 0 ? -eye.y / way.y : Infinity;
      for (const lot of near)
        if (entry(lot, eye, way) < Math.min(most, ground))
          shares.set(lot.id, (shares.get(lot.id) ?? 0) + 1 / PANES.length);
    }
    for (const [id, share] of shares)
      if (share > (this.#held[id]! > 0 ? LOOMING.back : LOOMING.gone)) found.add(id);
  }
}

const eased = (at: number, up: boolean, secs: number): number =>
  Math.min(1, Math.max(0, at + ((up ? 1 : -1) * secs) / SECS));

const stageOf = (fade: number): number => (fade <= 0 ? 0 : fade >= 1 ? 2 : 1);
