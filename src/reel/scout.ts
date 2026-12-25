import { NOBODY, TICKS } from "#/rules/index.ts";
import type { Cue, HeroId } from "#/rules/index.ts";
import type { Scene } from "#/play/index.ts";
import { Broadcast } from "./broadcast.ts";
import type { Match } from "./broadcast.ts";
import { castAt, middleOf, vantage } from "./vantage.ts";
import type { Spot } from "./vantage.ts";

export const SIGHTS = ["lift", "ult", "rout", "ladle", "break", "melt", "brawl", "shime"] as const;
type SightKind = (typeof SIGHTS)[number];

interface View extends Spot {
  turn: number;
}

interface Finding {
  kind: SightKind;
  score: number;
  tick: number;
  what: string;
}

export interface Sight extends Finding, View {}

interface Ult {
  by: number;
  hero: HeroId;
  tick: number;
  struck: Set<number>;
  harm: number;
  view: View;
}

const STEP = 1000 / TICKS;
const ULT_SPAN = 1.5 * TICKS;
const ROUT_SPAN = 6 * TICKS;
const LINGER = TICKS;

function viewOf(scene: Scene, at: Spot): View {
  const x = Math.round(at.x);
  const z = Math.round(at.z);
  return { x, z, turn: vantage(scene, { x, z }) };
}

function fightAt(scene: Scene, at: Spot): View {
  return viewOf(scene, middleOf(castAt(scene, at), at));
}

class Lookout {
  readonly sights: Sight[] = [];
  #ults: Ult[] = [];
  #falls: number[] = [];
  #blows = 0;

  #note(view: View, finding: Finding): void {
    this.sights.push({ ...finding, ...view, score: Math.round(finding.score * 10) / 10 });
  }

  #settle(tick: number): void {
    const ripe = this.#ults.filter((ult) => tick - ult.tick > ULT_SPAN);
    this.#ults = this.#ults.filter((ult) => !ripe.includes(ult));
    for (const ult of ripe.filter(({ struck }) => struck.size > 1)) {
      const falls = this.#falls.filter((fall) => fall >= ult.tick).length;
      this.#note(ult.view, {
        kind: "ult",
        score: ult.struck.size * 4 + falls * 3 + ult.harm / 300,
        tick: ult.tick,
        what: [ult.hero, "が", ult.struck.size, "体に", ult.harm, "倒れ", falls].join(" "),
      });
    }
  }

  #hear(cue: Cue, scene: Scene, tick: number): void {
    if (cue.kind === "hashi" && cue.stage === "lift" && cue.prey !== NOBODY) {
      const prey = scene.heroes.find((hero) => hero.id === cue.prey);
      if (prey)
        this.#note(fightAt(scene, cue), {
          kind: "lift",
          score: castAt(scene, cue).length * 2 + prey.price / 100,
          tick,
          what: `${prey.hero} ¥${prey.price}`,
        });
    }
    if (cue.kind === "release" && cue.act === "ult")
      this.#ults.push({
        by: cue.by,
        hero: scene.heroes.find((each) => each.id === cue.by)!.hero,
        tick,
        struck: new Set(),
        harm: 0,
        view: fightAt(scene, cue),
      });
    if (cue.kind === "hit" && cue.to < scene.heroes.length) {
      this.#blows += 1;
      const ult = this.#ults.findLast((each) => each.by === cue.by);
      ult?.struck.add(cue.to);
      if (ult) ult.harm += cue.harm;
    }
    if (cue.kind === "fall") {
      this.#falls = [...this.#falls.filter((fall) => tick - fall < ROUT_SPAN), tick];
      const count = this.#falls.length;
      if (count >= 3)
        this.#note(fightAt(scene, cue), {
          kind: "rout",
          score: count * 4,
          tick,
          what: `${count} 体が続けて倒れる`,
        });
    }
    if (cue.kind === "ladle" && cue.stage === "pour") this.#gather(scene, "ladle", tick, cue);
    if (cue.kind === "break") {
      const post = scene.posts.find((each) => each.id === cue.to);
      if (post) this.#gather(scene, post.post === "core" ? "melt" : "break", tick, post);
    }
    if (cue.kind === "phase" && cue.phase === "shime")
      this.#gather(scene, "shime", tick, { x: 0, z: 0 });
  }

  #gather(scene: Scene, kind: SightKind, tick: number, at: Spot): void {
    const near = castAt(scene, at).length;
    this.#note(viewOf(scene, at), { kind, score: near * 3, tick, what: `周り ${near}` });
  }

  #count(scene: Scene, tick: number): void {
    const [thick] = scene.heroes
      .filter((hero) => hero.out <= 0)
      .map((hero) => ({ at: hero, near: castAt(scene, hero).length }))
      .toSorted((a, b) => b.near - a.near);
    if (thick && thick.near >= 4 && this.#blows >= 4)
      this.#note(fightAt(scene, thick.at), {
        kind: "brawl",
        score: thick.near * 2 + this.#blows / 2,
        tick,
        what: `${thick.near} 体、1 秒に ${this.#blows} 発`,
      });
    this.#blows = 0;
  }

  look(scene: Scene, tick: number): void {
    for (const cue of scene.cues) this.#hear(cue, scene, tick);
    this.#settle(tick);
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
