import type { Call, Slot } from "#/rules/index.ts";
import { Presses } from "./presses.ts";

const BUTTONS: readonly (readonly [number, Slot])[] = [
  [7, "attack"],
  [0, "attack"],
  [4, "a"],
  [5, "b"],
  [2, "a"],
  [3, "ult"],
  [6, "dive"],
  [1, "dive"],
];
const CROSS = { up: 12, down: 13, left: 14, right: 15 } as const;
const PICKS: readonly (readonly [number, number])[] = [
  [CROSS.left, 1],
  [CROSS.up, 2],
  [CROSS.right, 3],
];
const CALLS: readonly (readonly [number, Call])[] = [
  [CROSS.up, "push"],
  [CROSS.left, "come"],
  [CROSS.down, "back"],
  [CROSS.right, "thanks"],
];
const START = 9;

function stick(x = 0, y = 0): { x: number; y: number } {
  const size = Math.hypot(x, y);
  if (size < 0.18) return { x: 0, y: 0 };
  const share = Math.min(1, (size - 0.18) / 0.74) / size;
  return { x: x * share, y: -y * share };
}

interface PadState {
  push: { x: number; y: number };
  aim: { x: number; y: number };
  slots: Set<Slot>;
  pick: number;
  call: Call;
  rest: boolean;
}

export class Pad {
  readonly #presses = new Presses();
  used = 0;

  read(): PadState | undefined {
    const read = this.#presses.read();
    if (!read) return undefined;
    const { pad, fresh } = read;
    const { down } = this.#presses;
    const slots = new Set<Slot>();
    for (const [at, slot] of BUTTONS) if (down.has(at)) slots.add(slot);
    const push = stick(pad.axes[0], pad.axes[1]);
    const aim = stick(pad.axes[2], pad.axes[3]);
    if (down.size > 0 || push.x || push.y || aim.x || aim.y) this.used = performance.now();
    return {
      push,
      aim,
      slots,
      pick: PICKS.find(([at]) => fresh.has(at))?.[1] ?? 0,
      call: CALLS.find(([at]) => fresh.has(at))?.[1] ?? "none",
      rest: fresh.has(START),
    };
  }
}
