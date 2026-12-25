import { clamp } from "#/math.ts";
import type { Eye } from "#/stage/index.ts";

export type Lens = Pick<Eye, "project" | "turn">;

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Shore extends Box {
  eave: Box;
  nooks: readonly Box[];
}

interface Moored {
  x: number;
  y: number;
  turn: number;
  inside: boolean;
}

function within(box: Box, x: number, y: number): boolean {
  return x > box.left && x < box.right && y > box.top && y < box.bottom;
}

export function around(boxes: readonly Box[]): Box {
  return {
    left: Math.min(...boxes.map((box) => box.left)),
    top: Math.min(...boxes.map((box) => box.top)),
    right: Math.max(...boxes.map((box) => box.right)),
    bottom: Math.max(...boxes.map((box) => box.bottom)),
  };
}

function clear(shore: Shore, x: number, y: number): { x: number; y: number } {
  const keep = shore.left;
  const spot = { x, y };
  for (const nook of shore.nooks) {
    const wide = {
      left: nook.left - keep,
      top: nook.top - keep,
      right: nook.right + keep,
      bottom: nook.bottom + keep,
    };
    if (!within(wide, spot.x, spot.y)) continue;
    if (spot.x - shore.left < 1 || shore.right - spot.x < 1)
      spot.y = wide.top > shore.top ? wide.top : wide.bottom;
    else spot.x = wide.left > shore.left ? wide.left : wide.right;
  }
  return spot;
}

export function shore(
  lens: Lens,
  box: Shore,
  from: { x: number; z: number },
  x: number,
  y: number,
  z: number,
): Moored {
  const spot = lens.project(x, y, z);
  const open =
    within(box, spot.x, spot.y) && !box.nooks.some((nook) => within(nook, spot.x, spot.y));
  if (spot.seen && open) return { x: spot.x, y: spot.y, turn: 0, inside: true };
  const cos = Math.cos(lens.turn);
  const sin = Math.sin(lens.turn);
  const dx = x - from.x;
  const dz = z - from.z;
  const wayX = dx * cos + dz * sin;
  const wayY = dz * cos - dx * sin;
  const base = lens.project(from.x, 1, from.z);
  const baseX = clamp(base.x, box.left, box.right);
  const baseY = clamp(base.y, box.top, box.bottom);
  const reach = Math.min(
    wayX > 0 ? (box.right - baseX) / wayX : wayX < 0 ? (box.left - baseX) / wayX : Infinity,
    wayY > 0 ? (box.bottom - baseY) / wayY : wayY < 0 ? (box.top - baseY) / wayY : Infinity,
  );
  const far = Number.isFinite(reach) ? reach : 0;
  return {
    ...clear(box, baseX + wayX * far, baseY + wayY * far),
    turn: Math.atan2(wayY, wayX),
    inside: false,
  };
}
