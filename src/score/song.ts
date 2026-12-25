import { blank, finish, gainOf, lay, midiOf, samples, tone } from "#/studio/index.ts";
import type { Finish, Pace, Struck, Wave } from "#/studio/index.ts";
import { dismiss, seatOf } from "./band.ts";
import type { Name } from "./band.ts";
import { blend, METER, namesOf, perform } from "./perform.ts";
import type { Cell } from "./perform.ts";

export interface Stretch {
  name: string;
  at: number;
  bpm: number;
  cell: Cell;
  until?: number;
  tail?: number;
  db?: number;
}

const CHOKE = 0.05;

function choked(wave: Wave, from: number, until: number): Wave {
  const end = samples(until - from);
  const soft = samples(CHOKE);
  for (const data of wave)
    for (let at = Math.max(0, end - soft); at < data.length; at++)
      data[at]! *= Math.max(0, (end - at) / soft) ** 2;
  return wave;
}

export function lengthIn(stretch: Stretch): number {
  return (stretch.cell.bars * METER * 60) / stretch.bpm;
}

const LEAD = 0.2;

export function sung(stretches: readonly Stretch[], secs: number, plan: Finish): Wave {
  dismiss();
  const out = blank(samples(secs));
  for (const stretch of stretches) {
    const { waves } = perform(stretch.cell, stretch.bpm, LEAD, stretch.tail ?? 1.6);
    const wave = blend(waves);
    if (stretch.until !== undefined) choked(wave, stretch.at - LEAD, stretch.until);
    lay(out, wave, samples(stretch.at - LEAD), gainOf(stretch.db ?? 0));
  }
  return finish(tone(out, [{ kind: "high", hz: 28 }]), plan);
}

export function midi(stretches: readonly Stretch[]): Buffer {
  const parts = new Map<Name, Struck[]>();
  const paces: Pace[] = [];
  let from = 0;
  let last = 0;
  let bpm = stretches[0]?.bpm ?? 120;
  for (const stretch of stretches) {
    const at = from + ((stretch.at - last) * bpm) / 60;
    [from, last, bpm] = [at, stretch.at, stretch.bpm];
    paces.push({ at, bpm });
    for (const name of namesOf(stretch.cell.parts))
      for (const beat of stretch.cell.parts[name]!)
        for (const pitch of beat.pitches) {
          const struck = parts.get(name) ?? [];
          parts.set(name, struck);
          const key = seatOf(name).span ? pitch : 60 + pitch;
          struck.push({ at: at + beat.at, beats: beat.beats, pitch: key, force: beat.force });
        }
  }
  return midiOf(
    [...parts].map(([name, struck]) => ({ name, struck, drums: !seatOf(name).span })),
    paces,
  );
}

export interface Marks {
  beats: number[];
  bars: number[];
  sections: { name: string; from: number; to: number; bpm: number }[];
}

const tidy = (value: number) => Math.round(value * 10_000) / 10_000;

export function marksOf(stretches: readonly Stretch[], secs: number): Marks {
  const out: Marks = { beats: [], bars: [], sections: [] };
  stretches.forEach((stretch, turn) => {
    const { name, at, bpm } = stretch;
    const to = stretches[turn + 1]?.at ?? secs;
    out.sections.push({ name, from: tidy(at), to: tidy(to), bpm });
    const count = Math.round(((Math.min(to, at + lengthIn(stretch)) - at) * bpm) / 60);
    for (let beat = 0; beat < count; beat++) {
      const when = tidy(at + (beat * 60) / bpm);
      out.beats.push(when);
      if (beat % METER === 0) out.bars.push(when);
    }
  });
  return out;
}
