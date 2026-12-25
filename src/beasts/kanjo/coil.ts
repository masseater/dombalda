import { Vector3 } from "three/webgpu";
import { march, Trail } from "#/cast/index.ts";
import { chase, clamp, mix, TAU, turnToward, wrapTurn } from "#/math.ts";
import { outward } from "../space.ts";
import type { Stance } from "../stance.ts";

export const LONG = 51.1;
const GAP = 1;
const POINTS = 74;
const TIGHT = 9.5;
const WAVE = 42;
const WEAVE = 4.4;
const FALL = 260;
const LAG = 3.4;
const SCRAPES = 26;

export interface Haste {
  quick: number;
  lazy: number;
}

interface Pull {
  speed: number;
  lead: number;
  weaves: boolean;
}

const evenly = (line: readonly Vector3[], count: number): Vector3[] => {
  let [at, next] = [line[0]!, 1];
  return Array.from({ length: count }, (_, n) => {
    if (n) ({ at, next } = march(line, at, next, GAP));
    return at;
  });
};

export class Coil {
  readonly trail = new Trail(POINTS);
  readonly root = new Vector3();
  way = 0;
  pace = 0;
  ran = 0;
  weave = 0;
  scraped: number[] = [];
  readonly #lags = new Float32Array(POINTS + 1);
  readonly #centre = new Vector3();
  #high = 0;
  #face = 0;

  settle(stance: Stance, line: readonly Vector3[]): void {
    const world = line.map((at) => outward(stance, at, new Vector3()));
    for (const at of world) at.y = Math.max(0, at.y);
    this.trail.lay(world[0]!, stance.face, GAP * stance.size);
    this.trail.bend(world, GAP * stance.size, 1);
    this.#centre.set(stance.x, stance.lift, stance.z);
    this.#face = stance.face;
    this.#lags.fill(0);
    this.pace = this.weave = this.#high = 0;
    this.#rooted(0);
  }

  moved({ x, z, lift, size }: Stance, loose: boolean): Vector3 {
    const gone = new Vector3(x, lift, z).sub(this.#centre);
    this.#centre.set(x, lift, z);
    if (loose || gone.lengthSq() > (60 * size) ** 2) {
      this.trail.shift(gone.x, gone.y, gone.z);
      this.root.add(gone);
      this.root.y = Math.max(0, this.root.y);
    }
    return gone;
  }

  get phase(): number {
    return (this.ran / WAVE) * TAU;
  }

  get slew(): number {
    return Math.atan(this.weave * Math.cos(this.phase) * (TAU / WAVE));
  }

  tow(stance: Stance, { speed, lead, weaves }: Pull, secs: number): number[] {
    const { x, z, size, vx, vz, lift } = stance;
    const { root, trail } = this;
    const [dx, dz] = [x - root.x, z - root.z];
    const far = Math.hypot(dx, dz);
    const toward = Math.atan2(dz, dx);
    const off = Math.abs(wrapTurn(toward - this.way));
    const along = Math.max(0, vx * Math.cos(this.way) + vz * Math.sin(this.way));
    let pace = Math.max(0, along + (far - lead * size) * 8 * Math.max(0.2, Math.cos(off)));
    if (off > 1.1 && far > lead * size) pace = Math.max(pace, 34 * size, speed * size * 0.7);
    const quick = (240 * size + Math.abs(this.pace) * 11) * secs;
    this.pace += clamp(pace - this.pace, -quick * 1.7, quick);
    const step = this.pace * secs;
    this.way = turnToward(this.way, toward, step / (TIGHT * size));
    this.ran += step / size;
    this.weave = chase(this.weave, weaves ? WEAVE * clamp((speed - 12) / 30, 0, 1) : 0, 5, secs);
    this.#high = chase(this.#high, lift, Math.max(7, speed / 6), secs);
    root.x += Math.cos(this.way) * step;
    root.y = Math.max(0, this.#high);
    root.z += Math.sin(this.way) * step;
    const aside = this.weave * size * Math.sin(this.phase);
    const front = root.clone();
    front.x -= Math.sin(this.way) * aside;
    front.z += Math.cos(this.way) * aside;
    trail.feed(front, GAP * size);
    this.scraped = [];
    const struck = trail.drop(secs, FALL * size);
    trail.soften(8.8 * size);
    this.#lags.fill(0);
    this.#face = stance.face;
    return struck;
  }

  gather(
    stance: Stance,
    line: readonly Vector3[],
    { quick, lazy }: Haste,
    grip: number,
    secs: number,
  ): void {
    const { x, z, lift, face, size } = stance;
    const { front, points } = this.trail;
    const turned = wrapTurn(face - this.#face);
    this.#face = face;
    const goals = evenly(line, POINTS + 1);
    const before = this.#spots();
    [front, ...points].forEach((point, n) => {
      const share = 1 - Math.exp(-mix(quick, lazy, n / POINTS) * grip * secs);
      const lag = clamp(this.#lags[n]! - turned, -LAG, LAG);
      const [c, s] = [Math.cos(face + lag), Math.sin(face + lag)];
      const [dx, dz] = [(point.x - x) / size, (point.z - z) / size];
      const goal = goals[n]!;
      const ahead = mix(dx * c + dz * s, goal.x, share);
      const aside = mix(dz * c - dx * s, goal.z, share);
      this.#lags[n] = lag * (1 - share);
      const [e, t] = [Math.cos(face + this.#lags[n]!), Math.sin(face + this.#lags[n]!)];
      point.x = x + (ahead * e - aside * t) * size;
      point.y = mix(point.y, Math.max(0, lift + goal.y * size), share);
      point.z = z + (ahead * t + aside * e) * size;
    });
    this.trail.stretch(GAP * size);
    this.trail.soften(8.8 * size);
    this.#scrape(before, SCRAPES * size * secs);
    this.weave = 0;
    this.#high = front.y;
    this.#rooted(secs);
  }

  bend(stance: Stance, line: readonly Vector3[], share: number, secs: number): void {
    const before = this.#spots();
    const world = line.map((at) => outward(stance, at, new Vector3()));
    for (const at of world) at.y = Math.max(0, at.y);
    this.trail.bend(world, GAP * stance.size, share);
    this.#scrape(before, SCRAPES * stance.size * secs);
    this.#lags.fill(0);
    this.#face = stance.face;
    this.weave = 0;
    this.#rooted(0);
  }

  #spots(): readonly (readonly [number, number])[] {
    return this.trail.points.map(({ x, z }) => [x, z] as const);
  }

  #scrape(before: readonly (readonly [number, number])[], least: number): void {
    this.scraped = this.trail.points.flatMap(({ x, y, z }, n) => {
      const [wasX, wasZ] = before[n]!;
      return least > 0 && y < 1 && Math.hypot(x - wasX, z - wasZ) > least ? [n] : [];
    });
  }

  #rooted(secs: number): void {
    const { front, points } = this.trail;
    if (secs > 0) {
      const step = Math.hypot(front.x - this.root.x, front.z - this.root.z);
      this.pace = chase(this.pace, step / secs, 12, secs);
    } else this.pace = 0;
    this.root.copy(front);
    const next = points[2]!;
    this.way = Math.atan2(front.z - next.z, front.x - next.x);
  }
}
