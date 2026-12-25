import { Group } from "three/webgpu";
import type { Scene } from "#/play/index.ts";
import { HERO_BODY } from "#/rules/index.ts";
import type { HeroId, HeroState, Side } from "#/rules/index.ts";
import { Ebi } from "./ebi.ts";
import type { Figure } from "./figure.ts";
import { Hashi } from "./hashi.ts";
import { Ladle } from "./ladle.ts";
import { Mobs } from "./mobs.ts";
import { Negi } from "./negi.ts";
import { Posts } from "./posts.ts";
import { StandIn } from "./stand-ins.ts";

export function figureFor(hero: HeroId, side: Side): Figure {
  if (hero === "ebi") return new Ebi(side);
  if (hero === "negi") return new Negi(side);
  return new StandIn(side, hero);
}

export class Troupe {
  readonly root = new Group();
  readonly #heroes = new Map<number, { hero: HeroId; figure: Figure }>();
  readonly #mobs = new Mobs();
  readonly #posts: Posts;
  readonly #hashi: Hashi;
  readonly #ladle: Ladle;

  constructor(turn: () => number) {
    this.#posts = new Posts(turn);
    this.#hashi = new Hashi(turn);
    this.#ladle = new Ladle(turn);
    this.root.add(this.#mobs.root, this.#posts.root, this.#hashi.root, this.#ladle.root);
  }

  #figureOf(hero: HeroState): Figure {
    const kept = this.#heroes.get(hero.id);
    if (kept?.hero === hero.hero) return kept.figure;
    kept?.figure.root.removeFromParent();
    const made = figureFor(hero.hero, hero.side);
    this.#heroes.set(hero.id, { hero: hero.hero, figure: made });
    this.root.add(made.root);
    return made;
  }

  draw(scene: Scene, clock: number, secs: number): void {
    this.#hashi.draw(scene.flow, clock, secs);
    this.#ladle.draw(scene.flow, clock, secs);
    const { hashi, hashiX, hashiZ } = scene.flow;
    const lifted = hashi === "snap" || hashi === "lift";
    for (const hero of scene.heroes) {
      const held =
        lifted &&
        hero.out > 0 &&
        Math.hypot(hero.x - hashiX, hero.z - hashiZ) < HERO_BODY.radius + 3.4;
      const figure = this.#figureOf(hero);
      if (held) {
        const tip = this.#hashi.tip;
        figure.pose({ ...hero, out: 0, x: tip.x, z: tip.z, lift: tip.y, act: "none" }, clock, secs);
      } else figure.pose(hero, clock, secs);
    }
    this.#mobs.draw(scene.mobs, clock, secs);
    this.#posts.draw(scene.posts, clock, secs);
  }
}
