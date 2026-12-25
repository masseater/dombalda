import { actionOf } from "#/heroes/index.ts";
import { MASS, TICKS, ticks } from "#/rules/index.ts";
import type { HeroState, OwnState, Slot } from "#/rules/index.ts";
import { deedOf, make, mark, tons, wear, write } from "#/signs/index.ts";

const COOLS = { a: "coolA", b: "coolB", ult: "coolUlt", leap: "coolLeap" } as const;
type Shown = keyof typeof COOLS;
const SLOTS: readonly Shown[] = ["a", "b", "leap", "ult"];
const FIST = "attack";

export type Keys = Record<Slot, string>;
export const DESK_KEYS: Keys = {
  attack: "左クリック",
  a: "右クリック",
  b: "E",
  leap: "Space",
  ult: "R",
};

interface Post {
  root: HTMLElement;
  face: HTMLElement;
  left: HTMLElement;
  name: HTMLElement;
}

export class Signs {
  readonly root = make("div", "signs");
  readonly buttons = new Map<Slot, HTMLElement>();
  readonly #posts = new Map<Shown, Post>();
  #hero = "";
  #ripe = false;

  constructor(keys: Keys = DESK_KEYS) {
    for (const slot of SLOTS) {
      const face = make("div", "face");
      const left = make("b", "left");
      const name = make("small", "name");
      const root = make("div", `sign ${slot}`, face, left, name, make("kbd", "", keys[slot]));
      this.#posts.set(slot, { root, face, left, name });
      this.buttons.set(slot, root);
      this.root.append(root);
    }
    const fist = make("div", "face");
    fist.innerHTML = deedOf("futo", FIST);
    const attack = make("div", "sign attack", fist);
    this.buttons.set(FIST, attack);
    this.root.append(attack);
  }

  get ripe(): boolean {
    return this.#ripe;
  }

  show(me: HeroState & OwnState): void {
    for (const [slot, { root, face, left, name }] of this.#posts) {
      const move = actionOf(me.hero, slot, 0);
      if (this.#hero !== me.hero) {
        face.innerHTML = deedOf(me.hero, slot);
        write(name, move.name);
      }
      const cool = me[COOLS[slot]];
      const short = slot === "ult" ? me.cap * MASS.ult - me.mass : 0;
      const ready = cool === 0 && short <= 0;
      if (slot === "ult") this.#ripe = ready && me.out === 0;
      mark(root, "ready", ready);
      mark(root, "used", me.act === slot);
      mark(root, "cooling", cool > 0);
      wear(root, "--left", (cool / Math.max(1, ticks(move.cool))).toFixed(3));
      if (slot === "ult")
        wear(root, "--full", Math.min(1, me.mass / (me.cap * MASS.ult)).toFixed(2));
      write(
        left,
        cool > 0
          ? Math.ceil(cool / TICKS).toString()
          : short > 0
            ? "あと " + tons(short) + "t"
            : "",
      );
    }
    this.#hero = me.hero;
  }
}
