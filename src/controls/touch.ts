import "./controls.css";
import type { Slot } from "#/rules/index.ts";
import { make, mark } from "#/signs/index.ts";

export interface Drag {
  x: number;
  y: number;
}

export interface Pressed {
  slot: Slot;
  drag: Drag | undefined;
}

const REACH = 58;
const DEAD = 16;
const NUDGE = 6;
const TRAIL = 1.5;
const GRACE = 1.25;
const SWIFT = 0.0072;
const AT_ONCE = new Set<Slot>(["leap"]);

interface Held {
  slot: Slot;
  x: number;
  y: number;
  drag: Drag | undefined;
}

function middle(element: Element): { x: number; y: number; half: number } {
  const box = element.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, half: box.width / 2 };
}

export class Touch {
  readonly root = make("div", "touch");
  readonly #buttons: ReadonlyMap<Slot, HTMLElement>;
  readonly #knob = make("i", "knob");
  readonly #stick = make("div", "stick", this.#knob);
  readonly #off = new AbortController();
  #move: { id: number; x: number; y: number } | undefined;
  #push: Drag = { x: 0, y: 0 };
  #gaze: { id: number; x: number; y: number } | undefined;
  #look = { x: 0, y: 0 };
  readonly #held = new Map<number, Held>();
  readonly #fired: Pressed[] = [];
  #struck = false;
  used = 0;

  constructor(buttons: ReadonlyMap<Slot, HTMLElement>) {
    this.#buttons = buttons;
    this.root.append(this.#stick);
    const { signal } = this.#off;
    this.root.addEventListener("pointerdown", this.#down, { signal });
    this.root.addEventListener("pointermove", this.#drag, { signal });
    this.root.addEventListener("pointerup", this.#up, { signal });
    this.root.addEventListener("pointercancel", this.#up, { signal });
    this.root.addEventListener(
      "touchstart",
      (event) => {
        event.preventDefault();
      },
      { signal, passive: false },
    );
  }

  #under(px: number, py: number): Slot | undefined {
    let best: Slot | undefined;
    let least = GRACE;
    for (const [slot, button] of this.#buttons) {
      const { x, y, half } = middle(button);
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
    const slot = this.#under(x, y);
    if (slot) this.#press(id, slot);
    else if (x < window.innerWidth * 0.48) this.#hold(id, x, y);
    else this.#gaze ??= { id, x, y };
  };

  #hold(id: number, x: number, y: number): void {
    if (this.#move) return;
    this.#move = { id, x, y };
    mark(this.#stick, "held", true);
    this.#place();
  }

  #press(id: number, slot: Slot): void {
    const button = this.#buttons.get(slot)!;
    mark(button, "held", true);
    const { x, y } = middle(button);
    this.#held.set(id, { slot, x, y, drag: undefined });
    if (slot === "attack") this.#struck = true;
    if (AT_ONCE.has(slot)) this.#fired.push({ slot, drag: undefined });
  }

  #place(): void {
    if (!this.#move) return;
    this.#stick.style.left = `${this.#move.x}px`;
    this.#stick.style.top = `${this.#move.y}px`;
  }

  readonly #drag = (event: PointerEvent): void => {
    const { pointerId: id, clientX, clientY } = event;
    if (this.#move?.id === id) this.#steer(this.#move, clientX, clientY);
    if (this.#gaze?.id === id) {
      this.#look.x += (clientX - this.#gaze.x) * SWIFT;
      this.#look.y += (clientY - this.#gaze.y) * SWIFT;
      Object.assign(this.#gaze, { x: clientX, y: clientY });
    }
    const held = this.#held.get(id);
    if (!held) return;
    const [dx, dy] = [clientX - held.x, clientY - held.y];
    const size = Math.hypot(dx, dy);
    const share = Math.min(1, (size - DEAD) / REACH);
    held.drag = size < DEAD ? undefined : { x: (dx / size) * share, y: (-dy / size) * share };
  };

  #steer(move: { x: number; y: number }, px: number, py: number): void {
    const [dx, dy] = [px - move.x, py - move.y];
    const size = Math.hypot(dx, dy);
    const share = Math.min(1, size / REACH);
    const [x, y] = size > 0 ? [(dx / size) * share, (dy / size) * share] : [0, 0];
    this.#push = size < NUDGE ? { x: 0, y: 0 } : { x, y: -y };
    this.#knob.style.translate = `${x * REACH}px ${y * REACH}px`;
    const most = REACH * TRAIL;
    if (size <= most) return;
    move.x = px - (dx / size) * most;
    move.y = py - (dy / size) * most;
    this.#place();
  }

  readonly #up = (event: PointerEvent): void => {
    const { pointerId: id } = event;
    if (this.#move?.id === id) this.#let();
    if (this.#gaze?.id === id) this.#gaze = undefined;
    const held = this.#held.get(id);
    if (!held) return;
    this.used = performance.now();
    this.#held.delete(id);
    mark(this.#buttons.get(held.slot)!, "held", false);
    if (held.slot === "attack" || AT_ONCE.has(held.slot) || event.type !== "pointerup") return;
    this.#fired.push({ slot: held.slot, drag: held.drag });
  };

  #let(): void {
    this.#move = undefined;
    this.#push = { x: 0, y: 0 };
    mark(this.#stick, "held", false);
    this.#stick.removeAttribute("style");
    this.#knob.removeAttribute("style");
  }

  push(): Drag {
    return this.#push;
  }

  look(): { x: number; y: number } {
    const look = this.#look;
    this.#look = { x: 0, y: 0 };
    return look;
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

  drop(): void {
    this.#let();
    this.#gaze = undefined;
    for (const { slot } of this.#held.values()) mark(this.#buttons.get(slot)!, "held", false);
    this.#held.clear();
    this.#fired.length = 0;
    this.#struck = false;
  }

  close(): void {
    this.#off.abort();
    this.root.remove();
  }
}
