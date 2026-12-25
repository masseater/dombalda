import type { Slot } from "#/rules/index.ts";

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
const SLOTS: readonly Slot[] = ["attack", "a", "b", "dive", "ult"];

interface Held {
  slot: Slot;
  x: number;
  y: number;
  drag: Drag | undefined;
}

export class Touch {
  readonly root = document.createElement("div");
  readonly buttons = new Map<Slot, HTMLElement>();
  readonly #stick = document.createElement("div");
  readonly #knob = document.createElement("div");
  readonly #off = new AbortController();
  #move: { id: number; x: number; y: number } | undefined;
  #push: Drag = { x: 0, y: 0 };
  readonly #held = new Map<number, Held>();
  readonly #fired: Pressed[] = [];
  used = 0;

  constructor() {
    this.root.className = "touch";
    this.#stick.className = "stick";
    this.#knob.className = "knob";
    this.#stick.append(this.#knob);
    this.root.append(this.#stick);
    for (const slot of SLOTS) {
      const button = document.createElement("div");
      button.className = `dish dish-${slot}`;
      this.buttons.set(slot, button);
      this.root.append(button);
    }
    const options = { signal: this.#off.signal };
    const down = (event: PointerEvent) => {
      this.#down(event);
    };
    const drag = (event: PointerEvent) => {
      this.#drag(event);
    };
    const up = (event: PointerEvent) => {
      this.#up(event);
    };
    this.root.addEventListener("pointerdown", down, options);
    this.root.addEventListener("pointermove", drag, options);
    this.root.addEventListener("pointerup", up, options);
    this.root.addEventListener("pointercancel", up, options);
  }

  #down(event: PointerEvent): void {
    if (event.pointerType === "mouse") return;
    this.used = performance.now();
    event.preventDefault();
    this.root.setPointerCapture(event.pointerId);
    const target = event.target as Element;
    for (const [slot, button] of this.buttons)
      if (button.contains(target)) {
        const box = button.getBoundingClientRect();
        this.#held.set(event.pointerId, {
          slot,
          x: box.x + box.width / 2,
          y: box.y + box.height / 2,
          drag: undefined,
        });
        button.classList.add("held");
        return;
      }
    if (this.#move || event.clientX > window.innerWidth * 0.55) return;
    this.#move = { id: event.pointerId, x: event.clientX, y: event.clientY };
    this.#push = { x: 0, y: 0 };
    this.#stick.classList.add("held");
    this.#place();
  }

  #place(): void {
    if (!this.#move) return;
    this.#stick.style.left = `${this.#move.x}px`;
    this.#stick.style.top = `${this.#move.y}px`;
  }

  #drag(event: PointerEvent): void {
    if (this.#move?.id === event.pointerId) {
      const dx = event.clientX - this.#move.x;
      const dy = event.clientY - this.#move.y;
      const size = Math.hypot(dx, dy);
      const share = Math.min(1, size / REACH);
      const x = size > 0 ? (dx / size) * share : 0;
      const y = size > 0 ? (dy / size) * share : 0;
      this.#push = size < 6 ? { x: 0, y: 0 } : { x, y: -y };
      this.#knob.style.transform = `translate(${x * REACH}px, ${y * REACH}px)`;
      const most = REACH * 1.5;
      if (size > most) {
        this.#move.x = event.clientX - (dx / size) * most;
        this.#move.y = event.clientY - (dy / size) * most;
        this.#place();
      }
      return;
    }
    const held = this.#held.get(event.pointerId);
    if (!held) return;
    const dx = event.clientX - held.x;
    const dy = event.clientY - held.y;
    const size = Math.hypot(dx, dy);
    if (size < DEAD) held.drag = undefined;
    else {
      const share = Math.min(1, (size - DEAD) / REACH);
      held.drag = { x: (dx / size) * share, y: (-dy / size) * share };
    }
  }

  #up(event: PointerEvent): void {
    this.used = performance.now();
    if (this.#move?.id === event.pointerId) {
      this.#move = undefined;
      this.#push = { x: 0, y: 0 };
      this.#stick.classList.remove("held");
      this.#stick.removeAttribute("style");
      this.#knob.removeAttribute("style");
      return;
    }
    const held = this.#held.get(event.pointerId);
    if (!held) return;
    this.#held.delete(event.pointerId);
    this.buttons.get(held.slot)!.classList.remove("held");
    if (event.type === "pointerup" && held.slot !== "attack")
      this.#fired.push({ slot: held.slot, drag: held.drag });
  }

  push(): Drag {
    return this.#push;
  }

  holding(): Pressed | undefined {
    for (const held of this.#held.values()) if (held.slot !== "attack") return held;
    return undefined;
  }

  attacking(): Pressed | undefined {
    for (const held of this.#held.values()) if (held.slot === "attack") return held;
    return undefined;
  }

  take(): Pressed | undefined {
    return this.#fired.shift();
  }

  close(): void {
    this.#off.abort();
    this.root.remove();
  }
}
