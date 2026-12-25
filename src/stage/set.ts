import { Color, Scene as Space } from "three/webgpu";
import type { Object3D } from "three/webgpu";
import { Broth } from "#/broth/index.ts";
import type { Stirrer } from "#/broth/index.ts";
import { Effects, SHIME_FALL } from "#/effects/index.ts";
import type { Aim } from "#/effects/index.ts";
import { Troupe } from "#/figures/index.ts";
import { PALETTE, sightOf } from "#/gloss/index.ts";
import type { Scene } from "#/play/index.ts";
import { Counter, Garnish, Steam, Udon, vessel } from "#/pot/index.ts";
import { AKA, MARK, SHIRO, TICKS } from "#/rules/index.ts";
import type { Arena } from "#/rules/index.ts";
import type { Eye } from "./eye.ts";
import { brinkOf, BURST } from "./finale.ts";

export class Set {
  readonly arena: Arena;
  readonly space = new Space();
  readonly #broth: Broth;
  readonly #troupe: Troupe;
  readonly #garnish: Garnish;
  readonly #counter: Counter;
  readonly #effects: Effects;
  readonly #udon = new Udon();
  readonly #steam = new Steam();
  readonly #before = new Map<string, { x: number; z: number }>();
  readonly #eye: () => Eye;
  #clock = 0;
  #over = 0;

  constructor(arena: Arena, eye: () => Eye) {
    this.arena = arena;
    this.#eye = eye;
    this.space.background = new Color(PALETTE.gloom).convertLinearToSRGB();
    this.#broth = new Broth(arena);
    this.#troupe = new Troupe(
      () => eye().turn,
      () => eye().yaw,
    );
    this.#garnish = new Garnish(arena);
    this.#counter = new Counter(arena.radius);
    this.#effects = new Effects(
      (ripple) => {
        if (ripple.power > 0) this.#broth.splash(ripple.x, ripple.z, ripple.size, ripple.power);
        if (ripple.side !== undefined)
          this.#broth.pour(ripple.x, ripple.z, ripple.size, ripple.side);
      },
      ({ x, z, power }) => {
        eye().jolt(x, z, power);
      },
    );
    const parts: Object3D[] = [
      this.#broth.mesh,
      vessel(arena.radius),
      this.#counter.root,
      this.#garnish.root,
      this.#udon.root,
      this.#steam.root,
      this.#troupe.root,
      this.#effects.root,
    ];
    this.space.add(...parts);
    for (const each of [this.space, ...parts]) {
      each.updateMatrix();
      each.matrixAutoUpdate = false;
    }
  }

  cast(): Generator<void> {
    return this.#troupe.furnish(this.arena);
  }

  furnish(): Generator<void> {
    return this.#effects.furnish();
  }

  renew(): void {
    this.#broth.renew();
    this.#troupe.renew();
    this.#effects.renew();
    this.#udon.renew();
    this.#before.clear();
    this.#clock = 0;
    this.#over = 0;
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
    const { camera, turn } = this.#eye();
    const shime = flow.phase === "shime" || flow.clock >= arena.times.shime;
    if (flow.phase === "over") this.#end(scene, secs);
    this.#clock = flow.phase === "over" ? this.#clock + secs : scene.tick / TICKS;
    this.#troupe.draw(scene, this.#clock, secs);
    this.#broth.update(this.#clock, secs, {
      soup,
      stirrers: this.#stirrers(scene, secs),
      shades: this.#troupe.shades,
      shime,
      view: sightOf(camera, 0),
    });
    this.#counter.draw(camera, turn);
    this.#steam.draw(camera.position.length(), this.#clock, secs);
    this.#garnish.draw(
      scene.heroes.find((hero) => hero.id === scene.you),
      this.#clock,
      secs,
    );
    if (shime) this.#udon.draw(secs, flow.clock - arena.times.shime, SHIME_FALL);
    this.#effects.draw(scene, this.#clock, secs, aim);
  }
}
