import type { Reader, Writer } from "./bytes.ts";

export interface Field<T> {
  write(out: Writer, value: T): void;
  read(from: Reader): T;
  same(a: T, b: T): boolean;
}

export type TypeOf<F> = F extends Field<infer T> ? T : never;

function whole(
  high: number,
  write: (out: Writer, value: number) => void,
  read: (from: Reader) => number,
): Field<number> {
  const pack = (value: number) => (value <= 0 ? 0 : value >= high ? high : Math.round(value));
  return {
    write: (out, value) => {
      write(out, pack(value));
    },
    read,
    same: (a, b) => pack(a) === pack(b),
  };
}

export const u8 = whole(
  0xff,
  (out, value) => {
    out.u8(value);
  },
  (from) => from.u8(),
);

export const u16 = whole(
  0xffff,
  (out, value) => {
    out.u16(value);
  },
  (from) => from.u16(),
);

export const u32 = whole(
  0xffffffff,
  (out, value) => {
    out.u32(value);
  },
  (from) => from.u32(),
);

export function fixed(scale: number): Field<number> {
  const pack = (value: number) => {
    const scaled = Math.round(value * scale);
    return scaled < -32768 ? -32768 : scaled > 32767 ? 32767 : scaled;
  };
  return {
    write: (out, value) => {
      out.i16(pack(value));
    },
    read: (from) => from.i16() / scale,
    same: (a, b) => pack(a) === pack(b),
  };
}

const TURN = Math.PI * 2;
const packTurn = (value: number) => {
  const share = value / TURN;
  return Math.round((share - Math.floor(share)) * 65536) & 0xffff;
};

export const turn: Field<number> = {
  write: (out, value) => {
    out.u16(packTurn(value));
  },
  read: (from) => {
    const angle = (from.u16() / 65536) * TURN;
    return angle > Math.PI ? angle - TURN : angle;
  },
  same: (a, b) => packTurn(a) === packTurn(b),
};

const packRatio = (value: number) =>
  value <= 0 ? 0 : value >= 1 ? 255 : Math.max(1, Math.round(value * 255));

export const ratio: Field<number> = {
  write: (out, value) => {
    out.u8(packRatio(value));
  },
  read: (from) => from.u8() / 255,
  same: (a, b) => packRatio(a) === packRatio(b),
};

export const flag: Field<boolean> = {
  write: (out, value) => {
    out.u8(value ? 1 : 0);
  },
  read: (from) => from.u8() === 1,
  same: (a, b) => a === b,
};

export function choice<const T extends string>(names: readonly T[]): Field<T> {
  const places = new Map(names.map((name, at) => [name, at]));
  return {
    write: (out, value) => {
      out.u8(places.get(value)!);
    },
    read: (from) => {
      const name = names[from.u8()];
      if (name === undefined) throw new RangeError("知らない種類");
      return name;
    },
    same: (a, b) => a === b,
  };
}

export function list<T>(item: Field<T>): Field<T[]> {
  return {
    write: (out, values) => {
      out.u8(values.length);
      for (const value of values) item.write(out, value);
    },
    read: (from) => Array.from({ length: from.u8() }, () => item.read(from)),
    same: (a, b) => a.length === b.length && a.every((value, at) => item.same(value, b[at]!)),
  };
}

type Shape = Record<string, Field<never>>;
type Values<S> = { -readonly [K in keyof S]: TypeOf<S[K]> };

export interface RecordField<T> extends Field<T> {
  writeChange(out: Writer, value: T, base: T): void;
  readChange(from: Reader, base: T): T;
}

export function record<S extends { [K in keyof S]: Field<never> | Field<unknown> }>(
  shape: S,
): RecordField<Values<S>> {
  const names = Object.keys(shape);
  const fields = names.map(
    (name) => (shape as unknown as Shape)[name] as unknown as Field<unknown>,
  );
  const masks = Math.ceil(names.length / 8);
  type Loose = Record<string, unknown>;
  const read = (from: Reader): Loose => {
    const value: Loose = {};
    for (let at = 0; at < names.length; at++) value[names[at]!] = fields[at]!.read(from);
    return value;
  };
  return {
    write(out, value) {
      for (let at = 0; at < names.length; at++)
        fields[at]!.write(out, (value as Loose)[names[at]!]);
    },
    read: (from) => read(from) as Values<S>,
    same: (a, b) =>
      fields.every((field, at) => field.same((a as Loose)[names[at]!], (b as Loose)[names[at]!])),
    writeChange(out, value, base) {
      const changed: number[] = [];
      for (let byte = 0; byte < masks; byte++) {
        let mask = 0;
        for (let bit = 0; bit < 8 && byte * 8 + bit < names.length; bit++) {
          const at = byte * 8 + bit;
          const name = names[at]!;
          if (fields[at]!.same((value as Loose)[name], (base as Loose)[name])) continue;
          mask |= 1 << bit;
          changed.push(at);
        }
        out.u8(mask);
      }
      for (const at of changed) fields[at]!.write(out, (value as Loose)[names[at]!]);
    },
    readChange(from, base) {
      const next: Loose = { ...(base as Loose) };
      const mask = Array.from({ length: masks }, () => from.u8());
      for (let at = 0; at < names.length; at++)
        if (mask[at >> 3]! & (1 << (at & 7))) next[names[at]!] = fields[at]!.read(from);
      return next as Values<S>;
    },
  };
}

type Tagged<S> = { [K in keyof S]: { kind: K } & TypeOf<S[K]> }[keyof S];

export function union<S extends Record<string, RecordField<never> | RecordField<unknown>>>(
  shapes: S,
): Field<Tagged<S>> {
  const names = Object.keys(shapes);
  const fields = names.map(
    (name) => shapes[name] as unknown as RecordField<Record<string, unknown>>,
  );
  const places = new Map(names.map((name, at) => [name, at]));
  return {
    write(out, value) {
      const at = places.get(value.kind as string)!;
      out.u8(at);
      fields[at]!.write(out, value as unknown as Record<string, unknown>);
    },
    read(from) {
      const at = from.u8();
      const field = fields[at];
      if (!field) throw new RangeError("知らない種類");
      return { kind: names[at], ...field.read(from) } as Tagged<S>;
    },
    same: (a, b) => a === b,
  };
}
