import { gainOf, RATE } from "./wave.ts";
import type { Wave } from "./wave.ts";

type Curve = readonly [b0: number, b1: number, b2: number, a1: number, a2: number];

export interface Band {
  kind: "low" | "high" | "bell" | "lowShelf" | "highShelf";
  hz: number;
  db?: number;
  q?: number;
}

export function curveOf({ kind, hz, db = 0, q = Math.SQRT1_2 }: Band): Curve {
  const w = (2 * Math.PI * Math.min(hz, RATE * 0.49)) / RATE;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const a = gainOf(db / 2);
  const scaled = (
    b0: number,
    b1: number,
    b2: number,
    a0: number,
    a1: number,
    a2: number,
  ): Curve => [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  if (kind === "low") {
    const b = 1 - cos;
    return scaled(b / 2, b, b / 2, 1 + alpha, -2 * cos, 1 - alpha);
  }
  if (kind === "high") {
    const b = 1 + cos;
    return scaled(b / 2, -b, b / 2, 1 + alpha, -2 * cos, 1 - alpha);
  }
  if (kind === "bell")
    return scaled(1 + alpha * a, -2 * cos, 1 - alpha * a, 1 + alpha / a, -2 * cos, 1 - alpha / a);
  const root = 2 * Math.sqrt(a) * alpha;
  const sign = kind === "lowShelf" ? 1 : -1;
  return scaled(
    a * (a + 1 - sign * (a - 1) * cos + root),
    sign * 2 * a * (a - 1 - sign * (a + 1) * cos),
    a * (a + 1 - sign * (a - 1) * cos - root),
    a + 1 + sign * (a - 1) * cos + root,
    -sign * 2 * (a - 1 + sign * (a + 1) * cos),
    a + 1 + sign * (a - 1) * cos - root,
  );
}

export function curve(data: Float32Array, [b0, b1, b2, a1, a2]: Curve): void {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let at = 0; at < data.length; at++) {
    const x = data[at]!;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = Math.abs(y) < 1e-20 ? 0 : y;
    data[at] = y1;
  }
}

export function tone(wave: Wave, bands: readonly Band[]): Wave {
  for (const band of bands) for (const data of new Set(wave)) curve(data, curveOf(band));
  return wave;
}

export function sweep(
  wave: Wave,
  kind: "low" | "high",
  hzAt: (share: number) => number,
  q = 0.9,
): Wave {
  const length = wave[0].length;
  for (const data of new Set(wave)) {
    let low = 0;
    let band = 0;
    for (let at = 0; at < length; at++) {
      const g = Math.tan((Math.PI * Math.min(hzAt(at / length), RATE * 0.45)) / RATE);
      const high = (data[at]! - low - (g + 1 / q) * band) / (1 + g * (g + 1 / q));
      const mid = band + g * high;
      const deep = low + g * mid;
      band = mid + g * high;
      low = deep + g * mid;
      data[at] = kind === "low" ? deep : high;
    }
  }
  return wave;
}
