import { beats, brawl, pourOurs, pressed, push } from "./match.ts";
import { again, cell, joined, raised, slice, whole } from "./cell.ts";
import { hasten, hits, later, moved, swell, within } from "./notation.ts";
import type { Beat } from "./notation.ts";
import type { Cell, Parts } from "./perform.ts";
import { marksOf } from "./song.ts";
import type { Marks, Stretch } from "./song.ts";
import { eighths, quarters, SIEGE, sixteenths } from "./themes.ts";

const fast = (bars: number) => (bars * 4 * 60) / 180;
const SHIME = 55.5;
const CRISIS = SHIME + fast(8);
const BRINK = CRISIS + fast(4);
const CORE = BRINK + fast(1);
const TITLE = CORE + fast(4) + 0.4;

export const TRAILER_SECS = 84;

const tap = (at: number, pitch = 0, beats = 0.25, force = 1): Beat => ({
  at,
  beats,
  pitches: [pitch],
  force,
});

interface Tube {
  glows: readonly (readonly [on: number, off: number])[];
  key: number;
}

const WAKING: Tube = {
  key: 4,
  glows: [
    [0, 0.07],
    [0.5, 0.57],
    [0.66, 0.73],
    [1, 4],
  ],
};
const DYING: Tube = {
  key: -3,
  glows: [
    [TITLE + 2.25, 82],
    [82.08, 82.3],
    [82.38, 82.7],
    [82.78, 82.86],
  ],
};

function humming({ glows, key }: Tube, start: number, bpm: number): Beat[] {
  const beat = (sec: number) => ((sec - start) * bpm) / 60;
  return glows.map(([on, off]) => tap(beat(on), key, beat(off) - beat(on)));
}

const litUp = humming(WAKING, 0, 120);
const wentOut = humming(DYING, TITLE, 160);
const ends = (beats: readonly Beat[], force: number) =>
  beats.map(({ at, beats: long }) => tap(at + long, 0, 0.25, force));

const siege = eighths(SIEGE.line, 0.85);
const charge = later(within(siege, 0, 16), 8);
const rush = "F#4 A#4 C#5 E5 F#4 A#4 C#5 F#5";

const war: Cell = {
  bars: 7,
  parts: {
    conch: eighths(
      ". . . . . . . . | B3! - - - F#4! - - - | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . .",
      0.8,
    ).concat(eighths("B3! - F#4 - - - - -", 0.8)),
    odaiko: hits(`
      X... .... .... .... | X... .... .... ..x. | X... x... X... x... | X... x... X.x. x... |
      X... x... X... x... | X... x.x. X.x. x.x. | X.X. X.X. XXXX XXXX`),
    taiko: hits(`
      .... .... .... .... | .... .... .... xxxx | X.xx x.xx X.xx x.xx | X.xx x.xx X.xx xxxx |
      X.xx x.xx X.xx x.xx | X.xx xxxx X.xx xxxx | XxXx XxXx XXXX XXXX`),
    tight: hits(`
      .... .... .... .... | .... .... .... .... | x.x. x.x. x.x. x.x. | x.x. x.x. x.x. x.x. |
      xoxo xoxo xoxo xoxo | xoxo xoxo xoxo xoxo | xxxx xxxx xxxx xxxx`),
    gong: hits(`
      .... .... .... .... | .... .... .... .... | X... .... .... .... | .... .... .... .... |
      .... .... .... .... | .... .... .... .... | .... .... .... ....`),
    crash: hits(`
      .... .... .... .... | .... .... .... .... | X... .... .... .... | .... .... .... .... |
      X... .... .... .... | .... .... .... .... | X... .... .... ....`),
    boneLong: moved(charge, -12).concat(later(moved(eighths(rush, 0.85), -12), 24)),
    hornLong: charge.concat(later(eighths(rush, 0.8), 24)),
    trumpetLong: later(within(siege, 8, 16), 8).concat(later(eighths(rush, 0.85), 24)),
    tuba: moved(charge, -12)
      .map((beat): Beat => ({
        ...beat,
        pitches: beat.pitches.map((pitch) => pitch - (pitch > 50 ? 12 : 0)),
      }))
      .concat(later(eighths("F#2! F#2 F#2 F#2 F#2! F#2 F#2 F#2", 0.8), 24)),
    bassBow: later(
      eighths(
        `
        B1! B1 B1 B1 B1! B1 B1 B1 | F#2! F#2 F#2 F#2 F#2! F#2 E2 D2 | G1! G1 G1 G1 G1! G1 G1 G1 |
        F#1! F#1 F#1 . F#1! F#1 F#1 F#1 | F#1! F#1 F#1 F#1 F#1! F#1 F#1 F#1 |`,
        0.7,
      ),
      8,
    ),
    tubeHum: litUp,
    tubeTick: litUp.slice(0, -1).map(({ at }) => tap(at)),
    tubeLit: litUp.slice(-1).map(({ at }) => tap(at)),
    cellosShake: quarters(
      "B2 - - - | B2 - - - | B2 - - - | F#2 - - - | G2 - - - | C#3 - - - | F#2 - - -",
      0.7,
    ),
    violinsShake: quarters(
      ". . . . | F#4 - - - | F#5 - - - | A5 - F#5 - | B5 - D5 - | C#6 - C#5 - | F#5 - C#6 -",
      0.72,
    ),
  },
};

