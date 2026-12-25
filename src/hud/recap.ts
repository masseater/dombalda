import { actionOf } from "#/heroes/index.ts";
import type { Scene } from "#/play/index.ts";
import type { Sign } from "#/paper/index.ts";
import { NOBODY, TICKS } from "#/rules/index.ts";
import type { Act, Cue, HeroState } from "#/rules/index.ts";

const SPAN = 9;

interface Wound {
  by: number;
  act: Act;
  step: number;
  harm: number;
  at: number;
}

export interface Blamed {
  hero: HeroState | undefined;
  sign: Sign | undefined;
  what: string;
  harm: number;
}

const SPILT = 0xff;
const THINGS = {
  bag: "もち巾着",
  core: "だしの素",
  naruto: "なると",
  aku: "灰汁",
  ladle: "おたま",
} as const;

export class Recap {
  #wounds: Wound[] = [];
  readonly #last = new Map<number, { act: Act; step: number }>();

  hear(cue: Cue, scene: Scene): void {
    if (cue.kind === "act" || cue.kind === "release")
      this.#last.set(cue.by, { act: cue.act, step: cue.step });
    if (cue.kind === "rise" && cue.to === scene.you) this.#wounds = [];
    if (cue.kind !== "hit" || cue.to !== scene.you) return;
    const at = scene.tick / TICKS;
    this.#wounds = this.#wounds.filter((wound) => at - wound.at < SPAN);
    const { act, step } = this.#last.get(cue.by) ?? { act: "none", step: 0 };
    this.#wounds.push({ by: cue.by, act, step, harm: cue.harm, at });
  }

  #named(wound: Wound, scene: Scene): Blamed {
    const { harm, by, act, step } = wound;
    const hero = scene.heroes.find((each) => each.id === by);
    if (hero) {
      const what = act === "none" ? "" : actionOf(hero.hero, act, step).name;
      return { hero, sign: undefined, what, harm };
    }
    const post = scene.posts.find((each) => each.id === by);
    const sign = post ? post.post : by === NOBODY || by === SPILT ? "ladle" : "aku";
    return { hero, sign, what: THINGS[sign], harm };
  }

  blame(scene: Scene): Blamed[] {
    const sums = new Map<string, Blamed>();
    for (const wound of this.#wounds) {
      const named = this.#named(wound, scene);
      const key = (named.hero?.id.toString() ?? "") + named.what;
      const kept = sums.get(key);
      if (kept) kept.harm += named.harm;
      else sums.set(key, named);
    }
    return [...sums.values()].sort((a, b) => b.harm - a.harm).slice(0, 3);
  }
}
