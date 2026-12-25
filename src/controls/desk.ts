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
  KeyJ: "attack",
  Mouse2: "a",
  KeyQ: "a",
  KeyE: "b",
  KeyR: "ult",
  KeyF: "ult",
  Space: "leap",
  ShiftLeft: "leap",
};

const SWIFT = 0.0024;

export class Desk {
  readonly #held = new Set<string>();
  readonly #tapped = new Set<Slot>();
  readonly #off = new AbortController();
  readonly #surface: HTMLElement;
  #look = { x: 0, y: 0 };
  used = 0;

  constructor(surface: HTMLElement) {
    this.#surface = surface;
    const options = { signal: this.#off.signal };
    const buttonOf = (event: PointerEvent) => "Mouse" + event.button.toString();
    window.addEventListener("keydown", this.#keyed, options);
    window.addEventListener("keyup", (event) => void this.#held.delete(event.code), options);
    window.addEventListener("blur", this.drop, options);
    surface.addEventListener(
      "pointerdown",
      (event) => {
        if (event.pointerType === "touch") return;
        if (!this.locked) void this.#lock();
        this.#press(buttonOf(event));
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
        if (event.pointerType === "touch" || !this.locked) return;
        this.used = performance.now();
        this.#look.x += event.movementX * SWIFT;
        this.#look.y += event.movementY * SWIFT;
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

  get locked(): boolean {
    return document.pointerLockElement === this.#surface;
  }

  async #lock(): Promise<void> {
    try {
      await this.#surface.requestPointerLock();
    } catch {
      this.#look = { x: 0, y: 0 };
    }
  }

  readonly #keyed = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code in MOVES || event.code in SLOTS) event.preventDefault();
    if (!event.repeat) this.#press(event.code);
  };

  #press(code: string): void {
    this.used = performance.now();
    this.#held.add(code);
    const slot = SLOTS[code];
    if (slot) this.#tapped.add(slot);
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

  look(): { x: number; y: number } {
    const look = this.#look;
    this.#look = { x: 0, y: 0 };
    return look;
  }

  take(): Set<Slot> {
    const slots = new Set(this.#tapped);
    for (const code of this.#held) {
      const slot = SLOTS[code];
      if (slot) slots.add(slot);
    }
    this.#tapped.clear();
    return slots;
  }

  readonly drop = (): void => {
    this.#held.clear();
    this.#tapped.clear();
  };

  close(): void {
    this.#off.abort();
    if (this.locked) document.exitPointerLock();
  }
}
