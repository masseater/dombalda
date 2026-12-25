import type { Texture } from "three/webgpu";
import { mix, texture, vec3 } from "three/tsl";
import { fractal } from "./grain.ts";
import { f3, f4, type F2, type F3 } from "./node.ts";
import { tiled } from "./tile.ts";

const SIDE = 512;
const METRES = 3.2;
const THROWS = 5200;
const COARSE = 0.1;
const FINE = 0.022;

interface Stone {
  x: number;
  y: number;
  r: number;
  tone: number;
  warm: number;
  dents: readonly number[];
}

function rolling(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return (s >>> 8) / 16777216;
  };
}

const apart = (a: number, b: number): number => {
  const d = Math.abs(a - b);
  return Math.min(d, SIDE - d);
};

function stones(): Stone[] {
  const roll = rolling(907);
  const px = SIDE / METRES;
  const all: Stone[] = [];
  for (let n = 0; n < THROWS; n++) {
    const r = (FINE + (COARSE - FINE) * roll() ** (1.2 + (2.8 * n) / THROWS)) * px;
    const [x, y] = [roll() * SIDE, roll() * SIDE];
    if (all.some((s) => Math.hypot(apart(s.x, x), apart(s.y, y)) < (s.r + r) * 0.9)) continue;
    const dents = Array.from({ length: 7 }, () => 0.78 + roll() * 0.3);
    all.push({ x, y, r, tone: roll(), warm: roll(), dents });
  }
  return all;
}

let made: Texture | null = null;
function gravelTexture(): Texture {
  if (made) return made;
  const sand = fractal(61, 64, 3, 0.75);
  const damp = fractal(83, 3, 4, 0.5);
  const data = new Uint8Array(SIDE * SIDE * 4);
  for (let i = 0; i < SIDE * SIDE; i++)
    data.set([118 + (sand[i]! - 0.5) * 90, 128, 60, 255 * damp[i]!], i * 4);
  for (const { x, y, r, tone, warm, dents } of stones()) {
    const reach = Math.ceil(r * 1.15);
    for (let dy = -reach; dy <= reach; dy++)
      for (let dx = -reach; dx <= reach; dx++) {
        const turn = (Math.atan2(dy, dx) / (Math.PI * 2) + 0.5) * dents.length;
        const [near, next] = [Math.floor(turn) % 7, (Math.floor(turn) + 1) % 7];
        const edge = r * (dents[near]! + (dents[next]! - dents[near]!) * (turn % 1));
        const far = Math.hypot(dx, dy) / edge;
        if (far > 1.12) continue;
        const at =
          (((Math.floor(y) + dy + SIDE) % SIDE) * SIDE + ((Math.floor(x) + dx + SIDE) % SIDE)) * 4;
        if (far > 0.93) {
          data[at] = data[at]! * 0.72;
          data[at + 2] = 20;
          continue;
        }
        const lean = 1 + ((-dx - dy) / edge) * 0.1;
        data[at] = Math.min(255, (74 + tone * 118 + (sand[at / 4]! - 0.5) * 34) * lean);
        data[at + 1] = 88 + warm * 86;
        data[at + 2] = 120 + 130 * Math.sqrt(1 - far * far);
      }
  }
  return (made = tiled(data, SIDE));
}

export function gravelAt(metres: F2): F3 {
  const seen = f4(texture(gravelTexture(), metres.div(METRES)));
  const hue = f3(mix(vec3(0.94, 0.99, 1.05), vec3(1.07, 0.99, 0.88), seen.y));
  return f3(hue.mul(seen.x.mul(0.62).add(0.035)).mul(seen.w.mul(0.24).add(0.88)));
}
