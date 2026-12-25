import type { Slot } from "#/rules/index.ts";

const MOVES: Record<string, readonly [number, number]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

const SLOTS: Record<string, Slot> = {
  Mouse0: "attack",
  Mouse2: "a",
  KeyQ: "a",
  KeyE: "b",
  KeyR: "ult",
  KeyF: "ult",
  Space: "dive",
  ShiftLeft: "dive",
};

const PICKS: Record<string, number> = { Digit1: 1, Digit2: 2, Digit3: 3 };

export class Desk {
  readonly #held = new Set<string>();
  readonly #tapped = new Set<Slot>();
  readonly #off = new AbortController();
  #pick = 0;
  mouse = { x: 0, y: 0 };
  used = 0;

  constructor(surface: HTMLElement) {
    const options = { signal: this.#off.signal };
    const press = (code: string) => {
      this.used = performance.now();
      this.#held.add(code);
      const slot = SLOTS[code];
      if (slot) this.#tapped.add(slot);
      this.#pick = PICKS[code] ?? this.#pick;
    };
    const buttonOf = (event: PointerEvent) => "Mouse" + event.button.toString();
    window.addEventListener(
      "keydown",
      (event) => {
        if (event.repeat || event.target instanceof HTMLInputElement) return;
        if (event.code in MOVES || event.code in SLOTS) event.preventDefault();
        press(event.code);
      },
      options,
    );
    window.addEventListener(
      "keyup",
      (event) => {
        this.#held.delete(event.code);
      },
      options,
    );
    window.addEventListener(
      "blur",
      () => {
        this.#held.clear();
      },
      options,
    );
    surface.addEventListener(
      "pointerdown",
      (event) => {
        if (event.pointerType !== "touch") press(buttonOf(event));
      },
      options,
    );
    window.addEventListener(
      "pointerup",
      (event) => {
        if (event.pointerType !== "touch") this.#held.delete(buttonOf(event));
      },
      options,
    );
    window.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType === "touch") return;
        this.mouse = { x: event.clientX, y: event.clientY };
        this.used = performance.now();
      },
      options,
    );
    surface.addEventListener(
      "contextmenu",
      (event) => {
        event.preventDefault();
      },
      options,
    );
  }

  push(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    for (const code of this.#held) {
      const way = MOVES[code];
      if (!way) continue;
      x += way[0];
      y += way[1];
    }
    const size = Math.hypot(x, y);
    return size > 1 ? { x: x / size, y: y / size } : { x, y };
  }

  take(): { slots: Set<Slot>; pick: number } {
    const slots = new Set(this.#tapped);
    for (const code of this.#held) {
      const slot = SLOTS[code];
      if (slot) slots.add(slot);
    }
    this.#tapped.clear();
    const pick = this.#pick;
    this.#pick = 0;
    return { slots, pick };
  }

  close(): void {
    this.#off.abort();
  }
}
