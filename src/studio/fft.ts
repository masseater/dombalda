export class Spectrum {
  readonly size: number;
  readonly #turn: Uint32Array;
  readonly #cos: Float64Array;
  readonly #sin: Float64Array;

  constructor(size: number) {
    this.size = size;
    const bits = Math.log2(size);
    this.#turn = new Uint32Array(size);
    for (let at = 0; at < size; at++) {
      let flipped = 0;
      for (let bit = 0; bit < bits; bit++) if (at & (1 << bit)) flipped |= 1 << (bits - 1 - bit);
      this.#turn[at] = flipped;
    }
    this.#cos = Float64Array.from({ length: size / 2 }, (_, at) =>
      Math.cos((2 * Math.PI * at) / size),
    );
    this.#sin = Float64Array.from({ length: size / 2 }, (_, at) =>
      Math.sin((2 * Math.PI * at) / size),
    );
  }

  run(real: Float64Array, imag: Float64Array, back = false): void {
    const size = this.size;
    for (let at = 0; at < size; at++) {
      const to = this.#turn[at]!;
      if (to <= at) continue;
      const r = real[at]!;
      real[at] = real[to]!;
      real[to] = r;
      const i = imag[at]!;
      imag[at] = imag[to]!;
      imag[to] = i;
    }
    const sign = back ? 1 : -1;
    for (let span = 2; span <= size; span *= 2) {
      const half = span / 2;
      const stride = size / span;
      for (let from = 0; from < size; from += span)
        for (let step = 0; step < half; step++) {
          const c = this.#cos[step * stride]!;
          const s = sign * this.#sin[step * stride]!;
          const a = from + step;
          const b = a + half;
          const r = real[b]! * c - imag[b]! * s;
          const i = real[b]! * s + imag[b]! * c;
          real[b] = real[a]! - r;
          imag[b] = imag[a]! - i;
          real[a]! += r;
          imag[a]! += i;
        }
    }
    if (!back) return;
    for (let at = 0; at < size; at++) {
      real[at]! /= size;
      imag[at]! /= size;
    }
  }
}

const kept = new Map<number, Spectrum>();

export function spectrumOf(size: number): Spectrum {
  const made = kept.get(size) ?? new Spectrum(size);
  kept.set(size, made);
  return made;
}

export function powersOf(
  data: Float32Array,
  from: number,
  size: number,
  span = size,
): Float64Array {
  const real = new Float64Array(size);
  const imag = new Float64Array(size);
  const reach = Math.min(span, data.length - from);
  for (let at = 0; at < reach; at++)
    real[at] = data[from + at]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * at) / span));
  spectrumOf(size).run(real, imag);
  return Float64Array.from({ length: size / 2 }, (_, at) => real[at]! ** 2 + imag[at]! ** 2);
}

export function convolve(data: Float32Array, tail: Float32Array): Float32Array {
  const out = new Float32Array(data.length + tail.length);
  let size = 2;
  while (size < tail.length * 2) size *= 2;
  const block = size - tail.length;
  const plan = spectrumOf(size);
  const tailReal = new Float64Array(size);
  const tailImag = new Float64Array(size);
  tailReal.set(tail);
  plan.run(tailReal, tailImag);
  for (let from = 0; from < data.length; from += block * 2) {
    const real = new Float64Array(size);
    const imag = new Float64Array(size);
    real.set(data.subarray(from, from + block));
    imag.set(data.subarray(from + block, from + block * 2));
    plan.run(real, imag);
    for (let at = 0; at < size; at++) {
      const r = real[at]! * tailReal[at]! - imag[at]! * tailImag[at]!;
      imag[at] = real[at]! * tailImag[at]! + imag[at]! * tailReal[at]!;
      real[at] = r;
    }
    plan.run(real, imag, true);
    for (let at = 0; at < size; at++) {
      if (from + at < out.length) out[from + at]! += real[at]!;
      if (from + block + at < out.length) out[from + block + at]! += imag[at]!;
    }
  }
  return out;
}
