import { Color, Mesh, Scene as Space } from "three/webgpu";
import type { Material } from "three/webgpu";
import { Broth } from "#/broth/index.ts";
import type { Stirrer } from "#/broth/index.ts";
import { Effects, SHIME_FALL } from "#/effects/index.ts";
import type { Aim, Jolt } from "#/effects/index.ts";
import { Troupe } from "#/figures/index.ts";
import { PALETTE, sightOf } from "#/gloss/index.ts";
import type { Scene } from "#/play/index.ts";
import { Counter, Garnish, Udon, vessel } from "#/pot/index.ts";
import { AKA, MARK, SHIRO, TICKS } from "#/rules/index.ts";
import type { Arena } from "#/rules/index.ts";
import type { Eye } from "./eye.ts";
import { brinkOf, BURST } from "./finale.ts";

export class Set {
  readonly space = new Space();
  readonly #broth: Broth;
  readonly #troupe: Troupe;
  readonly #garnish: Garnish;
  readonly #counter: Counter;
  readonly #effects: Effects;
  readonly #udon = new Udon();
  readonly #before = new Map<string, { x: number; z: number }>();
  readonly #eye: Eye;
  #clock = 0;
  #over = 0;

  constructor(arena: Arena, eye: Eye, jolt: (jolt: Jolt) => void) {
    this.#eye = eye;
    this.space.background = new Color(PALETTE.gloom).convertLinearToSRGB();
    this.#broth = new Broth(arena);
    this.#troupe = new Troupe(
      () => eye.turn,
      () => eye.yaw,
    );
    this.#garnish = new Garnish(arena);
    this.#counter = new Counter(arena.radius, eye.camera);
    this.#effects = new Effects((ripple) => {
      if (ripple.power > 0) this.#broth.splash(ripple.x, ripple.z, ripple.size, ripple.power);
      if (ripple.side !== undefined) this.#broth.pour(ripple.x, ripple.z, ripple.size, ripple.side);
    }, jolt);
    Array.from(this.#troupe.furnish());
    Array.from(this.#effects.furnish());
    this.space.add(
      this.#broth.mesh,
      vessel(arena.radius),
      this.#counter.root,
      this.#garnish.root,
      this.#udon.root,
      this.#troupe.root,
      this.#effects.root,
    );
  }

  #stirrers(scene: Scene, secs: number): Stirrer[] {
    const list: Stirrer[] = [];
    const add = (key: string, x: number, z: number, size: number, shade: number) => {
      const old = this.#before.get(key);
      const vx = old && secs > 0 ? (x - old.x) / secs : 0;
      const vz = old && secs > 0 ? (z - old.z) / secs : 0;
      this.#before.set(key, { x, z });
      if (vx * vx + vz * vz < 2500) list.push({ x, z, vx, vz, size, shade });
    };
    for (const hero of scene.heroes)
      if (hero.out <= 0)
        add(`h${hero.id}`, hero.x, hero.z, 1.5, hero.marks & MARK.dive ? 0.35 : 0.5);
    for (const mob of scene.mobs) add(`m${mob.id}`, mob.x, mob.z, 0.9, 0.45);
    return list;
  }

  #end(scene: Scene, secs: number): void {
    const early = this.#over < BURST;
    this.#over += secs;
    if (!early || this.#over < BURST || scene.flow.winner === "draw") return;
    const { x, z } = brinkOf(scene);
    this.#broth.flood(x, z, scene.flow.winner === "aka" ? AKA : SHIRO);
  }

  play(scene: Scene, secs: number, aim: Aim | undefined): void {
    const { flow, soup, arena } = scene;
    const shime = flow.phase === "shime" || flow.clock >= arena.times.shime;
    if (flow.phase === "over") this.#end(scene, secs);
    this.#clock = flow.phase === "over" ? this.#clock + secs : scene.tick / TICKS;
    this.#troupe.draw(scene, this.#clock, secs);
    this.#broth.update(this.#clock, secs, {
      soup,
      stirrers: this.#stirrers(scene, secs),
      shades: this.#troupe.shades,
      shime,
      view: sightOf(this.#eye.camera, 0),
    });
    this.#counter.draw(this.#eye.turn);
    this.#garnish.draw(
      scene.heroes.find((hero) => hero.id === scene.you),
      this.#clock,
      secs,
    );
    if (shime) this.#udon.draw(secs, flow.clock - arena.times.shime, SHIME_FALL);
    this.#effects.draw(scene, this.#clock, secs, aim);
  }

  close(): void {
    this.space.traverse((each) => {
      if (!(each instanceof Mesh)) return;
      each.geometry.dispose();
      (each.material as Material).dispose();
    });
  }
}
