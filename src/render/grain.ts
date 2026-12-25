import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  RepeatWrapping,
  UnsignedByteType,
  type Texture,
} from "three/webgpu";

const SIZE = 512;

function lattice(seed: number, n: number): Float32Array {
  const out = new Float32Array(n * n);
  let s = seed;
  for (let i = 0; i < out.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    out[i] = (s >>> 8) / 16777216;
  }
  return out;
}

function rungs(n: number): { near: Int32Array; next: Int32Array; mix: Float64Array } {
  const near = new Int32Array(SIZE),
    next = new Int32Array(SIZE),
    mix = new Float64Array(SIZE);
  for (let k = 0; k < SIZE; k++) {
    const x = (k / SIZE) * n;
    const i = Math.floor(x);
    const a = x - i;
    near[k] = i;
    next[k] = (i + 1) % n;
    mix[k] = a * a * a * (a * (a * 6 - 15) + 10);
  }
  return { near, next, mix };
}

function fractal(seed: number, from: number, octaves: number, fade = 0.5): Float32Array {
  const sums = new Float64Array(SIZE * SIZE);
  let all = 0;
  for (let k = 0; k < octaves; k++) {
    const n = from << k,
      w = fade ** k;
    const l = lattice(seed + k * 77, n);
    const { near, next, mix } = rungs(n);
    all += w;
    for (let y = 0, o = 0; y < SIZE; y++) {
      const top = near[y]! * n,
        foot = next[y]! * n,
        q = mix[y]!;
      for (let x = 0; x < SIZE; x++, o++) {
        const i = near[x]!,
          j = next[x]!,
          p = mix[x]!;
        sums[o]! +=
          ((l[top + i]! * (1 - p) + l[top + j]! * p) * (1 - q) +
            (l[foot + i]! * (1 - p) + l[foot + j]! * p) * q) *
          w;
      }
    }
  }
  const out = new Float32Array(sums.length);
  for (let i = 0; i < out.length; i++) out[i] = sums[i]! / all;
  return out;
}

const spread = (d: Float32Array): void => {
  let lo = Infinity,
    hi = -Infinity;
  for (const v of d) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  for (let i = 0; i < d.length; i++) d[i] = (d[i]! - lo) / (hi - lo);
};

let made: Texture | null = null;
export function grainTexture(): Texture {
  if (made) return made;
  const cloud = fractal(11, 4, 5),
    fine = fractal(23, 48, 3, 0.7),
    chip = fractal(37, 9, 6, 0.72),
    hair = new Float32Array(SIZE * SIZE);
  let s = 5;
  const rnd = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return (s >>> 8) / 16777216;
  };
  for (let k = 0; k < 420; k++) {
    const long = 6 + rnd() ** 3 * 90;
    const turn = (rnd() - 0.5) * (k % 5 ? 0.7 : 3.1);
    const bend = (rnd() - 0.5) * 0.004;
    let x = rnd() * SIZE,
      y = rnd() * SIZE,
      d = turn;
    const w = 0.25 + rnd() * 0.75;
    for (let t = 0; t < long; t += 0.5) {
      const f = w * Math.sin((Math.PI * t) / long) ** 0.5;
      const px = Math.floor(x),
        py = Math.floor(y),
        fx = x - px,
        fy = y - py;
      for (const [ox, oy, q] of [
        [0, 0, (1 - fx) * (1 - fy)],
        [1, 0, fx * (1 - fy)],
        [0, 1, (1 - fx) * fy],
        [1, 1, fx * fy],
      ] as const) {
        const at = ((py + oy + SIZE) % SIZE) * SIZE + ((px + ox + SIZE) % SIZE);
        hair[at] = Math.max(hair[at]!, f * q);
      }
      d += bend;
      x = (x + Math.sin(d) * 0.5 + SIZE) % SIZE;
      y = (y + Math.cos(d) * 0.5 + SIZE) % SIZE;
    }
  }
  spread(cloud);
  spread(fine);
  spread(chip);
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    data[i * 4] = cloud[i]! * 255;
    data[i * 4 + 1] = fine[i]! * 255;
    data[i * 4 + 2] = hair[i]! * 255;
    data[i * 4 + 3] = chip[i]! * 255;
  }
  const t = new DataTexture(data, SIZE, SIZE, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return (made = t);
}
