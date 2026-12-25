import type { Device } from "#/controls/index.ts";
import { actionOf, kitOf } from "#/heroes/index.ts";
import { clamp } from "#/math.ts";
import { label, make, mark, saucer, sign, wear, write, yen } from "#/paper/index.ts";
import type { Scene } from "#/play/index.ts";
import { TICKS } from "#/rules/index.ts";
import type { Slot, Spice } from "#/rules/index.ts";
import { Dial } from "./dial.ts";

type Cooled = Exclude<Slot, "ult">;

const TICKETS: readonly Cooled[] = ["attack", "a", "b", "dive"];
const COOLS = { attack: "coolAttack", a: "coolA", b: "coolB", dive: "coolDive" } as const;
const NOTCHES = 10;

export const KEYS: Record<Device, Record<Slot, string>> = {
  desk: { attack: "", a: "Q", b: "E", dive: "Space", ult: "R" },
  pad: { attack: "RT", a: "LB", b: "RB", dive: "LT", ult: "Y" },
  touch: { attack: "", a: "", b: "", dive: "", ult: "" },
};

class Ticket {
  readonly #root: HTMLElement;
  readonly #glyph = make("b", "glyph");
  readonly #key = make("kbd", "key");
  readonly #left = make("i", "left");

  constructor(root: HTMLElement) {
    this.#root = root;
    root.append(make("div", "stub", this.#glyph), this.#left, this.#key);
  }

  draw(glyph: string, key: string, wait: number, cool: number, acting: boolean): void {
    write(this.#glyph, glyph);
    write(this.#key, key);
    const share = cool > 0 ? clamp(wait / cool, 0, 1) : 0;
    wear(this.#root, "--spent-share", (Math.ceil(share * NOTCHES) / NOTCHES).toString());
    write(this.#left, wait > 0.05 && cool > 1 ? Math.ceil(wait).toString() : "");
    mark(this.#root, "waiting", wait > 0.05 && cool > 1);
    mark(this.#root, "acting", acting);
  }
}

export class Tray {
  readonly root = make("div", "tray");
  readonly dial = new Dial();
  readonly tickets = new Map<Slot, HTMLElement>();
  readonly #faces: Record<Cooled, Ticket[]>;
  readonly #dials: Dial[];
  readonly #health = make("i", "health-fill");
  readonly #guard = make("i", "health-guard");
  readonly #count = make("b", "health-count");
  readonly #level = make("b", "level");
  readonly #learned = make("i", "learned", make("i", ""));
  readonly #price = make("b", "worth");
  readonly #spices = make("div", "spices");
  #shown = "";

  constructor(dishes: ReadonlyMap<Slot, HTMLElement>) {
    const thumb = new Dial();
    dishes.get("ult")!.append(thumb.root);
    this.#dials = [this.dial, thumb];
    const slots = {} as Record<Cooled, HTMLElement>;
    this.#faces = {} as Record<Cooled, Ticket[]>;
    for (const slot of TICKETS) {
      slots[slot] = make("div", "slot slot-" + slot);
      this.tickets.set(slot, slots[slot]);
      this.#faces[slot] = [new Ticket(slots[slot]), new Ticket(dishes.get(slot)!)];
    }
    slots.attack.append(sign("mouse"));
    this.tickets.set("ult", this.dial.root);
    this.root.append(
      make(
        "div",
        "half",
        make("div", "health", this.#health, this.#guard, this.#count),
        make("div", "slots", slots.attack, slots.a),
      ),
      this.dial.root,
      make(
        "div",
        "half",
        make("div", "purse", this.#level, this.#learned, this.#spices, this.#price),
        make("div", "slots", slots.b, slots.dive),
      ),
    );
  }

  draw(scene: Scene, device: Device): void {
    const me = scene.me!;
    const keys = KEYS[device];
    for (const slot of TICKETS) {
      const step = me.act === "attack" && slot === "attack" ? me.step : 0;
      const move = actionOf(me.hero, slot, step);
      const wait = me[COOLS[slot]] / TICKS;
      for (const face of this.#faces[slot])
        face.draw(move.glyph, keys[slot], wait, move.cool, me.act === slot);
    }
    for (const dial of this.#dials)
      dial.draw(me.done, kitOf(me.hero).ult.glyph, keys.ult, me.act === "ult");
    const share = me.hp / me.hpMax;
    wear(this.#health, "--share", share.toFixed(3));
    wear(this.#guard, "--share", clamp((me.hp + me.guard) / me.hpMax, 0, 1).toFixed(3));
    label(this.root, "health", share < 0.3 ? "low" : "well");
    write(this.#count, me.hp.toString());
    write(this.#level, me.level.toString());
    wear(this.#learned, "--share", me.xp.toFixed(2));
    write(this.#price, yen(me.price));
    this.#season([me.spice1, me.spice2, me.spice3]);
  }

  #season(spices: readonly Spice[]): void {
    const shown = spices.join();
    if (shown === this.#shown) return;
    this.#shown = shown;
    this.#spices.replaceChildren(
      ...spices.filter((spice) => spice !== "none").map((spice) => saucer(spice)),
    );
  }
}
