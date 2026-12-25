import { Vector3 } from "three/webgpu";
import { score, track } from "#/cast/index.ts";

type Spot = readonly [x: number, z: number];

export const RESTING: readonly Spot[] = [
  [-3, -2.4],
  [-5, 2.4],
  [-8.6, 6.6],
  [-13.4, 8.8],
  [-18.4, 8.4],
  [-22, 5.2],
  [-23.6, 0.6],
  [-22.8, -4.4],
  [-19.6, -8.2],
  [-15, -10.2],
  [-10, -10.4],
  [-5.6, -9.6],
];

export const WRECK: readonly (readonly [yaw: number, high: number, roll: number])[] = [
  [0.9, 0, 0.5],
  [-0.75, 0.6, -1.2],
  [0.95, 0, 0.7],
  [-1.05, 2.2, -0.5],
  [0.85, 0, 1.5],
  [-0.9, 1.4, -0.9],
];
const LONGS = [9.8, 9.8, 9.4, 8.4, 7.2, 6.2] as const;

const LASHED = {
  tip: score("0:-3.14 0.16:-3.5:out 0.28:-3.45 0.46:-0.1:in 0.58:0.6:out 0.95:-1.1"),
  wrap: score("0:2.2 0.16:3.2 0.34:3.3 0.46:2.2:in 0.62:1.8 0.95:2.4"),
  far: score("0:18 0.34:17 0.46:25:in 0.62:22 0.95:20"),
  high: score("0:0 0.18:7:out 0.3:10 0.46:9 0.62:3 0.9:0"),
};

export const laid = (spots: readonly Spot[]): Vector3[] =>
  spots.map(([x, z]) => new Vector3(x, 0, z));

export function lashed(at: number, hand: number): Vector3[] {
  const [tip, wrap, far, high] = [LASHED.tip, LASHED.wrap, LASHED.far, LASHED.high].map((keys) =>
    track(at, keys),
  ) as [number, number, number, number];
  return Array.from({ length: 33 }, (_, n) => {
    const u = n / 32;
    const a = tip + wrap * (1 - u);
    const r = 2 + (far - 2) * u ** 0.8;
    return new Vector3(Math.cos(a) * r - 2, high * u ** 1.6, Math.sin(a) * r * hand);
  });
}

export function looped(radius: number, turn: number): Vector3[] {
  const lead = 33 / radius;
  return Array.from({ length: 40 }, (_, n) => {
    const a = turn - lead - (n * 1.6) / radius;
    return new Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius);
  });
}

export function flown(way: number, low: number): Vector3[] {
  const [c, s] = [Math.cos(way), Math.sin(way)];
  return Array.from({ length: 33 }, (_, n) => {
    const u = n / 32;
    const back = 6 - 30 * u ** 2.2;
    const aside = 34 * u ** 0.9;
    return new Vector3(c * back - s * aside, Math.max(low, 2 + 9 * u), s * back + c * aside);
  });
}

export function wrecked(): Vector3[] {
  const at = new Vector3(-3, 0, 1);
  const line = [at.clone()];
  WRECK.forEach(([yaw, high], n) => {
    at.x -= Math.cos(yaw) * LONGS[n]!;
    at.z -= Math.sin(yaw) * LONGS[n]!;
    at.y = high;
    line.push(at.clone());
  });
  return line;
}
