import type { Call, Slot } from "#/rules/index.ts";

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

const PICKS: Record<string, number> = {
  Digit1: 1,
  Digit2: 2,
  Digit3: 3,
  Numpad1: 1,
  Numpad2: 2,
  Numpad3: 3,
};
const CALLS: Record<string, Call> = { KeyZ: "come", KeyX: "back", KeyC: "push", KeyV: "thanks" };
const RESTS = new Set(["Escape", "KeyP"]);

interface Taken {
  slots: Set<Slot>;
  pick: number;
  call: Call;
}

export class Desk {
  readonly #held = new Set<string>();
  readonly #tapped = new Set<Slot>();
  readonly #off = new AbortController();
  #pick = 0;
  #call: Call = "none";
  mouse = { x: 0, y: 0 };
  used = 0;

  constructor(surface: HTMLElement, rest: () => void) {
    const options = { signal: this.#off.signal };
    const press = (code: string) => {
      this.used = performance.now();
      this.#held.add(code);
      const slot = SLOTS[code];
      if (slot) this.#tapped.add(slot);
      this.#pick = PICKS[code] ?? this.#pick;
      this.#call = CALLS[code] ?? this.#call;
    };
    const buttonOf = (event: PointerEvent) => "Mouse" + event.button.toString();
    window.addEventListener(
      "keydown",
      (event) => {
        if (surface.inert || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.code in MOVES || event.code in SLOTS) event.preventDefault();
        if (event.repeat) return;
        if (RESTS.has(event.code)) rest();
        else press(event.code);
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
    window.addEventListener("blur", this.drop, options);
    surface.addEventListener(
      "pointerdown",
      (event) => {
        if (event.pointerType === "touch") return;
        if (event.target instanceof Element && event.target.closest("button")) return;
        press(buttonOf(event));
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

  get eager(): boolean {
    return this.#tapped.size > 0;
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

  take(): Taken {
    const slots = new Set(this.#tapped);
    for (const code of this.#held) {
      const slot = SLOTS[code];
      if (slot) slots.add(slot);
    }
    const taken = { slots, pick: this.#pick, call: this.#call };
    this.#tapped.clear();
    this.#pick = 0;
    this.#call = "none";
    return taken;
  }

  readonly drop = (): void => {
    this.#held.clear();
    this.#tapped.clear();
  };

  close(): void {
    this.#off.abort();
  }
}
