import { Group } from "three/webgpu";
import type { Shade } from "#/broth/index.ts";
import type { Scene } from "#/play/index.ts";
import { AKA, HERO_BODY, HEROES, SHIRO } from "#/rules/index.ts";
import type { Arena, Cue, HeroId, HeroState, Side } from "#/rules/index.ts";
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

interface Cast {
  hero: HeroId;
  side: Side;
  puppet: Puppet;
}

export class Troupe {
  readonly root = new Group();
  readonly #puppets = new Map<number, Cast>();
  readonly #wings = new Map<string, Puppet[]>();
  readonly #mobs = new Mobs();
  readonly #posts: Posts;
  readonly #turn: () => number;
  #hashi: Hashi | undefined;
  #ladle: Ladle | undefined;

  constructor(turn: () => number, yaw: () => number) {
    this.#turn = turn;
    this.#posts = new Posts(yaw);
    this.root.add(this.#mobs.root, this.#posts.root);
  }

  get shades(): Shade[] {
    return [...(this.#hashi?.shades ?? []), ...(this.#ladle?.shades ?? [])];
  }

  *furnish({ posts }: Arena): Generator<void> {
    yield* this.#posts.furnish(posts);
    for (const hero of HEROES)
      for (const side of [AKA, SHIRO] as const) {
        this.#waiting(hero, side).push(this.#hired(hero, side));
        yield;
      }
    this.#hashi = new Hashi(this.#turn);
    this.root.add(this.#hashi.root);
    yield;
    this.#ladle = new Ladle(this.#turn);
    this.root.add(this.#ladle.root);
    yield;
    yield* this.#mobs.furnish();
  }

  renew(): void {
    for (const cast of this.#puppets.values()) this.#rest(cast);
    this.#puppets.clear();
    this.#mobs.renew();
    this.#posts.renew();
    this.#hashi?.renew();
    this.#ladle?.renew();
  }

  #hired(hero: HeroId, side: Side): Puppet {
    const puppet = puppetFor(hero, side);
    puppet.root.visible = false;
    this.root.add(puppet.root);
    return puppet;
  }

  #waiting(hero: HeroId, side: Side): Puppet[] {
    const key = `${hero}/${side}`;
    const list = this.#wings.get(key) ?? [];
    this.#wings.set(key, list);
    return list;
  }

  #rest({ hero, side, puppet }: Cast): void {
    puppet.root.visible = false;
    this.#waiting(hero, side).push(puppet);
  }

  #puppetOf({ id, hero, side }: HeroState): Puppet {
    const kept = this.#puppets.get(id);
    if (kept?.hero === hero && kept.side === side) return kept.puppet;
    if (kept) this.#rest(kept);
    const puppet = this.#waiting(hero, side).pop() ?? this.#hired(hero, side);
    puppet.renew();
    this.#puppets.set(id, { hero, side, puppet });
    return puppet;
  }

  #dismiss({ heroes }: Scene): void {
    for (const [id, cast] of this.#puppets) {
      if (heroes.some((hero) => hero.id === id)) continue;
      this.#rest(cast);
      this.#puppets.delete(id);
    }
  }

  draw(scene: Scene, clock: number, secs: number): void {
    this.#dismiss(scene);
    const { hashiX, hashiZ, phase, winner } = scene.flow;
    const over = phase === "over";
    const flow = over ? ({ ...scene.flow, hashi: "away", ladle: "away" } as const) : scene.flow;
    this.#hashi?.draw(flow, secs);
    this.#ladle?.draw(flow, secs);
    const tip = flow.hashi === "snap" || flow.hashi === "lift" ? this.#hashi?.tip : undefined;
    for (const hero of scene.heroes) {
      const held =
        hero.out > 0 && Math.hypot(hero.x - hashiX, hero.z - hashiZ) < HERO_BODY.radius + 3.4;
      const puppet = this.#puppetOf(hero);
      if (tip && held) {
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
