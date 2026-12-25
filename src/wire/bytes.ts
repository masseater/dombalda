export type Wide = 1 | 2 | 4;

export class Writer {
  #bytes: Uint8Array<ArrayBuffer>;
  #view: DataView<ArrayBuffer>;
  #at = 0;

  constructor(size = 2048) {
    this.#bytes = new Uint8Array(size);
    this.#view = new DataView(this.#bytes.buffer);
  }

  get at(): number {
    return this.#at;
  }

  #room(count: number): number {
    const at = this.#at;
    this.#at += count;
    if (this.#at > this.#bytes.length) {
      const wider = new Uint8Array(Math.max(this.#bytes.length * 2, this.#at));
      wider.set(this.#bytes);
      this.#bytes = wider;
      this.#view = new DataView(wider.buffer);
    }
    return at;
  }

  uint(wide: Wide, value: number): void {
    const at = this.#room(wide);
    if (wide === 1) this.#view.setUint8(at, value);
    else if (wide === 2) this.#view.setUint16(at, value);
    else this.#view.setUint32(at, value);
  }

  bytes(value: Uint8Array): void {
    const at = this.#room(value.length);
    this.#bytes.set(value, at);
  }

  blank(count: number): number {
    const at = this.#room(count);
    this.#bytes.fill(0, at, at + count);
    return at;
  }

  put(at: number, value: number): void {
    this.#bytes[at] = value;
  }

  mark(at: number, bit: number): void {
    this.#bytes[at + (bit >> 3)]! |= 1 << (bit & 7);
  }

  rewind(at: number): void {
    this.#at = at;
  }

  done(): Uint8Array<ArrayBuffer> {
    const bytes = this.#bytes.slice(0, this.#at);
    this.#at = 0;
    return bytes;
  }
}

export class Reader {
  readonly #bytes: Uint8Array;
  readonly #view: DataView;
  #at = 0;

  constructor(bytes: Uint8Array) {
    this.#bytes = bytes;
    this.#view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  get left(): number {
    return this.#bytes.length - this.#at;
  }

  uint(wide: Wide): number {
    const at = this.#at;
    this.#at += wide;
    if (wide === 1) return this.#view.getUint8(at);
    return wide === 2 ? this.#view.getUint16(at) : this.#view.getUint32(at);
  }

  fill(into: Uint8Array, count: number): void {
    for (let at = 0; at < count; at++) into[at] = this.uint(1);
  }

  bytes(count: number): Uint8Array {
    if (count > this.left) throw new RangeError("途中で切れている");
    this.#at += count;
    return this.#bytes.subarray(this.#at - count, this.#at);
  }
}

export function readable<T>(bytes: Uint8Array, read: (from: Reader) => T): T | undefined {
  try {
    const from = new Reader(bytes);
    const value = read(from);
    return from.left === 0 ? value : undefined;
  } catch (error) {
    if (error instanceof RangeError) return undefined;
    throw error;
  }
}
