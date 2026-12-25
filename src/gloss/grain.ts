import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from "three/webgpu";
import { diceOf } from "#/rules/index.ts";

const GRAIN = 256;
const BEADS = 512;

function cloud(seed: number, cells: number): Float32Array {
  const dice = diceOf(seed);
  const out = new Float32Array(GRAIN * GRAIN);
  let weight = 0.533;
  for (let octave = 0, count = cells; octave < 4; octave++, count *= 2, weight *= 0.5) {
    const lattice = Float32Array.from({ length: count * count }, () => dice.next());
    for (let y = 0; y < GRAIN; y++)
      for (let x = 0; x < GRAIN; x++) {
        const fx = (x / GRAIN) * count;
        const fy = (y / GRAIN) * count;
        const ix = Math.floor(fx);
        const iy = Math.floor(fy);
        const sx = (fx - ix) ** 2 * (3 - 2 * (fx - ix));
        const sy = (fy - iy) ** 2 * (3 - 2 * (fy - iy));
        const at = (i: number, j: number) =>
          lattice[((iy + j) % count) * count + ((ix + i) % count)]!;
        out[y * GRAIN + x]! +=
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

function scatter(size: number, seed: number, count: number, low: number, high: number): Bead[] {
  const dice = diceOf(seed);
  const kept: Bead[] = [];
  for (let tries = 0; tries < count * 24 && kept.length < count; tries++) {
    const share = kept.length / count;
    const r = high * (1 - share) ** 2.6 + low;
    const x = dice.next() * size;
    const y = dice.next() * size;
    const clear = kept.every((other) => {
      const dx = Math.abs(other.x - x);
      const dy = Math.abs(other.y - y);
      return Math.hypot(Math.min(dx, size - dx), Math.min(dy, size - dy)) > other.r + r + 2;
    });
    if (clear) kept.push({ x, y, r, tone: dice.next() });
  }
  return kept;
}

function stamp(
  size: number,
  beads: readonly Bead[],
  put: (at: number, dx: number, dy: number, bead: Bead) => void,
) {
  for (const bead of beads)
    for (let y = Math.floor(bead.y - bead.r); y <= bead.y + bead.r; y++)
      for (let x = Math.floor(bead.x - bead.r); x <= bead.x + bead.r; x++) {
        const dx = (x - bead.x) / bead.r;
        const dy = (y - bead.y) / bead.r;
        if (dx * dx + dy * dy < 1)
          put(((y + size) % size) * size + ((x + size) % size), dx, dy, bead);
      }
}

function mapOf(data: Uint8Array, size: number): DataTexture {
  const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function grainMade(): DataTexture {
  const fine = cloud(11, 5);
  const broad = cloud(29, 4);
  const data = new Uint8Array(GRAIN * GRAIN * 4);
  for (let at = 0; at < GRAIN * GRAIN; at++) {
    data[at * 4] = Math.min(255, fine[at]! * 255);
    data[at * 4 + 1] = Math.min(255, broad[at]! * 255);
  }
  const dice = diceOf(71);
  stamp(GRAIN, scatter(GRAIN, 17, 130, 1.6, 2.6), (at, dx, dy, bead) => {
    const turn = bead.tone * Math.PI;
    const wide = dx * Math.cos(turn) + dy * Math.sin(turn);
    const thin = dy * Math.cos(turn) - dx * Math.sin(turn);
    if (wide * wide + thin * thin * 5 < 0.9) data[at * 4 + 2] = 255;
  });
  stamp(GRAIN, scatter(GRAIN, 43, 90, 1.5, 1.5), (at, dx, dy) => {
    if (dx * dx + dy * dy < 0.7) data[at * 4 + 3] = 190 + dice.next() * 65;
  });
  return mapOf(data, GRAIN);
}

function beadsMade(): DataTexture {
  const data = new Uint8Array(BEADS * BEADS * 4);
  for (let at = 0; at < BEADS * BEADS; at++) data.set([128, 128, 0, 0], at * 4);
  stamp(BEADS, scatter(BEADS, 5, 170, 3, 34), (at, dx, dy, bead) => {
    const out = Math.hypot(dx, dy);
    const steep = out ** 3;
    data[at * 4] = 127.5 + (dx / Math.max(out, 0.01)) * steep * 127;
    data[at * 4 + 1] = 127.5 + (dy / Math.max(out, 0.01)) * steep * 127;
    data[at * 4 + 2] = Math.min(1, ((1 - out) * bead.r) / 6) * 255;
    data[at * 4 + 3] = bead.tone * 255;
  });
  return mapOf(data, BEADS);
}

let grain: DataTexture | undefined;
let beads: DataTexture | undefined;

export function grainMap(): DataTexture {
  return (grain ??= grainMade());
}

export function beadMap(): DataTexture {
  return (beads ??= beadsMade());
}
