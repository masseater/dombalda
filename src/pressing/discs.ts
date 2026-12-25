import {
  beats,
  bell,
  blend,
  brawl,
  even,
  front,
  kizami,
  lose,
  lurk,
  perform,
  pourOurs,
  pourTheirs,
  pressed,
  push,
  ready,
  win,
} from "#/score/index.ts";
import type { Cell, Parts, Stems } from "#/score/index.ts";
import {
  blank,
  boost,
  each,
  lay,
  lengthOf,
  limit,
  loudness,
  samples,
  tone,
} from "#/studio/index.ts";
import type { Wave } from "#/studio/index.ts";
import { strung, tidy } from "./string.ts";

const LEAD = 0.06;
const TAIL = 0.9;
const PEAK = -2;

interface Lane {
  name: string;
  parts: Parts;
}

interface Track {
  name: string;
  bars: number;
  bpm: number;
  lufs: number;
  tail: number;
  lanes: readonly Lane[];
}

export interface Disc {
  name: string;
  tracks: readonly Track[];
}

const MATCH = 160;

const split = (name: string, stems: Stems, lufs: number): Disc => ({
  name,
  tracks: [
    {
      name,
      bars: stems.bars,
      bpm: MATCH,
      lufs,
      tail: TAIL,
      lanes: [
        { name: "low", parts: stems.low },
        { name: "top", parts: stems.top },
      ],
    },
  ],
});

const solid = (name: string, played: Cell, lufs: number, bpm = MATCH, tail = TAIL): Track => ({
  name,
  bars: played.bars,
  bpm,
  lufs,
  tail,
  lanes: [{ name: "all", parts: played.parts }],
});

const BEATS: Record<keyof typeof beats, number> = {
  kitchen: -25,
  kitchenFull: -22,
  galop: -21,
  galopFull: -19,
  camp: -20,
  campFull: -18.5,
  festival: -23,
  warm: -34,
  prime: -30,
  over: -27,
};

const PUSHES = [-19, -18, -19, -17];
const PRESSES = [-19, -18, -17.5];

export const DISCS: readonly Disc[] = [
  { name: "front", tracks: [solid("front", front, -21, 120, 1.4)] },
  {
    name: "beats",
    tracks: (Object.keys(beats) as (keyof typeof beats)[]).map((name) =>
      solid(name, beats[name], BEATS[name], MATCH, 0.6),
    ),
  },
  {
    name: "calls",
    tracks: [
      solid("ready", ready, -16),
      solid("kizami", kizami, -20, MATCH, 1.4),
      solid("bell", bell, -16, MATCH, 1.6),
    ],
  },
  {
    name: "ends",
    tracks: [solid("win", win, -15, MATCH, 2), solid("lose", lose, -17.5, 104, 1.6)],
  },
  ...even.map((stems, turn) => split(["even", turn].join(""), stems, -21)),
  ...push.map((stems, turn) => split(["push", turn].join(""), stems, PUSHES[turn]!)),
  ...pressed.map((stems, turn) => split(["pressed", turn].join(""), stems, PRESSES[turn]!)),
  ...brawl.map((stems, turn) => split(["brawl", turn].join(""), stems, -17)),
  ...lurk.map((stems, turn) => split(["lurk", turn].join(""), stems, -20)),
  split("ours", pourOurs, -16.5),
  split("theirs", pourTheirs, -16.5),
];

export interface Groove {
  disc: string;
  bars: number;
  bpm: number;
  tail: number;
  lanes: Record<string, number>;
}

export interface Pressed {
  wave: Wave;
  grooves: Record<string, Groove>;
}

function cutTrack(track: Track): Wave[] {
  const lanes = track.lanes.map(({ parts }) =>
    blend(perform({ bars: track.bars, parts }, track.bpm, LEAD, track.tail).waves),
  );
  const whole = blank(lengthOf(lanes[0]!));
  for (const lane of lanes) lay(whole, lane, 0);
  const db = track.lufs - loudness(whole);
  return lanes.map((lane) => {
    tone(lane, [{ kind: "high", hz: 30 }]);
    boost(lane, db);
    limit(lane, PEAK);
    const length = lengthOf(lane);
    const soft = samples(0.25);
    return each(lane, (value, at) => value * Math.min(1, (length - at) / soft));
  });
}

export function pressedDisc(disc: Disc): Pressed {
  const cuts = disc.tracks.map((track) => ({ track, lanes: cutTrack(track) }));
  const { wave, spots } = strung(cuts.flatMap(({ lanes }) => lanes));
  const grooves: Record<string, Groove> = {};
  let turn = 0;
  for (const { track } of cuts) {
    const lanes: Record<string, number> = {};
    for (const { name } of track.lanes) lanes[name] = tidy(spots[turn++]! + LEAD);
    grooves[track.name] = {
      disc: disc.name,
      bars: track.bars,
      bpm: track.bpm,
      tail: track.tail,
      lanes,
    };
  }
  return { wave, grooves };
}
