export interface Beat {
  at: number;
  beats: number;
  pitches: readonly number[];
  force: number;
  grace?: number;
  strokes?: number;
}

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const TOKEN = /^(?:(.+)>)?([^!,'*]+)([!,'*]*)$/;

export function pitchOf(name: string): number {
  const found = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!found) throw new Error(`読めない音名 ${name}`);
  const [, letter, sign, octave] = found;
  const bend = sign === "#" ? 1 : sign === "b" ? -1 : 0;
  return 12 * (Number(octave) + 1) + LETTERS[letter!]! + bend;
}

function barsOf(text: string): string[][] {
  return text
    .split("|")
    .map((bar) => bar.trim().split(/\s+/).filter(Boolean))
    .filter((bar) => bar.length > 0);
}

export function tune(grid: number, text: string, force = 0.75, meter = 4): Beat[] {
  const out: Beat[] = [];
  barsOf(text).forEach((bar, count) => {
    if (bar.length !== grid * meter)
      throw new Error(`${count + 1} 小節目の数が ${bar.length} になっている: ${bar.join(" ")}`);
    bar.forEach((token, step) => {
      const at = count * meter + step / grid;
      const last = out.at(-1);
      if (token === "-" && last) last.beats += 1 / grid;
      if (token === "-" || token === ".") return;
      const [, grace, body, marks] = TOKEN.exec(token)!;
      const loud = force + (marks!.includes("!") ? 0.22 : 0) - (marks!.includes(",") ? 0.22 : 0);
      out.push({
        at,
        beats: (marks!.includes("'") ? 0.5 : 1) / grid,
        pitches: body!.split("+").map(pitchOf),
        force: loud,
        ...(grace ? { grace: pitchOf(grace) } : {}),
        ...(marks!.includes("*") ? { strokes: 8 } : {}),
      });
    });
  });
  return out;
}

const WEIGHTS: Record<string, number> = { X: 1, x: 0.78, o: 0.56, "-": 0.34 };

export function hits(text: string, grid = 4, meter = 4): Beat[] {
  return text
    .split("|")
    .map((bar) => bar.replace(/\s/g, ""))
    .filter((bar) => bar.length > 0)
    .flatMap((bar, count) => {
      if (bar.length !== grid * meter)
        throw new Error(`${count + 1} 小節目の数が ${bar.length} になっている: ${bar}`);
      return bar.split("").flatMap((mark, step) => {
        const force = WEIGHTS[mark];
        if (force === undefined) return [];
        return [{ at: count * meter + step / grid, beats: 1 / grid, pitches: [0], force }];
      });
    });
}

export function once(at: number, beats = 0.25, force = 1, pitch = 0): Beat {
  return { at, beats, pitches: [pitch], force };
}

export function later(beats: readonly Beat[], by: number): Beat[] {
  return beats.map((beat) => ({ ...beat, at: beat.at + by }));
}

export function moved(beats: readonly Beat[], steps: number): Beat[] {
  return beats.map((beat) => ({
    ...beat,
    pitches: beat.pitches.map((pitch) => pitch + steps),
    ...(beat.grace === undefined ? {} : { grace: beat.grace + steps }),
  }));
}

export function folded(beats: readonly Beat[], low: number, high: number): Beat[] {
  const fold = (pitch: number) => {
    let kept = pitch;
    while (kept > high) kept -= 12;
    while (kept < low) kept += 12;
    return kept;
  };
  return beats.map((beat) => ({
    ...beat,
    pitches: beat.pitches.map(fold),
    ...(beat.grace === undefined ? {} : { grace: fold(beat.grace) }),
  }));
}

export function louder(beats: readonly Beat[], by: number): Beat[] {
  return beats.map((beat) => ({ ...beat, force: beat.force * by }));
}

export function swell(beats: readonly Beat[], from: number, to: number): Beat[] {
  const start = beats[0]?.at ?? 0;
  const span = Math.max(1e-6, (beats.at(-1)?.at ?? 0) - start);
  return beats.map((beat) => ({
    ...beat,
    force: beat.force * (from + ((to - from) * (beat.at - start)) / span),
  }));
}

export function within(beats: readonly Beat[], from: number, to: number): Beat[] {
  return beats.filter((beat) => beat.at >= from - 1e-6 && beat.at < to - 1e-6);
}

export function hasten(from: number, to: number, first: number, last: number): Beat[] {
  const span = to - from;
  const count = Math.max(2, Math.round((2 * span) / (first + last)));
  const ratio = (last / first) ** (1 / (count - 1));
  const steps = Array.from({ length: count }, (_, step) => ratio ** step);
  const scale = span / steps.reduce((sum, step) => sum + step, 0);
  let at = from;
  return steps.map((step, turn): Beat => {
    const beat = { at, beats: 0.2, pitches: [0], force: 0.55 + (0.4 * turn) / count };
    at += step * scale;
    return beat;
  });
}