const hush: Cell = {
  bars: 1,
  parts: {
    clapper: [{ at: 0, beats: 1, pitches: [0], force: 1 }],
    counterBell: [{ at: 1.5, beats: 2, pitches: [0], force: 0.9 }],
  },
};

const pickup: Cell = {
  bars: 1,
  parts: {
    bowl: sixteenths("F#6! . A6 B6 D7! . . . . . . . . . . .", 0.85),
    glock: sixteenths("F#6! . A6 B6 D7! - - - . . . . . . . .", 0.7),
    snare: swell(hits(".... .... x.oo xxxx"), 0.7, 1),
    whistle: hits(".... .... X... ...."),
  },
};

const CALLS = [0, 8, 16];
const CALL = 2;
const CALLED = 0.5;
const BREATH = 0.5;

function giving(parts: Parts, calls: readonly number[]): Parts {
  const free = ({ at }: Beat) => !calls.some((call) => at >= call - BREATH && at < call + CALL);
  return Object.fromEntries(
    Object.entries(parts).map(([name, played]) => [name, played.filter(free)]),
  );
}

const parade = cell(
  8,
  giving(joined([whole(push[0]!).parts, again(beats.galop.parts, 4, 2)]), [32]),
);

const { crash: _, ...galop } = beats.galopFull.parts;
const shouts = cell(
  6,
  giving(slice(joined([push[2]!.top, again(galop, 4, 2)]), 0, 6), CALLS),
  slice(push[2]!.low, 0, 6),
  {
    call: CALLS.map((at, turn) => tap(at + CALLED, turn, CALL)),
    odaiko: hits(
      "X... .... .... .... | X... .... .... .... | X... .... .... .... | X... .... .... .... | X... .... .... .... | X... .... .... ....",
    ),
    crash: hits(
      ".... .... .... .... | X... .... .... .... | .... .... .... .... | X... .... .... .... | .... .... .... .... | X... .... .... ....",
    ),
  },
);

const chopsticks: Cell = {
  bars: 2,
  parts: {
    clapper: hasten(0, 5.6, 0.9, 0.12).concat({ at: 6, beats: 1, pitches: [0], force: 1.1 }),
    snare: later(swell(hits(".... .... .... xxxx"), 0.7, 1), 4),
    boneFall: [{ at: 0, beats: 2, pitches: [50], force: 0.8 }],
  },
};

const scrum = cell(
  4,
  slice(whole(brawl[0]!).parts, 0, 4),
  beats.festival.parts,
  beats.galopFull.parts,
);

const ladle = cell(4, whole(pourOurs).parts, {
  clash: hits(
    ".... .... .... .... | .... .... .... .... | ..x. ..x. ..x. ..x. | .... .... .... ....",
  ),
});

const gongs: Cell = {
  bars: 1,
  parts: {
    tubular: [{ at: 0, beats: 4, pitches: [64], force: 1 }],
    gong: hits("X... .... .... ...."),
    odaiko: hits("X... .... .... ...."),
    snare: swell(hits(".... xxxx xxxx xxxx"), 0.35, 1.05),
    violinsShake: quarters(". B4 - -", 0.8),
  },
};

const UP = 2;
const banquet = cell(8, raised(whole(push[3]!).parts, UP), again(beats.galopFull.parts, 4, 2));
const crisis = cell(4, raised(slice(whole(pressed[1]!).parts, 0, 4), UP), beats.campFull.parts, {
  clash: hits(
    "..x. ..x. ..x. ..x. | ..x. ..x. ..x. ..x. | ..x. ..x. ..x. ..x. | ..x. ..x. ..x. ..x.",
  ),
});
const brink: Cell = {
  bars: 1,
  parts: {
    snare: swell(hits("xxxx xxxx xxxx xxxx"), 0.5, 1.1),
    taiko: swell(hits("X.x. X.x. XxXx XXXX"), 0.8, 1.1),
    trumpetLong: moved(eighths("A4! - A4 A4 C#5! - E5! -", 0.85), UP),
    boneLong: moved(eighths("A3! - A3 A3 E4! - A3! -", 0.85), UP),
    violinsShake: moved(quarters("E5 - G5 -", 0.9), UP),
    tuba: moved(quarters("A2! A2 A2 A2", 0.8), UP),
  },
};
const feast = cell(
  4,
  raised(slice(whole(push[3]!).parts, 4, 8), UP),
  slice(beats.galopFull.parts, 0, 3),
  {
    odaiko: hits(
      "X... .... .... .... | X... .... .... .... | X... .... .... .... | X... X... X... ....",
    ),
    crash: hits(
      ".... .... .... .... | .... .... .... .... | .... .... .... .... | X... X... X... ....",
    ),
    gong: hits(
      "X... .... .... .... | .... .... .... .... | .... .... .... .... | .... .... .... ....",
    ),
    snare: later(hits("X... X... X... ...."), 12),
  },
);

