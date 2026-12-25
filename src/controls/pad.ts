import type { Slot } from "#/rules/index.ts";

const BUTTONS: readonly (readonly [number, Slot])[] = [
  [7, "attack"],
  [2, "attack"],
  [5, "a"],
  [4, "b"],
  [3, "ult"],
  [0, "leap"],
  [6, "leap"],
];
const DEAD = 0.18;
const SWIFT = 2.6;

function stick(x = 0, y = 0): { x: number; y: number } {
  const size = Math.hypot(x, y);
  if (size < DEAD) return { x: 0, y: 0 };
  const share = Math.min(1, (size - DEAD) / 0.74) / size;
  return { x: x * share, y: y * share };
}

interface PadState {
  push: { x: number; y: number };
  look: { x: number; y: number };
  slots: Set<Slot>;
}

export class Pad {
  used = 0;

  read(secs: number): PadState | undefined {
    const pad = navigator.getGamepads().find((each) => each?.connected);
    if (!pad) return undefined;
    const slots = new Set<Slot>();
    for (const [at, slot] of BUTTONS) if (pad.buttons[at]?.pressed) slots.add(slot);
    const { x, y } = stick(pad.axes[0], pad.axes[1]);
    const gaze = stick(pad.axes[2], pad.axes[3]);
    if (slots.size > 0 || x || y || gaze.x || gaze.y) this.used = performance.now();
    const turn = SWIFT * secs;
    return { push: { x, y: -y }, look: { x: gaze.x * turn, y: gaze.y * turn * 0.6 }, slots };
  }
}
