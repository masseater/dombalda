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

const QUARTER = Math.PI / 2;

export function sin(angle: number): number {
  const quarters = Math.round(angle / QUARTER);
  const rest = angle - quarters * QUARTER;
  const s = rest * rest;
  const quadrant = ((quarters % 4) + 4) % 4;
  const wave =
    quadrant % 2 === 0
      ? rest * (1 + s * (-1 / 6 + s * (1 / 120 + s * (-1 / 5040 + s / 362880))))
      : 1 + s * (-1 / 2 + s * (1 / 24 + s * (-1 / 720 + s * (1 / 40320 - s / 3628800))));
  return quadrant < 2 ? wave : -wave;
}

export function cos(angle: number): number {
  return sin(angle + QUARTER);
}

function atan(slope: number): number {
  const steep = slope > Math.SQRT2 - 1;
  const t = steep ? (slope - 1) / (slope + 1) : slope;
  const s = t * t;
  const fine = 1 / 9 + s * (-1 / 11 + s * (1 / 13 + s * (-1 / 15 + s / 17)));
  const angle = t * (1 + s * (-1 / 3 + s * (1 / 5 + s * (-1 / 7 + s * fine))));
  return steep ? angle + Math.PI / 4 : angle;
}

export function atan2(y: number, x: number): number {
  const [high, wide] = [Math.abs(y), Math.abs(x)];
  if (high === 0 && wide === 0) return 0;
  const lean = high > wide ? QUARTER - atan(wide / high) : atan(high / wide);
  const turned = x < 0 ? Math.PI - lean : lean;
  return y < 0 ? -turned : turned;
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

export function cubeRoot(value: number): number {
  let root = value > 1 ? value / 2 : 1;
  for (let round = 0; round < 24; round++) root = (2 * root + value / (root * root)) / 3;
  return root;
}
