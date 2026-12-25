import { Group } from "three/webgpu";
import type { Shade } from "#/broth/index.ts";
import type { Scene } from "#/play/index.ts";
import { AKA, HERO_BODY } from "#/rules/index.ts";
import type { Cue, HeroId, HeroState, Side } from "#/rules/index.ts";
import { Ebi } from "./ebi.ts";
import type { Bearing, Mood, Puppet } from "./figure.ts";
import { Gyu } from "./gyu.ts";
import { Hamaguri } from "./hamaguri.ts";
import { Hashi } from "./hashi.ts";
import { Kani } from "./kani.ts";
import { Ladle } from "./ladle.ts";
import { Mobs } from "./mobs.ts";
import { Mochi } from "./mochi.ts";
import { Negi } from "./negi.ts";
import { Posts } from "./posts.ts";
import { Shiitake } from "./shiitake.ts";
import { Tofu } from "./tofu.ts";

const FIGURES: Record<HeroId, new (side: Side) => Puppet> = {
  ebi: Ebi,
  negi: Negi,
  tofu: Tofu,
  gyu: Gyu,
  mochi: Mochi,
  hamaguri: Hamaguri,
  shiitake: Shiitake,
  kani: Kani,
};

const GRIP = 1.3;

const AURAS: ReadonlySet<Bearing["aura"]> = new Set(["kuzushi", "tsuyu", "kasa"]);

export function puppetFor(hero: HeroId, side: Side): Puppet {
  return new FIGURES[hero](side);
}

export class Troupe {
  readonly root = new Group();
  readonly #puppets = new Map<number, { hero: HeroId; puppet: Puppet }>();
  readonly #mobs = new Mobs();
  readonly #posts: Posts;
  readonly #hashi: Hashi;
  readonly #ladle: Ladle;

  constructor(turn: () => number, yaw: () => number) {
    this.#posts = new Posts(yaw);
    this.#hashi = new Hashi(turn);
    this.#ladle = new Ladle(turn);
    this.root.add(this.#mobs.root, this.#posts.root, this.#hashi.root, this.#ladle.root);
  }

  get shades(): Shade[] {
    return [...this.#hashi.shades, ...this.#ladle.shades];
  }

  #puppetOf(hero: HeroState): Puppet {
    const kept = this.#puppets.get(hero.id);
    if (kept?.hero === hero.hero) return kept.puppet;
    kept?.puppet.root.removeFromParent();
    const puppet = puppetFor(hero.hero, hero.side);
    this.#puppets.set(hero.id, { hero: hero.hero, puppet });
    this.root.add(puppet.root);
    return puppet;
  }

  draw(scene: Scene, clock: number, secs: number): void {
    const { hashiX, hashiZ, phase, winner } = scene.flow;
    const over = phase === "over";
    const flow = over ? ({ ...scene.flow, hashi: "away", ladle: "away" } as const) : scene.flow;
    this.#hashi.draw(flow, secs);
    this.#ladle.draw(flow, secs);
    const lifted = flow.hashi === "snap" || flow.hashi === "lift";
    for (const hero of scene.heroes) {
      const held =
        lifted &&
        hero.out > 0 &&
        Math.hypot(hero.x - hashiX, hero.z - hashiZ) < HERO_BODY.radius + 3.4;
      const puppet = this.#puppetOf(hero);
      if (held) {
        const tip = this.#hashi.tip;
        puppet.pose(
          { ...hero, x: tip.x, z: tip.z, lift: tip.y - GRIP, act: "none", marks: 0 },
          clock,
          secs,
          { mood: "held", aura: "none" },
        );
        continue;
      }
      const won = winner === (hero.side === AKA ? "aka" : "shiro");
      const mood: Mood = !over || winner === "draw" ? "play" : won ? "win" : "lose";
      const aura = scene.zones.find((zone) => zone.by === hero.id && AURAS.has(zone.zone))?.zone;
      const shown = over ? ({ ...hero, act: "none", marks: 0 } as const) : hero;
      puppet.pose(shown, clock, secs, { mood, aura: over ? "none" : (aura ?? "none") });
    }
    for (const cue of scene.cues) this.#hear(cue);
    this.#mobs.draw(scene.mobs, clock, secs);
    this.#posts.draw(scene.posts, clock, secs);
  }

  #hear(cue: Cue): void {
    if (cue.kind === "fall") this.#puppets.get(cue.to)?.puppet.hold(0.16);
    if (cue.kind !== "hit" || !cue.heavy) return;
    this.#puppets.get(cue.by)?.puppet.hold(0.07);
    this.#puppets.get(cue.to)?.puppet.hold(0.1);
  }
}
