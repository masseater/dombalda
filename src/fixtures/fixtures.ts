import { Group } from "three/webgpu";
import type { Object3D, Vector3 } from "three/webgpu";
import { openView } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import type { MobState, PostState, Side } from "#/rules/index.ts";
import { Convoy } from "./convoy.ts";
import type { Shot } from "./finale.ts";
import { Grid } from "./grid.ts";
import type { Raze } from "./steelwork.ts";

export class Fixtures {
  readonly object: Object3D = new Group();
  readonly #grid: Grid;
  readonly #convoy: Convoy;

  private constructor(grid: Grid, convoy: Convoy) {
    this.#grid = grid;
    this.#convoy = convoy;
    this.object.add(...grid.objects, ...convoy.objects);
  }

  static async open(effects: Effects, own: Side): Promise<Fixtures> {
    const [grid, convoy] = await Promise.all([Grid.open(effects, own), Convoy.open(effects, own)]);
    return new Fixtures(grid, convoy);
  }

  posts(states: readonly PostState[]): void {
    this.#grid.posts(states);
    this.#convoy.posts(states);
  }

  topple(post: number, face: number): void {
    this.#grid.topple(post, face);
  }

  top(post: number, into: Vector3): Vector3 {
    return this.#grid.top(post, into);
  }

  mobs(was: readonly MobState[], now: readonly MobState[], share: number): void {
    this.#convoy.mobs(was, now, share);
  }

  wreck(mob: number, x: number, z: number): void {
    this.#convoy.wreck(mob, x, z);
  }

  tread(x: number, z: number, radius: number): void {
    this.#grid.tear(x, z, radius, radius * 2.6);
    this.#convoy.tread({ x, z, radius });
  }

  razed(): Raze[] {
    return this.#grid.razed();
  }

  shot(): Shot | null {
    return this.#grid.shot();
  }

  clear(eye: Vector3, subject: Vector3, wide: number): void {
    openView(eye, subject, this.#grid.shot() ? 1e-3 : wide);
  }

  step(secs: number, eye: Vector3): void {
    this.#grid.step(secs, eye);
    this.#convoy.step(secs, eye);
  }
}
