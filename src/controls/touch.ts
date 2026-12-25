import { button, make, mark, wear } from "#/paper/index.ts";
import { TAU } from "#/math.ts";
import type { Call, Slot } from "#/rules/index.ts";
import { SHOUTS } from "./shouts.ts";

export type Hand = "right" | "left";

export interface Drag {
  x: number;
  y: number;
}

export interface Pressed {
  slot: Slot;
  drag: Drag | undefined;
}

const REACH = 58;
const DEAD = 14;
const NUDGE = 6;
const TRAIL = 1.5;
const GRACE = 1.3;
const FLICK = 20;
const PETAL = 64;
const SLOTS: readonly Slot[] = ["attack", "a", "b", "dive", "ult"];
const PETALS: readonly (readonly [number, Call])[] = [
  [100, "push"],
  [145, "come"],
  [190, "back"],
  [235, "thanks"],
];

interface Held {
  slot: Slot;
  x: number;
  y: number;
  drag: Drag | undefined;
  spilt: boolean;
}

interface Rung {
  id: number;
  x: number;
  y: number;
  call: Call;
}

function middle(element: Element): { x: number; y: number; half: number } {
  const box = element.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, half: box.width / 2 };
}

function apart(a: number, b: number): number {
  const off = Math.abs(a - b) % TAU;
  return Math.min(off, TAU - off);
}

