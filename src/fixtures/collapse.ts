import type { Build } from "./builds.ts";
import { HEAVY } from "./truss.ts";
import type { Link, Tale, Truss } from "./truss.ts";

export interface Way {
  x: number;
  z: number;
}

export const QUIET: Tale = { snap() {}, strike() {}, buckle() {} };

const LOW = 9;

const nodesOf = (truss: Truss) => [...Array(truss.nodes).keys()];

export function weigh(truss: Truss, { loads, chord, brace, pins }: Build): void {
  const { at, links } = truss;
  const mass = new Float64Array(truss.nodes);
  for (const { a, b, long } of links) {
    const wide = Math.hypot(at[a * 3]!, at[a * 3 + 2]!, at[b * 3]!, at[b * 3 + 2]!);
    const half = long * (0.006 + wide * 0.0012);
    mass[a]! += half;
    mass[b]! += half;
  }
  for (const [low, high, extra] of loads) {
    const hit = nodesOf(truss).filter((n) => at[n * 3 + 1]! >= low && at[n * 3 + 1]! <= high);
    for (const n of hit) mass[n]! += extra / hit.length;
  }
  mass.forEach((each, n) => {
    truss.light[n] = at[n * 3 + 1]! < pins ? 0 : 1 / each;
  });
  const above = (y: number) =>
    mass.reduce((sum, each, n) => sum + (at[n * 3 + 1]! > y ? each : 0), 0);
  for (const link of links) {
    const y = (at[link.a * 3 + 1]! + at[link.b * 3 + 1]!) / 2;
    const force = (HEAVY * above(y)) / 4 + HEAVY * 0.4;
    link.pull = force * (link.tall ? chord * 0.9 : brace);
    link.push = force * (link.tall ? chord : brace);
  }
  truss.grace = 1e6;
  truss.step(0.1, QUIET);
  for (let n = 0; n < 5; n++) truss.step(0.1, QUIET);
  for (const link of links) {
    const least = Math.abs(link.load) * 2.5;
    link.pull = Math.max(link.pull, least);
    link.push = Math.max(link.push, least);
  }
}

export class Collapse {
  readonly truss: Truss;
  readonly #build: Build;
  readonly #way: Way;
  readonly #feet: readonly number[];
  readonly #folds: number;
  readonly #high: number;
  age = 0;
  #done = 0;

  constructor(truss: Truss, build: Build, way: Way) {
    this.truss = truss;
    truss.grace = 9;
    this.#build = build;
    this.#way = way;
    const { rest, light } = truss;
    const lead = (n: number) => rest[n * 3]! * way.x + rest[n * 3 + 2]! * way.z;
    this.#feet = nodesOf(truss)
      .filter((n) => light[n] === 0)
      .toSorted((a, b) => lead(b) - lead(a));
    this.#folds = this.#feet.filter((n) => lead(n) > lead(this.#feet[0]!) * -0.4).length;
    this.#high = Math.max(...nodesOf(truss).map((n) => rest[n * 3 + 1]!));
  }

  get lean(): number {
    const { at, rest } = this.truss;
    let [out, up, all] = [0, 0, 0];
    for (const n of nodesOf(this.truss)) {
      const high = rest[n * 3 + 1]! / this.#high;
      if (high < 0.3 || high > 0.5) continue;
      out +=
        (at[n * 3]! - rest[n * 3]!) * this.#way.x +
        (at[n * 3 + 2]! - rest[n * 3 + 2]!) * this.#way.z;
      up += at[n * 3 + 1]!;
      all += 1;
    }
    return all ? Math.atan2(out, Math.max(0.1, up)) : 0;
  }

  get landed(): Way | null {
    const { at, rest } = this.truss;
    const [, neck] = this.#build.waist;
    const level = nodesOf(this.truss).filter((n) => Math.abs(rest[n * 3 + 1]! - neck) < 0.5);
    if (Math.min(...level.map((n) => at[n * 3 + 1]!)) > LOW) return null;
    const mean = (k: number) => level.reduce((sum, n) => sum + at[n * 3 + k]!, 0) / level.length;
    return { x: mean(0), z: mean(2) };
  }

  step(secs: number, tale: Tale): void {
    this.age += secs;
    const { field } = this.truss;
    const { knee, push } = this.#build;
    const { lean } = this;
    const { gap, folds } = { gap: this.#build.gap, folds: this.#folds };
    const deeds: readonly (readonly [due: boolean, deed: () => void])[] = [
      ...this.#feet
        .slice(0, folds)
        .map((foot, n) => [this.age > n * gap, () => this.#buckle(foot, 7, tale)] as const),
      [lean > this.#build.gives, () => this.#crack(0.5)],
      [lean > this.#build.parts, () => this.#crack(Number.NEGATIVE_INFINITY)],
      ...this.#feet
        .slice(folds)
        .map((foot, n) => [lean > 0.35 + n * 0.07, () => this.#lift(foot)] as const),
      [lean > 0.75, () => (this.truss.grace = 1.6)],
      [lean > 1.25, () => Object.assign(this.truss, { grace: 7, calm: 1.6 })],
    ];
    while (deeds[this.#done]?.[0]) deeds[this.#done++]![1]();
    const shove = lean < 0.6 ? HEAVY * push : 0;
    field.from = knee;
    field.over = this.#high;
    field.x = this.#way.x * shove;
    field.z = this.#way.z * shove;
    this.truss.step(secs, tale);
  }

  #knee(foot: number): number {
    const { rest } = this.truss;
    const out = (n: number) =>
      Math.hypot(rest[n * 3]! - rest[foot * 3]!, rest[n * 3 + 2]! - rest[foot * 3 + 2]!);
    return nodesOf(this.truss)
      .filter((n) => Math.abs(rest[n * 3 + 1]! - this.#build.knee) < 0.5)
      .toSorted((a, b) => out(a) - out(b))[0]!;
  }

  #buckle(foot: number, kick: number, tale: Tale): void {
    const { truss } = this;
    tale.buckle(truss.rest[foot * 3]!, truss.rest[foot * 3 + 2]!);
    const knee = this.#knee(foot);
    const tall = (link: Link) => link.tall;
    truss.loosen(knee, tall);
    truss.loosen(foot, tall);
    const [x, z] = [truss.at[knee * 3]!, truss.at[knee * 3 + 2]!];
    const out = Math.hypot(x, z) || 1;
    truss.go[knee * 3]! += (x / out) * kick;
    truss.go[knee * 3 + 2]! += (z / out) * kick;
  }

  #lift(foot: number): void {
    this.truss.light[foot] = 0.4;
  }

  #crack(behind: number): void {
    const { truss } = this;
    const { links, rest } = truss;
    const { x, z } = this.#way;
    const [low, high] = this.#build.waist;
    links.forEach((link, n) => {
      const [p, q] = [link.a, link.b].toSorted((a, b) => rest[a * 3 + 1]! - rest[b * 3 + 1]!);
      if (!link.live || rest[p! * 3 + 1]! > low + 1 || rest[q! * 3 + 1]! < high - 1) return;
      const ahead = [p!, q!].map((k) => rest[k * 3]! * x + rest[k * 3 + 2]! * z);
      if (Math.max(...ahead) > behind) truss.split(n, link.a === p ? "a" : "b");
    });
  }
}
