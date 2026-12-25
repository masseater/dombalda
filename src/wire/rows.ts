import type { Reader, Writer } from "./bytes.ts";
import { known, struct } from "./fields.ts";
import type { Codec, Field, TypeOf } from "./fields.ts";

export interface Row<T> extends Codec<T> {
  readonly size: number;
  readonly masks: number;
  place(name: keyof T): number;
  pack(value: T, cells: Uint32Array, at: number): void;
  unpack(cells: Uint32Array, at: number, into?: object): T;
  part(cells: Uint32Array, at: number, place: number): unknown;
  writeChange(out: Writer, cells: Uint32Array, at: number, base: Uint32Array, old: number): boolean;
  readChange(from: Reader, cells: Uint32Array, at: number, base: Uint32Array, old: number): boolean;
}

type Shape = Record<string, Field<never> | Field<unknown>>;
type Values<S> = { -readonly [K in keyof S]: TypeOf<S[K]> };
type Loose = Record<string, unknown>;

export function record<S extends Shape>(shape: S): Row<Values<S>> {
  const names = Object.keys(shape);
  const fields = Object.values(shape) as Field<unknown>[];
  const size = names.length;
  const first = names[0] === "id" ? 1 : 0;
  const masks = Math.ceil((size - first + 1) / 8);
  const mask = new Uint8Array(masks);
  return {
    ...(struct(shape) as Codec<Values<S>>),
    size,
    masks,
    place: (name) => names.indexOf(name as string),
    pack(value, cells, at) {
      for (let n = 0; n < size; n++) cells[at + n] = fields[n]!.pack((value as Loose)[names[n]!]);
    },
    unpack(cells, at, into = {}) {
      for (let n = 0; n < size; n++) (into as Loose)[names[n]!] = fields[n]!.unpack(cells[at + n]!);
      return into as Values<S>;
    },
    part: (cells, at, place) => fields[place]!.unpack(cells[at + place]!),
    writeChange(out, cells, at, base, old) {
      const marks = out.blank(masks);
      let changed = false;
      for (let n = first; n < size; n++) {
        const cell = cells[at + n]!;
        if (cell === base[old + n]) continue;
        changed = true;
        out.mark(marks, n - first + 1);
        out.uint(fields[n]!.wide, cell);
      }
      return changed;
    },
    readChange(from, cells, at, base, old) {
      from.fill(mask, masks);
      if (mask[0]! & 1) return false;
      for (let n = first; n < size; n++) {
        const bit = n - first + 1;
        cells[at + n] =
          mask[bit >> 3]! & (1 << (bit & 7))
            ? known(from.uint(fields[n]!.wide), fields[n]!.kinds)
            : base[old + n]!;
      }
      return true;
    },
  };
}

const MOST = 255;
const touched = new Uint8Array(32);

export class Rows<T extends { id: number }> {
  readonly #row: Row<T>;
  readonly #blank: Uint32Array;
  #cells: Uint32Array;
  #count = 0;

  constructor(row: Row<T>) {
    this.#row = row;
    this.#blank = new Uint32Array(row.size);
    this.#cells = new Uint32Array(row.size * 8);
  }

  get count(): number {
    return this.#count;
  }

  #fit(count: number): void {
    const need = count * this.#row.size;
    if (need <= this.#cells.length) return;
    const wider = new Uint32Array(need * 2);
    wider.set(this.#cells);
    this.#cells = wider;
  }

  id(n: number): number {
    return this.#cells[n * this.#row.size]!;
  }

  find(id: number): number {
    for (let n = 0; n < this.#count; n++) if (this.id(n) === id) return n;
    return -1;
  }

  unpack(n: number, into?: object): T {
    return this.#row.unpack(this.#cells, n * this.#row.size, into);
  }

  part(n: number, place: number): number {
    return this.#row.part(this.#cells, n * this.#row.size, place) as number;
  }

  fill(items: readonly T[]): void {
    this.#count = Math.min(MOST, items.length);
    this.#fit(this.#count);
    for (let n = 0; n < this.#count; n++)
      this.#row.pack(items[n]!, this.#cells, n * this.#row.size);
  }

  borrow(n: number, places: readonly number[], other: Rows<T>): void {
    const to = n * this.#row.size;
    const from = other.find(this.id(n)) * this.#row.size;
    for (const place of places)
      this.#cells[to + place] = from < 0 ? 0 : other.#cells[from + place]!;
  }

  write(out: Writer, base: Rows<T>): void {
    const { size, masks } = this.#row;
    const marks = out.blank(Math.ceil(base.#count / 8));
    let mine = 0;
    for (let old = 0; old < base.#count; old++) {
      const start = out.at;
      if (mine < this.#count && this.id(mine) === base.id(old)) {
        if (this.#row.writeChange(out, this.#cells, mine * size, base.#cells, old * size))
          out.mark(marks, old);
        else out.rewind(start);
        mine += 1;
      } else {
        out.mark(out.blank(masks), 0);
        out.mark(marks, old);
      }
    }
    out.uint(1, this.#count - mine);
    for (; mine < this.#count; mine++) {
      out.uint(2, this.id(mine));
      this.#row.writeChange(out, this.#cells, mine * size, this.#blank, 0);
    }
  }

  read(from: Reader, base: Rows<T>): void {
    const { size } = this.#row;
    from.fill(touched, Math.ceil(base.#count / 8));
    this.#fit(base.#count);
    this.#count = 0;
    for (let old = 0; old < base.#count; old++) {
      const at = this.#count * size;
      if (touched[old >> 3]! & (1 << (old & 7))) {
        if (!this.#row.readChange(from, this.#cells, at, base.#cells, old * size)) continue;
      } else this.#cells.set(base.#cells.subarray(old * size, (old + 1) * size), at);
      this.#cells[at] = base.id(old);
      this.#count += 1;
    }
    const fresh = known(from.uint(1), MOST + 1 - this.#count);
    this.#fit(this.#count + fresh);
    for (let left = fresh; left > 0; left--) {
      const at = this.#count * size;
      this.#cells[at] = from.uint(2);
      this.#row.readChange(from, this.#cells, at, this.#blank, 0);
      this.#count += 1;
    }
  }
}
