import { later, moved, within } from "./notation.ts";
import type { Beat } from "./notation.ts";
import { METER } from "./perform.ts";
import type { Cell, Parts } from "./perform.ts";

export interface Stems {
  bars: number;
  low: Parts;
  top: Parts;
}

export function whole({ bars, low, top }: Stems): Cell {
  return { bars, parts: joined([low, top]) };
}

export function joined(all: readonly Parts[]): Parts {
  const out: Record<string, readonly Beat[]> = {};
  for (const parts of all)
    for (const [name, beats] of Object.entries(parts))
      out[name] = [...(out[name] ?? []), ...beats].sort((a, b) => a.at - b.at);
  return out;
}

export function raised(parts: Parts, steps: number): Parts {
  return Object.fromEntries(
    Object.entries(parts).map(([name, beats]) => [
      name,
      beats.every((beat) => beat.pitches[0] === 0) ? beats : moved(beats, steps),
    ]),
  );
}

export function again(parts: Parts, bars: number, times: number): Parts {
  return joined(
    Array.from({ length: times }, (_, turn) =>
      Object.fromEntries(
        Object.entries(parts).map(([name, beats]) => [name, later(beats, turn * bars * METER)]),
      ),
    ),
  );
}

export function slice(parts: Parts, from: number, to: number): Parts {
  return Object.fromEntries(
    Object.entries(parts).map(([name, beats]) => [
      name,
      later(within(beats, from * METER, to * METER), -from * METER),
    ]),
  );
}

export function cell(bars: number, ...parts: Parts[]): Cell {
  return { bars, parts: joined(parts) };
}
