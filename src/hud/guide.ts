import { MASS } from "#/rules/index.ts";
import type { HeroState, PostState, Snapshot } from "#/rules/index.ts";
import { make, mark, wear, write } from "#/signs/index.ts";

const ARROW = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 36 21H26v16H14V21H4Z" fill="currentColor"/></svg>`;

function goalOf(posts: readonly PostState[], me: HeroState): PostState | undefined {
  let best: PostState | undefined;
  let least = Infinity;
  for (const post of posts) {
    if (post.side === me.side || post.hp <= 0 || post.shut) continue;
    const far = Math.hypot(post.x - me.x, post.z - me.z);
    if (far < least) {
      least = far;
      best = post;
    }
  }
  return best;
}

export class Guide {
  readonly root = make("div", "guide");
  readonly #arrow = make("i", "arrow");
  readonly #text = make("b", "text");
  readonly #far = make("span", "far");

  constructor() {
    this.#arrow.innerHTML = ARROW;
    this.root.append(this.#arrow, make("div", "words", this.#text, this.#far));
  }

  show({ posts }: Snapshot, me: HeroState, turn: number): void {
    const hungry = me.mass < me.cap * MASS.ult * 0.8;
    const goal = goalOf(posts, me);
    mark(this.root, "hungry", hungry);
    if (hungry || !goal) {
      write(this.#text, "街を食え");
      write(this.#far, "でかくなれ");
      return;
    }
    const face = Math.atan2(goal.z - me.z, goal.x - me.x) - turn;
    wear(this.#arrow, "rotate", `${face.toFixed(2)}rad`);
    write(this.#text, goal.post === "tower" ? "敵の塔" : "敵の鉄塔");
    write(this.#far, `${Math.round(Math.hypot(goal.x - me.x, goal.z - me.z) / 10) * 10} m`);
  }
}
