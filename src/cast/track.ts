import { clamp, ease, mix } from "#/math.ts";

export type Pace = "soft" | "in" | "out" | "snap" | "even";
export type Key = readonly [at: number, value: number, pace?: Pace];

const PACES: Record<Pace, (share: number) => number> = {
  soft: ease,
  in: (s) => s * s * s,
  out: (s) => 1 - (1 - s) ** 3,
  snap: (s) => 1 - (1 - s) ** 6,
  even: (s) => s,
};

export function track(at: number, keys: readonly Key[]): number {
  const next = keys.findIndex(([when]) => when > at);
  if (next === 0) return keys[0]![1];
  if (next < 0) return keys.at(-1)![1];
  const [from, was] = keys[next - 1]!;
  const [to, now, pace = "soft"] = keys[next]!;
  return mix(was, now, PACES[pace](clamp((at - from) / (to - from), 0, 1)));
}

export function score(text: string): Key[] {
  return text.split(" ").map((note) => {
    const [at, value, pace = "soft"] = note.split(":");
    return [Number(at), Number(value), pace as Pace];
  });
}

export function scores<K extends string>(
  moves: Partial<Record<K, string>>,
): ReadonlyMap<K, readonly Key[]> {
  return new Map(Object.keys(moves).map((name) => [name as K, score(moves[name as K]!)]));
}
