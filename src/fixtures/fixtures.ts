import { Group } from "three/webgpu";
import type { Object3D, Vector3 } from "three/webgpu";
import type { Effects } from "#/effects/index.ts";
import type { MobState, PostState, Side } from "#/rules/index.ts";
import { Convoy } from "./convoy.ts";
import type { Way } from "./collapse.ts";
import type { Shot } from "./finale.ts";
import { Grid } from "./grid.ts";
import { Halos } from "./halos.ts";
import { Sight } from "./sight.ts";
import type { Body } from "./sight.ts";
import type { Raze } from "./steelwork.ts";
import { Street } from "./street/street.ts";

export class Fixtures {
  readonly object: Object3D = new Group();
  readonly #grid: Grid;
  readonly #convoy: Convoy;
  readonly #street: Street;
  readonly #halos: Halos;
  readonly #feet: Way[] = [];
  readonly #sight = new Sight();
  #shot: Shot | null = null;

  private constructor(grid: Grid, convoy: Convoy, street: Street, halos: Halos) {
    this.#grid = grid;
    this.#convoy = convoy;
    this.#street = street;
    this.#halos = halos;
    this.object.add(...grid.objects, ...convoy.objects, ...street.objects, halos.batch.mesh);
  }

  static async open(effects: Effects, own: Side): Promise<Fixtures> {
    const halos = new Halos(1100);
    const [grid, convoy, street] = await Promise.all([
      Grid.open(effects, own, halos),
      Convoy.open(effects, own),
      Street.open(effects, halos),
    ]);
    return new Fixtures(grid, convoy, street, halos);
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
    this.#grid.stir(x, z, radius);
    this.#convoy.tread({ x, z, radius });
    this.#street.walked({ x, z, radius });
    this.#feet.push({ x, z });
  }

  razed(): Raze[] {
    return this.#grid.razed();
  }

  darkened(): { x: number; z: number }[] {
    return this.#street.darkened();
  }

  shot(): Shot | null {
    this.#shot = this.#grid.shot(this.#feet);
    return this.#shot;
  }

  clear(eye: Vector3, bodies: readonly Body[]): void {
    this.#sight.look(eye, bodies);
  }

  step(secs: number, eye: Vector3): void {
    this.#feet.length = 0;
    this.#halos.batch.begin();
    this.#grid.step(secs, eye, this.#sight);
    this.#convoy.step(secs, eye);
    for (const foot of this.#grid.trod()) this.#street.tread(foot);
    this.#street.step(secs, eye, this.#sight);
    this.#halos.batch.end();
  }
}
