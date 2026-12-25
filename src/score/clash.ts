import { seatOf } from "./band.ts";
import type { Name } from "./band.ts";
import { namesOf } from "./perform.ts";
import type { Parts } from "./perform.ts";

export interface Clash {
  bar: number;
  beat: number;
  between: readonly [string, string];
  beats: number;
}

interface Sounding {
  name: Name;
  from: number;
  to: number;
  pitch: number;
}

const RUB = 0.3;

export function clashes(parts: Parts): Clash[] {
  const all: Sounding[] = namesOf(parts)
    .filter((name) => seatOf(name).span)
    .flatMap((name) =>
      parts[name]!.flatMap((beat) =>
        beat.pitches.map((pitch) => ({ name, from: beat.at, to: beat.at + beat.beats, pitch })),
      ),
    );
  all.sort((a, b) => a.from - b.from);
  const out: Clash[] = [];
  all.forEach((one, at) => {
    for (let next = at + 1; next < all.length && all[next]!.from < one.to; next++) {
      const two = all[next]!;
      const apart = Math.abs(one.pitch - two.pitch) % 12;
      if (one.name === two.name || (apart !== 1 && apart !== 11)) continue;
      const beats = Math.min(one.to, two.to) - two.from;
      const together = two.from - one.from < 0.01 && Math.abs(two.from % 1) < 0.01 && beats > 0.2;
      if (beats < RUB && !together) continue;
      out.push({
        bar: Math.floor(two.from / 4) + 1,
        beat: (two.from % 4) + 1,
        between: [`${one.name}:${one.pitch}`, `${two.name}:${two.pitch}`],
        beats,
      });
    }
  });
  return out;
}

export function strays(parts: Parts): string[] {
  return namesOf(parts).flatMap((name) => {
    const { span } = seatOf(name);
    if (!span) return [];
    return parts[name]!.flatMap((beat) =>
      beat.pitches
        .filter((pitch) => pitch < span[0] - 2 || pitch > span[1] + 2)
        .map((pitch) => `${name} ${pitch} @${beat.at}`),
    );
  });
}
