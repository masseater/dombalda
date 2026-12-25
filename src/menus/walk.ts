import { Presses } from "#/controls/index.ts";
import { make, mark, wear } from "#/paper/index.ts";

type Way = readonly [number, number];

const KEYS: Record<string, Way> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};
const CROSS: readonly (readonly [number, Way])[] = [
  [12, [0, -1]],
  [13, [0, 1]],
  [14, [-1, 0]],
  [15, [1, 0]],
];
const PRESS = [0, 9];
const BACK = 1;
const LEAN = 0.6;
const AGAIN = 240;
const MARGIN = 6;

function middleOf(element: Element): Way {
  const box = element.getBoundingClientRect();
  return [box.x + box.width / 2, box.y + box.height / 2];
}

function isRadio(element: Element | null): element is HTMLInputElement {
  return element instanceof HTMLInputElement && element.type === "radio";
}

function leaning([x = 0, y = 0]: readonly number[]): Way | undefined {
  if (Math.max(Math.abs(x), Math.abs(y)) < LEAN) return undefined;
  return Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)];
}

export class Walk {
  readonly pencil = make("i", "pencil");
  readonly #room: () => HTMLElement | undefined;
  readonly #back: () => void;
  readonly #presses = new Presses();
  #led = false;
  #leant = "";
  #stepped = 0;
  #was: HTMLElement | undefined;

  constructor(room: () => HTMLElement | undefined, back: () => void) {
    this.#room = room;
    this.#back = back;
    window.addEventListener("keydown", (event) => {
      this.#led = true;
      if (!this.#room()) return;
      if (event.code === "Escape") {
        event.stopImmediatePropagation();
        back();
        return;
      }
      const way = KEYS[event.code];
      if (way && this.#step(way)) event.preventDefault();
    });
    window.addEventListener("pointerdown", () => {
      this.#led = false;
    });
  }

  enter(): void {
    const doors = this.#doors();
    (doors.find((door) => "first" in door.dataset) ?? doors[0])?.focus({ preventScroll: true });
  }

  #doors(): HTMLElement[] {
    const room = this.#room();
    if (!room) return [];
    return [...room.querySelectorAll<HTMLElement>("button:enabled, input:enabled")].filter(
      (each) => each.getClientRects().length > 0 && !(isRadio(each) && !each.checked),
    );
  }

  #step(way: Way): boolean {
    const doors = this.#doors();
    const from = document.activeElement;
    if (!(from instanceof HTMLElement) || !doors.includes(from)) {
      this.enter();
      return true;
    }
    const sideways = way[0] !== 0;
    if (sideways && isRadio(from)) {
      const group = [
        ...from.closest("fieldset")!.querySelectorAll<HTMLInputElement>("input[type=radio]"),
      ];
      const next = group[group.indexOf(from) + way[0]];
      next?.click();
      next?.focus();
      return true;
    }
    if (sideways && from instanceof HTMLInputElement) return false;
    const [startX, startY] = middleOf(from);
    let best: HTMLElement | undefined;
    let least = Infinity;
    for (const door of doors) {
      if (door === from) continue;
      const [x, y] = middleOf(door);
      const ahead = (x - startX) * way[0] + (y - startY) * way[1];
      const aside = Math.abs((x - startX) * way[1]) + Math.abs((y - startY) * way[0]);
      const far = ahead + aside * 1.8;
      if (ahead < 6 || aside > ahead * 5 || far >= least) continue;
      least = far;
      best = door;
    }
    best?.focus();
    return true;
  }

  #press(): void {
    const at = document.activeElement;
    if (at instanceof HTMLElement && this.#doors().includes(at)) at.click();
    else this.enter();
  }

  #pad(now: number, listening: boolean): void {
    const read = this.#presses.read();
    if (!read || !listening) return;
    const { pad, fresh } = read;
    const way = CROSS.find(([at]) => this.#presses.down.has(at))?.[1] ?? leaning(pad.axes);
    const leant = way?.join() ?? "";
    if (way && (leant !== this.#leant || now - this.#stepped > AGAIN)) {
      this.#stepped = now;
      this.#led = true;
      this.#step(way);
    }
    this.#leant = leant;
    if (PRESS.some((at) => fresh.has(at))) {
      this.#led = true;
      this.#press();
    } else if (fresh.has(BACK)) this.#back();
  }

  frame(now: number): void {
    const room = this.#room();
    this.#pad(now, room !== undefined && room === this.#was);
    this.#was = room;
    const at = document.activeElement;
    const shown = this.#led && room !== undefined && at !== null && room.contains(at);
    mark(this.pencil, "shown", shown);
    if (!shown) return;
    const box = (isRadio(at) ? at.parentElement! : at).getBoundingClientRect();
    wear(this.pencil, "translate", `${box.x - MARGIN}px ${box.y - MARGIN}px`);
    wear(this.pencil, "width", `${box.width + MARGIN * 2}px`);
    wear(this.pencil, "height", `${box.height + MARGIN * 2}px`);
  }
}