const title: Cell = {
  bars: 3,
  parts: {
    odaiko: hits("X... X.X. X... .... | .... .... .... .... | .... .... .... ...."),
    taiko: hits("X... X.X. X... .... | .... .... .... .... | .... .... .... ...."),
    clapper: hits(".... .... .... .... | X... .... .... .... | .... .... .... ...."),
    bowl: sixteenths(
      ". . . . . . . . . . . . . . . . | G#6! . B6 C#7 E7! . . . . . . . . . . . | . . . . . . . . . . . . . . . .",
      0.85,
    ),
    glock: sixteenths(
      ". . . . . . . . . . . . . . . . | G#6! . B6 C#7 E7! - - - . . . . . . . . | . . . . . . . . . . . . . . . .",
      0.7,
    ),
    counterBell: hits(".... .... .... .... | .... .... X... .... | .... .... .... ...."),
    tubeHum: wentOut,
    tubeTick: ends(wentOut, 0.5),
    lightSwitch: ends(wentOut.slice(-1), 0.8),
  },
};

export const trailer: Stretch[] = [
  { name: "合戦", at: 0, bpm: 120, cell: war, until: 14, db: -1 },
  { name: "箸がつまむ", at: 14, bpm: 60, cell: hush, tail: 2 },
  { name: "看板", at: 16.5, bpm: 160, cell: pickup },
  { name: "具の行進", at: 18, bpm: 160, cell: parade, until: 30, db: 2.5 },
  { name: "三つの掛け声", at: 30, bpm: 160, cell: shouts, until: 39, db: 2 },
  { name: "箸にねらわれる", at: 39, bpm: 160, cell: chopsticks },
  { name: "乱戦", at: 42, bpm: 160, cell: scrum, db: 1 },
  { name: "おたま", at: 48, bpm: 160, cell: ladle, until: 54 },
  { name: "シメの鐘", at: 54, bpm: 160, cell: gongs, tail: 3, db: 1.5 },
  { name: "シメ", at: SHIME, bpm: 180, cell: banquet },
  { name: "土俵ぎわ", at: CRISIS, bpm: 180, cell: crisis },
  { name: "だしの素の前", at: BRINK, bpm: 180, cell: brink },
  { name: "だしの素が崩れる", at: CORE, bpm: 180, cell: feast },
  { name: "題字", at: TITLE, bpm: 160, cell: title, tail: 3, db: 3 },
];

interface Hit {
  at: number;
  kind: string;
  power: number;
}

const HEROES = 8;

function hitsOf(): Hit[] {
  const bar = 1.5;
  const hit = (at: number, kind: string, power: number) => ({
    at: Math.round(at * 10_000) / 10_000,
    kind,
    power,
  });
  return [
    ...WAKING.glows.map(([on]) => hit(on, "lamp", 1)),
    ...DYING.glows.map(([, off]) => hit(off, "dark", 1)),
    hit(0, "taiko", 1),
    hit(4, "charge", 1),
    hit(8, "charge", 0.8),
    hit(12, "rush", 1),
    hit(14, "snap", 1),
    hit(15.5, "bell", 0.8),
    hit(16.5, "title", 1),
    ...Array.from({ length: HEROES }, (_, turn) => hit(18 + turn * bar, "hero", 0.8)),
    hit(30, "shout", 1),
    hit(33, "shout", 1),
    hit(36, "shout", 1),
    ...chopsticks.parts.clapper!.map((beat) => hit(39 + beat.at * 0.375, "clapper", beat.force)),
    hit(42, "brawl", 1),
    hit(45, "brawl", 0.9),
    hit(48, "ladle", 0.8),
    hit(51, "pour", 1),
    hit(54, "shime", 1),
    hit(SHIME, "drop", 1),
    hit(CRISIS, "crisis", 0.9),
    hit(CORE, "core", 1),
    ...[0, 1, 2].map((step) => hit(CORE + fast(3) + step / 3, "stamp", 1)),
    ...[0, 1, 1.5, 2].map((beat) => hit(TITLE + beat * 0.375, "title", 1)),
    hit(TITLE + bar, "clapper", 1),
    hit(TITLE + bar * 1.5, "bell", 1),
  ].sort((a, b) => a.at - b.at);
}

export function cueSheet(): Marks & { bpm: number; secs: number; hits: Hit[] } {
  return { bpm: 160, secs: TRAILER_SECS, ...marksOf(trailer, TRAILER_SECS), hits: hitsOf() };
}
