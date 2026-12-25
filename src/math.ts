export const TAU = Math.PI * 2;

export function clamp(value: number, low: number, high: number): number {
  return value < low ? low : value > high ? high : value;
}

export function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

export function ease(share: number): number {
  const s = clamp(share, 0, 1);
  return s * s * (3 - 2 * s);
}

export function wrapTurn(angle: number): number {
  const turned = angle % TAU;
  return turned > Math.PI ? turned - TAU : turned <= -Math.PI ? turned + TAU : turned;
}

export function turnToward(from: number, to: number, step: number): number {
  return wrapTurn(from + clamp(wrapTurn(to - from), -step, step));
}

export function mixTurn(from: number, to: number, share: number): number {
  return wrapTurn(from + wrapTurn(to - from) * share);
}

export function gap(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return Math.sqrt(dx * dx + dz * dz);
}

export function sampled(cells: Float32Array, wide: number, x: number, y: number): number {
  const fx = clamp(x, 0, wide - 1.001);
  const fy = clamp(y, 0, wide - 1.001);
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const sx = fx - ix;
  const sy = fy - iy;
  const at = iy * wide + ix;
  return (
    (cells[at]! * (1 - sx) + cells[at + 1]! * sx) * (1 - sy) +
    (cells[at + wide]! * (1 - sx) + cells[at + wide + 1]! * sx) * sy
  );
}

export function chase(from: number, to: number, rate: number, secs: number): number {
  return to + (from - to) * Math.exp(-rate * secs);
}
