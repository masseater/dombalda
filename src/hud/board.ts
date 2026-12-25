import { clamp } from "#/math.ts";
import { actionOf, kitOf, spiceOf } from "#/heroes/index.ts";
import type { Device } from "#/controls/index.ts";
import type { Scene } from "#/play/index.ts";
import { doneOf, DONENESS, MARK, SPICES, TICKS } from "#/rules/index.ts";
import type { Slot } from "#/rules/index.ts";
import { make, mark, write } from "./make.ts";

const SLOTS: readonly Slot[] = ["attack", "a", "b", "dive", "ult"];
const KEYS: Record<Device, Record<Slot, string>> = {
  desk: { attack: "左クリック", a: "Q", b: "E", dive: "Space", ult: "R" },
  pad: { attack: "RT", a: "LB", b: "RB", dive: "LT", ult: "Y" },
  touch: { attack: "", a: "", b: "", dive: "", ult: "" },
};
const COOLS = { attack: "coolAttack", a: "coolA", b: "coolB", dive: "coolDive" } as const;

interface Ticket {
  root: HTMLElement;
  glyph: HTMLElement;
  name: HTMLElement;
  key: HTMLElement;
  wait: HTMLElement;
  shade: HTMLElement;
}

function ticket(root: HTMLElement): Ticket {
  const glyph = make("b", "glyph");
  const name = make("span", "name");
  const key = make("kbd", "key");
  const wait = make("i", "wait");
  const shade = make("i", "shade");
  root.append(shade, glyph, name, key, wait);
  return { root, glyph, name, key, wait, shade };
}

export class Board {
  readonly root = make("div", "board");
  readonly #tickets = new Map<Slot, Ticket>();
  readonly #dishes = new Map<Slot, Ticket>();
  readonly #clock = make("b", "clock");
  readonly #left = make("b", "kills kills-left");
  readonly #right = make("b", "kills kills-right");
  readonly #pour = make("i", "pour");
  readonly #share = make("span", "share");
  readonly #trough = make("div", "trough", this.#pour, this.#share);
  readonly #dial = make("i", "dial-hand");
  readonly #state = make("b", "dial-state");
  readonly #offers = make("div", "offers");
  readonly #cards: HTMLElement[] = [];
  readonly #level = make("b", "level");
  readonly #xp = make("i", "xp-fill");
  readonly #out = make("div", "out");
  #offered = "";

  constructor(dishes: ReadonlyMap<Slot, HTMLElement>, pick: (choice: number) => void) {
    const tickets = make("div", "tickets");
    for (const slot of SLOTS) {
      const made = ticket(make("div", "ticket ticket-" + slot));
      this.#tickets.set(slot, made);
      tickets.append(made.root);
      this.#dishes.set(slot, ticket(dishes.get(slot)!));
    }
    const gauge = make(
      "div",
      "dial",
      make("i", "zone zone-raw"),
      make("i", "zone zone-warm"),
      make("i", "zone zone-prime"),
      make("i", "zone zone-over"),
      this.#dial,
      this.#state,
    );
    const xp = make("div", "xp", this.#level, make("div", "xp-bar", this.#xp));
    const head = make(
      "div",
      "head",
      this.#left,
      make("div", "middle", this.#clock, this.#trough),
      this.#right,
    );
    for (const choice of [1, 2, 3]) {
      const card = make("button", "offer");
      card.addEventListener("pointerdown", (event) => {
        event.stopPropagation();
        pick(choice);
      });
      this.#cards.push(card);
      this.#offers.append(card);
    }
    this.root.append(head, make("div", "foot", xp, gauge, tickets), this.#offers, this.#out);
  }

  draw(scene: Scene, device: Device): void {
    const flow = scene.flow;
    const me = scene.me;
    const side = scene.heroes.find((hero) => hero.id === scene.you)?.side ?? 0;
    const secs = Math.max(0, Math.floor(flow.clock));
    write(
      this.#clock,
      Math.floor(secs / 60).toString() + ":" + (secs % 60).toString().padStart(2, "0"),
    );
    mark(this.#clock, "hot", flow.phase === "shime");
    mark(this.root, "mirror", side === 1);
    write(this.#left, (side === 0 ? flow.killsAka : flow.killsShiro).toString());
    write(this.#right, (side === 0 ? flow.killsShiro : flow.killsAka).toString());
    const share = side === 0 ? flow.share : 1 - flow.share;
    this.#pour.style.width = (share * 100).toFixed(1) + "%";
    write(this.#share, Math.round(share * 100).toString() + "%");
    this.root.dataset["device"] = device;
    if (me) this.#mine(scene, device);
  }

  #mine(scene: Scene, device: Device): void {
    const me = scene.me!;
    const done = doneOf(me.done);
    for (const slot of SLOTS) {
      const move = actionOf(me.hero, slot, me.step * (me.act === "attack" ? 1 : 0));
      const wait = slot === "ult" ? 0 : me[COOLS[slot]] / TICKS;
      const ready = slot === "ult" ? me.done >= DONENESS.prime : wait <= 0;
      for (const face of [this.#tickets.get(slot)!, this.#dishes.get(slot)!]) {
        write(face.glyph, slot === "attack" ? kitOf(me.hero).attack[0]!.glyph : move.glyph);
        write(face.name, slot === "attack" ? kitOf(me.hero).attack[0]!.name : move.name);
        write(face.key, KEYS[device][slot]);
        write(
          face.wait,
          wait > 0.05 ? (wait < 1 ? wait.toFixed(1) : Math.ceil(wait).toString()) : "",
        );
        const left =
          slot === "ult"
            ? 1 - clamp(me.done / DONENESS.prime, 0, 1)
            : clamp(wait / move.cool, 0, 1);
        face.shade.style.height = (left * 100).toFixed(0) + "%";
        mark(face.root, "ready", ready);
        mark(face.root, "acting", me.act === slot);
        mark(face.root, "warn", slot === "ult" && done === "over");
      }
    }
    this.#dial.style.left = ((me.done / DONENESS.most) * 100).toFixed(1) + "%";
    write(
      this.#state,
      done === "raw"
        ? "生"
        : done === "warm"
          ? "煮えてきた"
          : done === "prime"
            ? "食べごろ"
            : "煮すぎ",
    );
    this.#state.dataset["done"] = done;
    write(this.#level, me.level.toString());
    this.#xp.style.width = (me.xp * 100).toFixed(0) + "%";
    this.#choices(me.offer1, me.offer2, me.offer3, device);
    mark(this.#out, "shown", me.out > 0);
    if (me.out > 0)
      write(
        this.#out,
        (me.marks & MARK.held ? "箸でつままれた。" : "煮くずれた。") +
          "あと" +
          Math.ceil(me.out).toString() +
          "秒で鍋へ戻る",
      );
  }

  #choices(first: string, second: string, third: string, device: Device): void {
    const offered = first === "none" ? "" : [first, second, third, device].join();
    if (offered === this.#offered) return;
    this.#offered = offered;
    mark(this.#offers, "shown", offered !== "");
    if (offered === "") return;
    [first, second, third].forEach((id, at) => {
      const spice = spiceOf(SPICES.find((each) => each === id)!);
      this.#cards[at]!.replaceChildren(
        make("b", "offer-name", spice.name),
        make("span", "offer-note", spice.note),
        make("kbd", "key", device === "desk" ? (at + 1).toString() : ""),
      );
    });
  }
}
