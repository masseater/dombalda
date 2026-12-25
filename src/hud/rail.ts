import {
  Faces,
  label,
  make,
  mark,
  minutes,
  sign,
  wear,
  write,
  yen,
  drawing,
} from "#/paper/index.ts";
import type { Sign } from "#/paper/index.ts";
import type { Scene } from "#/play/index.ts";
import { AKA, doneOf, DONENESS, MARK, PRICE, rival } from "#/rules/index.ts";
import type { HeroState, Side } from "#/rules/index.ts";

const WAVE = '<path d="M0 0H9C19 9 1 21 11 30H0Z"/>';

class Tag {
  readonly root = make("div", "tag");
  readonly #face = make("img", "tag-face");
  readonly #level = make("b", "tag-level");
  readonly #price = make("span", "tag-price");
  readonly #health = make("i", "tag-health", make("i", ""));
  readonly #done = make("i", "tag-done", make("i", ""));
  readonly #out = make("b", "tag-out");

  constructor() {
    this.#face.alt = "";
    this.root.append(
      sign("hashi", "tag-prey"),
      make("div", "tag-card", this.#face, this.#level, this.#price, this.#health, this.#done),
      this.#out,
      sign("leaf", "tag-leaf"),
    );
  }

  draw(hero: HeroState, faces: Faces, own: boolean, prized: boolean, hunted: boolean): void {
    faces.show(this.#face, hero.hero, hero.side);
    write(this.#level, hero.level.toString());
    write(this.#price, yen(hero.price));
    wear(this.#health, "--share", (hero.hp / hero.hpMax).toFixed(3));
    wear(this.#done, "--share", (hero.done / DONENESS.most).toFixed(3));
    label(this.root, "done", doneOf(hero.done));
    label(this.root, "side", hero.side === AKA ? "aka" : "shiro");
    mark(this.root, "own", own);
    mark(this.root, "prized", prized);
    mark(this.root, "hunted", hunted);
    mark(this.root, "low", hero.out <= 0 && hero.hp / hero.hpMax < 0.3);
    mark(this.root, "hidden", hero.out <= 0 && (hero.marks & MARK.unseen) > 0);
    mark(this.root, "gone", hero.out > 0);
    if (hero.out > 0) write(this.#out, Math.ceil(hero.out).toString());
  }
}

interface Coming {
  root: HTMLElement;
  left: HTMLElement;
}

function coming(name: Sign): Coming {
  const left = make("b", "");
  return { root: make("span", "coming coming-" + name, sign(name), left), left };
}

const SOON = 60;
const COMING = ["hashi", "aku", "shime"] as const;

export class Rail {
  readonly root = make("div", "rail");
  readonly #faces: Faces;
  readonly #own = make("div", "crew crew-own");
  readonly #foe = make("div", "crew crew-foe");
  readonly #tags = new Map<number, Tag>();
  readonly #pour = make("i", "pot-pour", drawing("0 0 20 30", "pot-wave", WAVE));
  readonly #ours = make("b", "kills");
  readonly #theirs = make("b", "kills");
  readonly #share = make("span", "pot-share");
  readonly #clock = make("b", "clock");
  readonly #next = { hashi: coming("hashi"), aku: coming("aku"), shime: coming("shime") };
  readonly #queue = make("div", "queue");

  constructor(faces: Faces) {
    this.#faces = faces;
    for (const wave of this.#pour.querySelectorAll("svg"))
      wave.setAttribute("preserveAspectRatio", "none");
    this.#queue.append(...Object.values(this.#next).map(({ root }) => root));
    this.root.append(
      this.#own,
      make(
        "div",
        "pot",
        make("div", "pot-well", this.#pour, this.#share, this.#ours, this.#theirs),
        this.#clock,
        this.#queue,
      ),
      this.#foe,
    );
  }

  #tagOf(hero: HeroState, mine: Side, own: boolean): Tag {
    const kept = this.#tags.get(hero.id);
    if (kept) return kept;
    const tag = new Tag();
    this.#tags.set(hero.id, tag);
    const crew = hero.side === mine ? this.#own : this.#foe;
    if (own) crew.prepend(tag.root);
    else crew.append(tag.root);
    return tag;
  }

  draw(scene: Scene, mine: Side): void {
    const { flow, arena } = scene;
    const up = scene.heroes.filter((hero) => hero.out <= 0).map((hero) => hero.price);
    const most = Math.max(...up);
    const alone = up.filter((price) => price === most).length === 1 && most > PRICE.base * 1.4;
    for (const hero of scene.heroes)
      this.#tagOf(hero, mine, hero.id === scene.you).draw(
        hero,
        this.#faces,
        hero.id === scene.you,
        alone && hero.out <= 0 && hero.price === most,
        flow.hashi !== "away" && flow.hashiPrey === hero.id,
      );
    label(this.root, "side", mine === AKA ? "aka" : "shiro");
    const kills = [flow.killsAka, flow.killsShiro];
    write(this.#ours, kills[mine]!.toString());
    write(this.#theirs, kills[rival(mine)]!.toString());
    const share = mine === AKA ? flow.share : 1 - flow.share;
    wear(this.#pour, "--share", share.toFixed(3));
    wear(this.#share, "--share", share.toFixed(3));
    write(this.#share, Math.round(share * 100).toString() + "%");
    write(this.#clock, minutes(Math.ceil(arena.times.end - flow.clock)));
    mark(this.#clock, "hot", flow.phase === "shime");
    const waits = {
      hashi: flow.hashi === "away" ? flow.hashiIn : 0,
      aku: flow.akuIn,
      shime: Math.max(0, arena.times.shime - flow.clock),
    };
    const first = Math.min(...Object.values(waits).filter((secs) => secs > 0));
    for (const name of COMING) this.#wait(name, waits[name], waits[name] === first);
  }

  #wait(name: (typeof COMING)[number], secs: number, first: boolean): void {
    const { root, left } = this.#next[name];
    mark(root, "first", first);
    mark(root, "now", secs <= 0);
    mark(root, "soon", secs > 0 && secs <= SOON);
    wear(root, "order", Math.round(secs).toString());
    if (secs > 0) write(left, minutes(Math.ceil(secs)));
    else write(left, "");
  }
}
