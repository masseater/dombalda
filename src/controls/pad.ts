import type { Slot } from "#/rules/index.ts";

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
const PICKS: readonly (readonly [number, number])[] = [
  [14, 1],
  [12, 2],
  [15, 3],
];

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
}

export class Pad {
  used = 0;

  read(): PadState | undefined {
    const pad = navigator.getGamepads().find((each) => each?.connected);
    if (!pad) return undefined;
    const slots = new Set<Slot>();
    for (const [at, slot] of BUTTONS) if (pad.buttons[at]?.pressed) slots.add(slot);
    const push = stick(pad.axes[0], pad.axes[1]);
    const aim = stick(pad.axes[2], pad.axes[3]);
    const pick = PICKS.find(([at]) => pad.buttons[at]?.pressed)?.[1] ?? 0;
    if (slots.size > 0 || pick > 0 || push.x || push.y || aim.x || aim.y)
      this.used = performance.now();
    return { push, aim, slots, pick };
  }
}
