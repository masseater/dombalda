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
  RATE,
  samples,
  tone,
} from "#/studio/index.ts";
import type { Wave } from "#/studio/index.ts";
const LEAD = 0.06;
const TAIL = 0.9;
const MARK = 0.05;
const START = 0.25;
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

function marked(wave: Wave): void {
  const at = samples(MARK);
  for (const data of wave)
    for (let step = -12; step <= 12; step++)
      data[at + step] = 0.8 * Math.cos((step / 13) * (Math.PI / 2)) ** 2;
}

export function pressedDisc(disc: Disc): Pressed {
  const cuts = disc.tracks.map((track) => ({ track, lanes: cutTrack(track) }));
  const total = cuts.reduce(
    (sum, { lanes }) => sum + lanes.reduce((inner, lane) => inner + lengthOf(lane), 0),
    samples(START),
  );
  const wave = blank(total);
  marked(wave);
  const grooves: Record<string, Groove> = {};
  let at = samples(START);
  for (const { track, lanes } of cuts) {
    const spots: Record<string, number> = {};
    lanes.forEach((lane, turn) => {
      lay(wave, lane, at);
      spots[track.lanes[turn]!.name] = Math.round((at / RATE + LEAD) * 1e5) / 1e5;
      at += lengthOf(lane);
    });
    grooves[track.name] = {
      disc: disc.name,
      bars: track.bars,
      bpm: track.bpm,
      tail: track.tail,
      lanes: spots,
    };
  }
  return { wave, grooves };
}
