import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from "three/webgpu";
import { diceOf } from "#/rules/index.ts";

const SIZE = 256;

function cloud(seed: number, cells: number): Float32Array {
  const dice = diceOf(seed);
  const out = new Float32Array(SIZE * SIZE);
  let weight = 0.55;
  for (let octave = 0, count = cells; octave < 4; octave++, count *= 2, weight *= 0.5) {
    const lattice = Float32Array.from({ length: count * count }, () => dice.next());
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const fx = (x / SIZE) * count;
        const fy = (y / SIZE) * count;
        const ix = Math.floor(fx);
        const iy = Math.floor(fy);
        const sx = (fx - ix) ** 2 * (3 - 2 * (fx - ix));
        const sy = (fy - iy) ** 2 * (3 - 2 * (fy - iy));
        const at = (i: number, j: number) =>
          lattice[((iy + j) % count) * count + ((ix + i) % count)]!;
        out[y * SIZE + x]! +=
          weight *
          ((at(0, 0) * (1 - sx) + at(1, 0) * sx) * (1 - sy) +
            (at(0, 1) * (1 - sx) + at(1, 1) * sx) * sy);
      }
  }
  return out;
}

interface Bead {
  x: number;
  y: number;
  r: number;
  tone: number;
}

function scatter(seed: number, count: number, low: number, high: number): Bead[] {
  const dice = diceOf(seed);
  const kept: Bead[] = [];
  for (let tries = 0; tries < count * 20 && kept.length < count; tries++) {
    const share = kept.length / count;
    const r = high * (1 - share) ** 2.4 + low;
    const x = dice.next() * SIZE;
    const y = dice.next() * SIZE;
    const clear = kept.every((other) => {
      const dx = Math.abs(other.x - x);
      const dy = Math.abs(other.y - y);
      return Math.hypot(Math.min(dx, SIZE - dx), Math.min(dy, SIZE - dy)) > other.r + r + 1.2;
    });
    if (clear) kept.push({ x, y, r, tone: dice.next() });
  }
  return kept;
}

function stamp(
  beads: readonly Bead[],
  put: (at: number, dx: number, dy: number, bead: Bead) => void,
) {
  for (const bead of beads)
    for (let y = Math.floor(bead.y - bead.r); y <= bead.y + bead.r; y++)
      for (let x = Math.floor(bead.x - bead.r); x <= bead.x + bead.r; x++) {
        const dx = (x - bead.x) / bead.r;
        const dy = (y - bead.y) / bead.r;
        if (dx * dx + dy * dy < 1)
          put(((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE), dx, dy, bead);
      }
}

function mapOf(data: Uint8Array): DataTexture {
  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat, UnsignedByteType);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function grainMap(): DataTexture {
  const fine = cloud(11, 5);
  const broad = cloud(29, 4);
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let at = 0; at < SIZE * SIZE; at++) {
    data[at * 4] = Math.min(255, fine[at]! * 255);
    data[at * 4 + 1] = Math.min(255, broad[at]! * 255);
  }
  const dice = diceOf(71);
  stamp(scatter(17, 150, 1.6, 2.4), (at, dx, dy, bead) => {
    const turn = bead.tone * Math.PI;
    const wide = dx * Math.cos(turn) + dy * Math.sin(turn);
    const thin = dy * Math.cos(turn) - dx * Math.sin(turn);
    if (wide * wide + thin * thin * 5 < 0.9) data[at * 4 + 2] = 255;
  });
  stamp(scatter(43, 90, 1.5, 1.5), (at, dx, dy) => {
    if (dx * dx + dy * dy < 0.7) data[at * 4 + 3] = 190 + dice.next() * 65;
  });
  return mapOf(data);
}

export function beadMap(): DataTexture {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let at = 0; at < SIZE * SIZE; at++) data.set([128, 128, 0, 0], at * 4);
  stamp(scatter(5, 120, 1.7, 15), (at, dx, dy, bead) => {
    const out = Math.hypot(dx, dy);
    const steep = out ** 3;
    data[at * 4] = 127.5 + (dx / Math.max(out, 0.01)) * steep * 127;
    data[at * 4 + 1] = 127.5 + (dy / Math.max(out, 0.01)) * steep * 127;
    data[at * 4 + 2] = Math.min(1, (1 - out) * bead.r * 0.5) * 255;
    data[at * 4 + 3] = bead.tone * 255;
  });
  return mapOf(data);
}
