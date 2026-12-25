export const PLANES = 8;
const COVER = 3;

type Layer = Float32Array<ArrayBuffer>;

function halved(from: Layer, size: number): Layer {
  const next = size >> 1;
  const to = new Float32Array(next * next * PLANES);
  for (let y = 0; y < next; y++)
    for (let x = 0; x < next; x++) {
      const at = (y * next + x) * PLANES;
      const own = (y * 2 * size + x * 2) * PLANES;
      for (const o of [own, own + PLANES, own + size * PLANES, own + (size + 1) * PLANES])
        for (let p = 0; p < PLANES; p++) to[at + p]! += from[o + p]! * 0.25;
    }
  return to;
}

export function spread(shot: Uint8Array, res: number): Uint8Array {
  const first = new Float32Array(shot.length);
  for (let o = 0; o < shot.length; o += PLANES) {
    const cover = shot[o + COVER]! / 255;
    for (let p = 0; p < PLANES; p++) first[o + p] = p === COVER ? cover : shot[o + p]! * cover;
  }
  const levels = [first];
  const sizes = [res];
  while (sizes.at(-1)! > 3 && sizes.at(-1)! % 2 === 0) {
    levels.push(halved(levels.at(-1)!, sizes.at(-1)!));
    sizes.push(sizes.at(-1)! >> 1);
  }
  for (let level = levels.length - 2; level >= 0; level--) {
    const [own, size, coarse, half] = [
      levels[level]!,
      sizes[level]!,
      levels[level + 1]!,
      sizes[level + 1]!,
    ];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const [at, from] = [(y * size + x) * PLANES, ((y >> 1) * half + (x >> 1)) * PLANES];
        const lack = Math.max(0, 0.04 - own[at + COVER]!) / Math.max(coarse[from + COVER]!, 1e-6);
        if (lack > 0) for (let p = 0; p < PLANES; p++) own[at + p]! += coarse[from + p]! * lack;
      }
  }
  const out = new Uint8Array(shot);
  for (let o = 0; o < shot.length; o += PLANES) {
    const cover = first[o + COVER]!;
    if (cover < 1e-6) continue;
    for (let p = 0; p < PLANES; p++)
      if (p !== COVER) out[o + p] = Math.min(255, Math.round(first[o + p]! / cover));
  }
  return out;
}
