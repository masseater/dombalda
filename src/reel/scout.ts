import { NOBODY, TICKS } from "#/rules/index.ts";
import type { Cue } from "#/rules/index.ts";
import type { Scene } from "#/play/index.ts";
import { Broadcast } from "./broadcast.ts";
import type { Match } from "./broadcast.ts";

export const SIGHTS = ["lift", "ult", "rout", "ladle", "break", "melt", "brawl", "shime"] as const;
type SightKind = (typeof SIGHTS)[number];

export interface Sight {
  kind: SightKind;
  score: number;
  tick: number;
  x: number;
  z: number;
  what: string;
}

interface Spot {
  x: number;
  z: number;
}

interface Ult extends Spot {
  by: number;
  tick: number;
  struck: Set<number>;
  harm: number;
}

const STEP = 1000 / TICKS;
const REACH = 8;
const ULT_SPAN = 1.5 * TICKS;
const ROUT_SPAN = 6 * TICKS;
const LINGER = TICKS;

function crowd(scene: Scene, { x, z }: Spot): number {
  return scene.heroes.filter(
    (hero) => hero.out === 0 && (hero.x - x) ** 2 + (hero.z - z) ** 2 < REACH ** 2,
  ).length;
}

class Lookout {
  readonly sights: Sight[] = [];
  #ults: Ult[] = [];
  #falls: number[] = [];
  #blows = 0;

  #note(kind: SightKind, score: number, tick: number, at: Spot, what: string): void {
    this.sights.push({
      kind,
      score: Math.round(score * 10) / 10,
      tick,
      x: Math.round(at.x),
      z: Math.round(at.z),
      what,
    });
  }

  #settle(scene: Scene, tick: number): void {
    const ripe = this.#ults.filter((ult) => tick - ult.tick > ULT_SPAN);
    this.#ults = this.#ults.filter((ult) => !ripe.includes(ult));
    for (const ult of ripe.filter(({ struck }) => struck.size > 1)) {
      const falls = this.#falls.filter((fall) => fall >= ult.tick).length;
      const hero = scene.heroes.find((each) => each.id === ult.by)?.hero;
      this.#note(
        "ult",
        ult.struck.size * 4 + falls * 3 + ult.harm / 300,
        ult.tick,
        ult,
        `${hero} が ${ult.struck.size} 体に ${ult.harm}、倒れ ${falls}`,
      );
    }
  }

  #hear(cue: Cue, scene: Scene, tick: number): void {
    if (cue.kind === "hashi" && cue.stage === "lift" && cue.prey !== NOBODY) {
      const prey = scene.heroes.find((hero) => hero.id === cue.prey);
      const near = crowd(scene, cue);
      if (prey)
        this.#note("lift", near * 2 + prey.price / 100, tick, cue, `${prey.hero} ¥${prey.price}`);
    }
    if (cue.kind === "release" && cue.act === "ult")
      this.#ults.push({ by: cue.by, x: cue.x, z: cue.z, tick, struck: new Set(), harm: 0 });
    if (cue.kind === "hit" && cue.to < scene.heroes.length) {
      this.#blows += 1;
      const ult = this.#ults.findLast((each) => each.by === cue.by);
      ult?.struck.add(cue.to);
      if (ult) ult.harm += cue.harm;
    }
    if (cue.kind === "fall") {
      this.#falls = [...this.#falls.filter((fall) => tick - fall < ROUT_SPAN), tick];
      const count = this.#falls.length;
      if (count >= 3) this.#note("rout", count * 4, tick, cue, `${count} 体が続けて倒れる`);
    }
    if (cue.kind === "ladle" && cue.stage === "pour")
      this.#note("ladle", crowd(scene, cue) * 3, tick, cue, `周り ${crowd(scene, cue)}`);
    if (cue.kind === "break") {
      const post = scene.posts.find((each) => each.id === cue.to);
      if (!post) return;
      const near = crowd(scene, post);
      this.#note(post.post === "core" ? "melt" : "break", near * 3, tick, post, `周り ${near}`);
    }
    if (cue.kind === "phase" && cue.phase === "shime")
      this.#note("shime", crowd(scene, { x: 0, z: 0 }), tick, { x: 0, z: 0 }, "シメが始まる");
  }

  #count(scene: Scene, tick: number): void {
    const [middle] = scene.heroes
      .filter((hero) => hero.out === 0)
      .map((hero) => ({ hero, near: crowd(scene, hero) }))
      .toSorted((a, b) => b.near - a.near);
    if (middle && middle.near >= 4 && this.#blows >= 4)
      this.#note(
        "brawl",
        middle.near * 2 + this.#blows / 2,
        tick,
        middle.hero,
        `${middle.near} 体、1 秒に ${this.#blows} 発`,
      );
    this.#blows = 0;
  }

  look(scene: Scene, tick: number): void {
    for (const cue of scene.cues) this.#hear(cue, scene, tick);
    this.#settle(scene, tick);
    if (tick % TICKS === 0) this.#count(scene, tick);
  }
}

export function scout(match: Match): Sight[] {
  const broadcast = new Broadcast(match);
  const lookout = new Lookout();
  let left = LINGER;
  for (let tick = 1; left > 0; tick++) {
    const now = tick * STEP;
    broadcast.beat(now);
    const scene = broadcast.session.frame(now);
    if (!scene) continue;
    lookout.look(scene, tick);
    if (scene.flow.phase === "over") left -= 1;
  }
  return lookout.sights;
}
