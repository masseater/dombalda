import {
  blank,
  centroid,
  lay,
  lengthOf,
  loudness,
  octaves,
  onsets,
  samples,
} from "#/studio/index.ts";
import type { Wave } from "#/studio/index.ts";
import type { Moment } from "./visit.ts";

interface Span {
  name: string;
  from: number;
  to: number;
}

const SETTLE = 0.25;
const SHORTEST = 1;

function nameOf({ score, phase }: Moment): string {
  const [show = "", family = "", floor = "", , rate = "1"] = score.split("/");
  if (show !== "match") return show;
  if (phase === "ready") return phase;
  const pace = rate === "1" ? "" : "シメ ";
  if (floor === "") return [pace, "見せ場"].join("");
  const wild = /Full|festival/.test(floor);
  return [pace, family, wild ? " 激しい" : " 静か"].join("");
}

function spansOf(moments: readonly Moment[]): Span[] {
  const spans: Span[] = [];
  for (const moment of moments) {
    const name = nameOf(moment);
    const last = spans.at(-1);
    if (last?.name === name) last.to = moment.at;
    else spans.push({ name, from: moment.at, to: moment.at });
  }
  return spans.filter(({ from, to }) => to - from > SHORTEST);
}

function joined(wave: Wave, spans: readonly Span[]): Wave {
  const pieces = spans.map(({ from, to }) =>
    [0, 1].map((side) => wave[side as 0 | 1].subarray(samples(from + SETTLE), samples(to))),
  );
  const out = blank(pieces.reduce((sum, [left]) => sum + left!.length, 0));
  let at = 0;
  for (const [left, right] of pieces) {
    lay(out, [left!, right!], at);
    at += left!.length;
  }
  return out;
}

export interface State {
  name: string;
  secs: number;
  lufs: number;
  centroid: number;
  strikes: number;
  octaves: Record<string, number>;
}

export function statesOf(wave: Wave, moments: readonly Moment[]): State[] {
  const spans = spansOf(moments);
  return [...new Set(spans.map(({ name }) => name))].map((name) => {
    const piece = joined(
      wave,
      spans.filter((span) => span.name === name),
    );
    const secs = lengthOf(piece) / samples(1);
    return {
      name,
      secs: Math.round(secs),
      lufs: Math.round(loudness(piece) * 10) / 10,
      centroid: Math.round(centroid(piece)),
      strikes: Math.round((onsets(piece[0]).length / secs) * 10) / 10,
      octaves: octaves(piece),
    };
  });
}
