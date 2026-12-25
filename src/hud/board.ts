import { kitOf } from "#/heroes/index.ts";
import { NOBODY, POST_IDS } from "#/rules/index.ts";
import type { Cue, HeroState, Snapshot } from "#/rules/index.ts";
import { bodyOf, make, mark, write } from "#/signs/index.ts";

const LASTS = 3.4;
const FEED = 6;
const MOST = 4;
const REPEATS = 10;

interface Line {
  root: HTMLElement;
  left: number;
}

const picture = (hero: HeroState, foe: boolean): HTMLElement => {
  const pin = make("i", foe ? "who foe" : "who");
  pin.innerHTML = bodyOf(hero.hero);
  return pin;
};

export class Board {
  readonly root = make("div", "board");
  readonly feed = make("div", "feed");
  readonly #lines: Line[] = [];
  #left = 0;
  #ripe = false;
  #hushed = 0;

  #say(text: string, kind: "good" | "bad" | "plain"): void {
    write(this.root, text);
    this.root.dataset["kind"] = kind;
    this.#left = LASTS;
  }

  ripen(ripe: boolean, secs: number): void {
    this.#hushed -= secs;
    if (ripe && !this.#ripe && this.#hushed <= 0) {
      this.#say("大技が撃てる", "good");
      this.#hushed = REPEATS;
    }
    this.#ripe = ripe;
  }

  hear(cues: readonly Cue[], { heroes, posts }: Snapshot, you: number): void {
    const own = heroes[you]?.side;
    for (const cue of cues) {
      if (cue.kind === "fall") this.#fell(cue.by, cue.to, heroes, own);
      else if (cue.kind === "break") {
        const post = posts[cue.to - POST_IDS]!;
        const ours = post.side === own;
        const what = post.post === "tower" ? "塔" : "鉄塔";
        this.#say(ours ? `味方の${what}が倒された` : `敵の${what}を倒した`, ours ? "bad" : "good");
      } else if (cue.kind === "phase" && cue.phase === "night")
        this.#say("夜。塔がもろい", "plain");
    }
  }

  #fell(by: number, to: number, heroes: readonly HeroState[], own: number | undefined): void {
    const lost = heroes[to]!;
    const won = by === NOBODY || by > heroes.length ? undefined : heroes[by];
    const root = make(
      "div",
      "line",
      ...(won ? [picture(won, won.side !== own), kitOf(won.hero).name] : ["塔"]),
      make("i", "arrow"),
      picture(lost, lost.side !== own),
      kitOf(lost.hero).name,
    );
    this.feed.prepend(root);
    this.#lines.unshift({ root, left: FEED });
    for (const line of this.#lines.splice(MOST)) line.root.remove();
  }

  step(secs: number): void {
    this.#left -= secs;
    mark(this.root, "shown", this.#left > 0);
    for (const line of this.#lines) line.left -= secs;
    while (this.#lines.length > 0 && this.#lines.at(-1)!.left <= 0)
      this.#lines.pop()!.root.remove();
  }
}
