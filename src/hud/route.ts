import { AKA, POST_BODY, POSTS_AT } from "#/rules/index.ts";
import type { HeroState, PostState, Side, Snapshot } from "#/rules/index.ts";
import { bodyOf, make, mark, minutes, wear, write } from "#/signs/index.ts";

const FAR = 300;
const HOURS = { ready: "昼", day: "昼", dusk: "夕方", night: "夜", over: "夜" } as const;

interface Stop {
  post: PostState;
  fill: HTMLElement;
  dot: HTMLElement;
}

const EDGE = 1.045;

const spotOf = (x: number, own: Side) =>
  Math.max(-EDGE, Math.min(EDGE, (own === AKA ? x : -x) / FAR)) * 50 + 50;

export class Route {
  readonly root = make("div", "route");
  readonly #hour = make("b", "hour");
  readonly #clock = make("time", "clock");
  readonly #shares = [make("b", "share"), make("b", "share")] as const;
  readonly #stops: Stop[] = [];
  readonly #pins = new Map<number, HTMLElement>();
  readonly #line = make("div", "line");
  #own: Side = AKA;

  constructor() {
    const title = (text: string, share: HTMLElement) => make("span", "", text, share);
    const names = make(
      "div",
      "names",
      title("味方の塔", this.#shares[0]),
      make("span", "now", this.#hour, this.#clock),
      title("敵の塔", this.#shares[1]),
    );
    this.root.append(names, this.#line);
  }

  #built(posts: readonly PostState[], own: Side): void {
    this.#own = own;
    this.#stops.length = 0;
    this.#line.replaceChildren();
    for (const post of posts) {
      const at = spotOf(post.x, own);
      const inner = POSTS_AT.filter(
        (each) => each.side === post.side && Math.abs(each.x) < Math.abs(post.x),
      ).reduce((most, each) => Math.max(most, Math.abs(each.x)), 0);
      const from = spotOf(Math.sign(post.x) * inner, own);
      const fill = make("i", "fill");
      const track = make("div", "track", fill);
      wear(track, "left", `${Math.min(at, from)}%`);
      wear(track, "width", `${Math.abs(at - from)}%`);
      mark(track, "foe", post.side !== own);
      const dot = make("i", `stop ${post.post}`);
      wear(dot, "left", `${at}%`);
      mark(dot, "foe", post.side !== own);
      this.#stops.push({ post, fill, dot });
      this.#line.append(track);
    }
    this.#line.append(...this.#stops.map(({ dot }) => dot), ...this.#pins.values());
  }

  #pinned(hero: HeroState, you: number): void {
    let pin = this.#pins.get(hero.id);
    if (!pin) {
      pin = make("i", "pin");
      pin.innerHTML = bodyOf(hero.hero);
      this.#pins.set(hero.id, pin);
      this.#line.append(pin);
    }
    mark(pin, "foe", hero.side !== this.#own);
    mark(pin, "you", hero.id === you);
    mark(pin, "out", hero.out > 0);
    mark(pin, "left", Math.cos(hero.face) * (this.#own === AKA ? 1 : -1) < 0);
    wear(pin, "left", `${spotOf(hero.x, this.#own).toFixed(1)}%`);
  }

  show({ flow, heroes, posts }: Snapshot, you: number): void {
    const own = heroes[you]?.side ?? AKA;
    if (this.#stops.length !== posts.length || own !== this.#own) this.#built(posts, own);
    write(this.#hour, HOURS[flow.phase]);
    write(this.#clock, minutes(flow.clock));
    this.#stops.forEach((stop, at) => {
      const { hp, hpMax, post, side } = posts[at]!;
      const share = hp / hpMax;
      wear(stop.fill, "width", `${(share * 100).toFixed(1)}%`);
      mark(stop.dot, "gone", hp <= 0);
      if (post === "tower")
        write(this.#shares[side === own ? 0 : 1], `${Math.ceil((hp / POST_BODY.tower.hp) * 100)}%`);
    });
    for (const hero of heroes) this.#pinned(hero, you);
  }
}