export class Touch {
  readonly root = make("div", "touch");
  readonly buttons = new Map<Slot, HTMLElement>();
  readonly #knob = make("div", "knob");
  readonly stick = make("div", "stick", this.#knob);
  readonly #bell = button("bell", () => {}, make("b", "", SHOUTS.come.glyph));
  readonly #petals = new Map<Call, HTMLElement>();
  readonly #spill = make("div", "spill", make("b", "", "もどす"));
  readonly #off = new AbortController();
  #move: { id: number; x: number; y: number } | undefined;
  #push: Drag = { x: 0, y: 0 };
  readonly #held = new Map<number, Held>();
  readonly #fired: Pressed[] = [];
  #struck = false;
  #rung: Rung | undefined;
  #call: Call = "none";
  hand: Hand = "right";
  buzz = true;
  used = 0;

  constructor() {
    this.#bell.setAttribute("aria-label", "合図");
    this.root.append(this.stick);
    for (const slot of SLOTS) {
      const dish = make("div", `dish dish-${slot}`);
      this.buttons.set(slot, dish);
      this.root.append(dish);
    }
    for (const [, call] of PETALS) {
      const petal = make("b", "petal", SHOUTS[call].text);
      this.#petals.set(call, petal);
      this.#bell.append(petal);
    }
    this.root.append(this.#spill, this.#bell);
    const { signal } = this.#off;
    const options = { signal };
    this.root.addEventListener("pointerdown", this.#down, options);
    this.root.addEventListener("pointermove", this.#drag, options);
    this.root.addEventListener("pointerup", this.#up, options);
    this.root.addEventListener("pointercancel", this.#up, options);
    this.root.addEventListener(
      "touchstart",
      (event) => {
        event.preventDefault();
      },
      { signal, passive: false },
    );
  }

  feel(span: number): void {
    if (this.buzz && "vibrate" in navigator) navigator.vibrate(span);
  }

  #under(px: number, py: number): Slot | undefined {
    let best: Slot | undefined;
    let least = GRACE;
    for (const [slot, dish] of this.buttons) {
      const { x, y, half } = middle(dish);
      const far = Math.hypot(px - x, py - y) / Math.max(1, half);
      if (far >= least) continue;
      least = far;
      best = slot;
    }
    return best;
  }

  readonly #down = (event: PointerEvent): void => {
    if (event.pointerType === "mouse") return;
    this.used = performance.now();
    event.preventDefault();
    this.root.setPointerCapture(event.pointerId);
    const { pointerId: id, clientX: x, clientY: y } = event;
    if (event.target instanceof Element && this.#bell.contains(event.target)) {
      const { x: homeX, y: homeY } = middle(this.#bell);
      this.#rung = { id, x: homeX, y: homeY, call: "come" };
      this.#bloom();
      return;
    }
    const slot = this.#under(x, y);
    if (slot) {
      this.#press(id, slot);
      return;
    }
    const near = x / window.innerWidth;
    if (this.#move || (this.hand === "right" ? near > 0.55 : near < 0.45)) return;
    this.#move = { id, x, y };
    this.#push = { x: 0, y: 0 };
    mark(this.stick, "held", true);
    this.#place();
  };

  #press(id: number, slot: Slot): void {
    this.feel(8);
    mark(this.buttons.get(slot)!, "held", true);
    const { x, y } = middle(this.buttons.get(slot)!);
    this.#held.set(id, { slot, x, y, drag: undefined, spilt: false });
    if (slot === "attack") this.#struck = true;
    if (slot === "dive") this.#fired.push({ slot, drag: undefined });
  }

  #place(): void {
    if (!this.#move) return;
    const { left, top } = this.root.getBoundingClientRect();
    this.stick.style.left = `${this.#move.x - left}px`;
    this.stick.style.top = `${this.#move.y - top}px`;
  }

  #bloom(): void {
    const rung = this.#rung;
    mark(this.#bell, "held", rung !== undefined);
    for (const [turn, call] of PETALS) {
      const petal = this.#petals.get(call)!;
      const way = (this.hand === "right" ? turn : 180 - turn) * (Math.PI / 180);
      wear(petal, "left", `calc(50% + ${(Math.cos(way) * PETAL).toFixed(1)}px)`);
      wear(petal, "top", `calc(50% - ${(Math.sin(way) * PETAL).toFixed(1)}px)`);
      mark(petal, "chosen", rung?.call === call);
    }
  }

  readonly #drag = (event: PointerEvent): void => {
    const { pointerId: id, clientX, clientY } = event;
    if (this.#move?.id === id) this.#steer(clientX, clientY);
    else if (this.#rung?.id === id) this.#flick(this.#rung, clientX, clientY);
    const held = this.#held.get(id);
    if (!held || held.slot === "dive") return;
    const dx = clientX - held.x;
    const dy = clientY - held.y;
    const size = Math.hypot(dx, dy);
    if (size < DEAD) held.drag = undefined;
    else {
      const share = Math.min(1, (size - DEAD) / REACH);
      held.drag = { x: (dx / size) * share, y: (-dy / size) * share };
    }
    if (held.slot === "attack") return;
    mark(this.root, "aiming", held.drag !== undefined);
    const away = middle(this.#spill);
    held.spilt =
      held.drag !== undefined && Math.hypot(clientX - away.x, clientY - away.y) < away.half * GRACE;
    mark(this.#spill, "over", held.spilt);
  };

  #steer(px: number, py: number): void {
    const move = this.#move!;
    const dx = px - move.x;
    const dy = py - move.y;
    const size = Math.hypot(dx, dy);
    const share = Math.min(1, size / REACH);
    const x = size > 0 ? (dx / size) * share : 0;
    const y = size > 0 ? (dy / size) * share : 0;
    this.#push = size < NUDGE ? { x: 0, y: 0 } : { x, y: -y };
    this.#knob.style.transform = `translate(${x * REACH}px, ${y * REACH}px)`;
    const most = REACH * TRAIL;
    if (size <= most) return;
    move.x = px - (dx / size) * most;
    move.y = py - (dy / size) * most;
    this.#place();
  }

  #flick(rung: Rung, px: number, py: number): void {
    const dx = px - rung.x;
    const dy = rung.y - py;
    const turn = Math.atan2(dy, this.hand === "right" ? dx : -dx);
    rung.call =
      Math.hypot(dx, dy) < FLICK
        ? "come"
        : PETALS.toSorted(
            ([a], [b]) => apart((a * TAU) / 360, turn) - apart((b * TAU) / 360, turn),
          )[0]![1];
    this.#bloom();
  }

  readonly #up = (event: PointerEvent): void => {
    const { pointerId: id } = event;
    const lifted = event.type === "pointerup";
    if (this.#move?.id === id) this.#let();
    if (this.#rung?.id === id) {
      if (lifted) this.#call = this.#rung.call;
      this.#rung = undefined;
      this.#bloom();
    }
    const held = this.#held.get(id);
    if (!held) return;
    this.used = performance.now();
    this.#held.delete(id);
    mark(this.buttons.get(held.slot)!, "held", false);
    if (held.slot === "attack" || held.slot === "dive") return;
    mark(this.root, "aiming", false);
    if (lifted && !held.spilt) this.#fired.push({ slot: held.slot, drag: held.drag });
  };

  #let(): void {
    this.#move = undefined;
    this.#push = { x: 0, y: 0 };
    mark(this.stick, "held", false);
    this.stick.removeAttribute("style");
    this.#knob.removeAttribute("style");
  }

  get eager(): boolean {
    return this.#fired.length > 0 || this.#struck;
  }

  push(): Drag {
    return this.#push;
  }

  holding(): Pressed | undefined {
    for (const held of this.#held.values())
      if (held.slot !== "attack" && held.slot !== "dive") return held.spilt ? undefined : held;
    return undefined;
  }

  attacking(): Pressed | undefined {
    const struck = this.#struck;
    this.#struck = false;
    for (const held of this.#held.values()) if (held.slot === "attack") return held;
    return struck ? { slot: "attack", drag: undefined } : undefined;
  }

  take(): Pressed | undefined {
    return this.#fired.shift();
  }

  called(): Call {
    const call = this.#call;
    this.#call = "none";
    return call;
  }

  drop(): void {
    this.#let();
    for (const { slot } of this.#held.values()) mark(this.buttons.get(slot)!, "held", false);
    this.#held.clear();
    this.#fired.length = 0;
    this.#struck = false;
    this.#rung = undefined;
    mark(this.root, "aiming", false);
    this.#bloom();
  }

  close(): void {
    this.#off.abort();
    this.root.remove();
  }
}
