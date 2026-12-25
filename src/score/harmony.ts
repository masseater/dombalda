import { pitchOf } from "./notation.ts";
import type { Beat } from "./notation.ts";

const KINDS: Record<string, readonly number[]> = {
  "": [0, 4, 7],
  m: [0, 3, 7],
  "7": [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  "6": [0, 4, 7, 9],
  sus: [0, 5, 7],
  "5": [0, 7],
  dim: [0, 3, 6],
};

interface Chord {
  root: number;
  bass: number;
  tones: readonly number[];
}

function chordOf(name: string): Chord {
  const found = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(name);
  const kind = found && KINDS[found[2]!];
  if (!found || !kind) throw new Error(`読めない和音 ${name}`);
  const root = pitchOf([found[1], "0"].join(""));
  const bass = found[3] ? pitchOf([found[3], "0"].join("")) : root;
  return { root: root % 12, bass: bass % 12, tones: kind.map((step) => (root + step) % 12) };
}

export function over(tone: number, low: number): number {
  return low + ((((tone - low) % 12) + 12) % 12);
}

interface Spell {
  at: number;
  beats: number;
  chord: Chord;
}

export function spells(text: string, meter = 4): Spell[] {
  return text
    .split("|")
    .map((bar) => bar.trim().split(/\s+/).filter(Boolean))
    .filter((bar) => bar.length > 0)
    .flatMap((bar, count) =>
      bar.map((name, step) => ({
        at: count * meter + (step * meter) / bar.length,
        beats: meter / bar.length,
        chord: chordOf(name),
      })),
    );
}

export interface Chug {
  low: number;
  skip?: readonly number[];
  notes?: number;
  force?: number;
  beats?: number;
}

export function comp(text: string, pattern: string, plan: Chug): Beat[] {
  const { low, skip = [], notes = 3, force = 0.62, beats = 0.42 } = plan;
  const steps = pattern.replace(/\s/g, "").split("");
  return spells(text).flatMap(({ at, beats: span, chord }) => {
    const tones = chord.tones.filter((tone) => !skip.includes(tone)).slice(0, notes);
    const pitches = tones.map((tone) => over(tone, low)).sort((a, b) => a - b);
    return steps.flatMap((mark, step) => {
      const when = (step * 4) / steps.length;
      if (mark === "." || when < at % 4 || when >= (at % 4) + span) return [];
      const loud = force * (mark === "X" ? 1.25 : mark === "o" ? 0.75 : 1);
      return [
        {
          at: Math.floor(at / 4) * 4 + when,
          beats: Math.min(beats, span * 0.9),
          pitches,
          force: loud,
        },
      ];
    });
  });
}

export function oom(text: string, low: number, force = 0.78, beats = 0.45): Beat[] {
  return spells(text).flatMap(({ at, beats: span, chord }) =>
    Array.from({ length: Math.round(span) }, (_, step) => {
      const fifth = chord.tones[2] ?? chord.tones[1]!;
      const tone = step % 2 === 0 ? (step === 0 ? chord.bass : chord.root) : fifth;
      return {
        at: at + step,
        beats,
        pitches: [over(tone, low)],
        force: step % 2 === 0 ? force : force * 0.88,
      };
    }),
  );
}
