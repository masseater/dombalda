import type { Reader, Wide, Writer } from "./bytes.ts";

export interface Codec<T> {
  readonly form: string;
  write(out: Writer, value: T): void;
  read(from: Reader): T;
}

export type TypeOf<C> = C extends Codec<infer T> ? T : never;

export interface Field<T> extends Codec<T> {
  readonly wide: Wide;
  readonly kinds: number;
  pack(value: T): number;
  unpack(code: number): T;
}

export function known(code: number, kinds: number): number {
  if (code >= kinds) throw new RangeError("知らない種類");
  return code;
}

function field<T>(
  form: string,
  wide: Wide,
  kinds: number,
  pack: (value: T) => number,
  unpack: (code: number) => T,
): Field<T> {
  return {
    form,
    wide,
    kinds,
    pack,
    unpack,
    write: (out, value) => {
      out.uint(wide, pack(value));
    },
    read: (from) => unpack(known(from.uint(wide), kinds)),
  };
}

function whole(wide: Wide): Field<number> {
  const most = 256 ** wide - 1;
  return field(
    `whole ${wide}`,
    wide,
    most + 1,
    (value) => (value <= 0 ? 0 : value >= most ? most : Math.round(value)),
    (code) => code,
  );
}

export const u8 = whole(1);
export const u16 = whole(2);
export const u32 = whole(4);

export function fixed(scale: number): Field<number> {
  return field(
    `fixed ${scale}`,
    2,
    65536,
    (value) => {
      const scaled = Math.round(value * scale);
      return (scaled < -32768 ? -32768 : scaled > 32767 ? 32767 : scaled) & 0xffff;
    },
    (code) => ((code << 16) >> 16) / scale,
  );
}

const TURN = Math.PI * 2;

export const turn: Field<number> = field(
  "turn",
  2,
  65536,
  (value) => {
    const share = value / TURN;
    return Math.round((share - Math.floor(share)) * 65536) & 0xffff;
  },
  (code) => {
    const angle = (code / 65536) * TURN;
    return angle > Math.PI ? angle - TURN : angle;
  },
);

export const ratio: Field<number> = field(
  "ratio",
  1,
  256,
  (value) => (value <= 0 ? 0 : value >= 1 ? 255 : Math.max(1, Math.round(value * 255))),
  (code) => code / 255,
);

export const flag: Field<boolean> = field(
  "flag",
  1,
  2,
  (value) => (value ? 1 : 0),
  (code) => code === 1,
);

export function choice<const T extends string | number>(names: readonly T[]): Field<T> {
  const places = new Map(names.map((name, at) => [name, at]));
  return field(
    names.join("|"),
    1,
    names.length,
    (name) => places.get(name)!,
    (code) => names[code]!,
  );
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function trimmed(value: string, most: number): string {
  return Array.from(value).slice(0, most).join("");
}

export function text(most: number): Codec<string> {
  return {
    form: `text ${most}`,
    write(out, value) {
      const bytes = encoder.encode(trimmed(value, most));
      out.uint(1, bytes.length);
      out.bytes(bytes);
    },
    read: (from) => trimmed(decoder.decode(from.bytes(from.uint(1))), most),
  };
}

export function list<T>(item: Codec<T>, most: number): Codec<T[]> {
  return {
    form: `${most}[${item.form}]`,
    write(out, values) {
      const count = Math.min(most, values.length);
      out.uint(1, count);
      for (let at = 0; at < count; at++) item.write(out, values[at]!);
    },
    read(from) {
      const count = known(from.uint(1), most + 1);
      return Array.from({ length: count }, () => item.read(from));
    },
  };
}

type Loose = Record<string, unknown>;
type Shape = Record<string, Codec<never> | Codec<unknown>>;
type Values<S> = { -readonly [K in keyof S]: TypeOf<S[K]> };

export function struct<S extends Shape>(shape: S): Codec<Values<S>> {
  const entries = Object.entries(shape) as [string, Codec<unknown>][];
  return {
    form: `{${entries.map(([name, codec]) => `${name}:${codec.form}`).join()}}`,
    write(out, value) {
      for (const [name, codec] of entries) codec.write(out, (value as Loose)[name]);
    },
    read(from) {
      const value: Loose = {};
      for (const [name, codec] of entries) value[name] = codec.read(from);
      return value as Values<S>;
    },
  };
}

type Tagged<S> = { [K in keyof S]: { kind: K } & TypeOf<S[K]> }[keyof S];

export function union<S extends Shape>(shapes: S): Codec<Tagged<S>> {
  const codecs = Object.values(shapes) as Codec<Loose>[];
  const kinds = choice(Object.keys(shapes));
  return {
    form: `${kinds.form}:${codecs.map((codec) => codec.form).join("|")}`,
    write(out, value) {
      const kind = value.kind as string;
      kinds.write(out, kind);
      codecs[kinds.pack(kind)]!.write(out, value);
    },
    read(from) {
      const kind = kinds.read(from);
      return { kind, ...codecs[kinds.pack(kind)]!.read(from) } as Tagged<S>;
    },
  };
}
