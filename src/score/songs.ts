import { cell, slice, whole } from "./cell.ts";
import { comp, oom } from "./harmony.ts";
import { beats, push } from "./match.ts";
import { folded, hasten, hits, later, louder } from "./notation.ts";
import type { Cell } from "./perform.ts";
import { eighths, quarters, sixteenths } from "./themes.ts";

export const NIGHT = "D | D | G | D | Em | A | D | A | D | D | G | D | Em | A | D | D";
const nightLine = `
  F#5 - - - A5 - B5 - | D6 - - - - - . . | B5 - - - A5 - G5 - | F#5 - - - - - . . |
  G5 - - - A5 - B5 - | A5 - - - E5 - - - | F#5 - A5 - F#5 - D5 - | E5 - - - - - . . |
  F#5 - - - A5 - B5 - | D6 - - - - - . . | B5 - - - D6 - E6 - | D6 - - - A5 - - - |
  G5 - B5 - A5 - G5 - | E5 - F#5 - G5 - E5 - | D5 - - - F#5 - A5 - | D6 - - - - - . . |`;

export const front: Cell = {
  bars: 16,
  parts: {
    recorder: folded(eighths(nightLine, 0.7), 74, 93),
    chimes: comp(NIGHT, "..x...x.", { low: 71, force: 0.45, beats: 0.9 }),
    marimba: oom(NIGHT, 45, 0.55, 0.6),
    cellosPluck: oom(NIGHT, 38, 0.62, 0.8).filter((beat) => beat.at % 2 === 0),
    violinsPluck: comp(NIGHT, "...x...x", { low: 62, notes: 2, force: 0.5 }),
    bowl: sixteenths(
      `
      . . . . . . . . . . . . . . . . | . . . . . . . . F#6 . A6 B6 D7 . . . |
      . . . . . . . . . . . . . . . . | . . . . . . . . . . . . A6 . D7 . |
      . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |
      . . . . . . . . . . . . . . . . | . . . . . . . . E6 . A6 . C#7 . . . |
      . . . . . . . . . . . . . . . . | . . . . . . . . F#6 . A6 B6 D7 . . . |
      . . . . . . . . . . . . . . . . | . . . . . . . . . . . . A6 . F#6 . |
      . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |
      . . . . . . . . . . . . . . . . | . . . . . . . . F#6 . A6 B6 D7 . . . |`,
      0.6,
    ),
    tick: hits("x... o... x... o..o | ".repeat(16)),
    sticks: hits(".... .... .... .... | .... .... .... ..oo | ".repeat(8)),
    plate: hits(
      ".... .... .... .... | .... .... .... .... | .... .... .... .... | .... x... .... .... | ".repeat(
        4,
      ),
    ),
  },
};

export const win: Cell = cell(
  6,
  slice(whole(push[3]!).parts, 4, 8),
  slice(beats.galopFull.parts, 0, 3),
  {
    crash: hits(
      ".... .... .... .... | .... .... .... .... | .... .... .... .... | X... .... .... .... | .... .... .... .... | .... .... .... ....",
    ),
    odaiko: hits(
      "X... .... .... .... | .... .... .... .... | X... .... .... .... | X... X... X... .... | X... X.X. X... .... | .... .... .... ....",
    ),
    clap: hits(
      ".... .... .... .... | .... .... .... .... | .... .... .... .... | X... X... X... .... | X... X.X. X... .... | .... .... .... ....",
    ),
    glock: later(sixteenths("F#6! . A6 B6 D7! - - - . . . . . . . .", 0.75), 16),
    bowl: later(sixteenths("F#6! . A6 B6 D7! . . . . . . . . . . .", 0.85), 16),
    trumpetLong: later(quarters("F#4 A4 D5 - | - - . .", 0.8), 16),
    boneLong: later(quarters("D3 F#3 A3 - | - - . .", 0.75), 16),
    tuba: later(quarters("D2 D2 D2 - | - - . .", 0.8), 16),
    counterBell: [{ at: 20, beats: 4, pitches: [0], force: 0.95 }],
  },
);

export const lose: Cell = {
  bars: 5,
  parts: {
    recorder: eighths(
      "F#5 - - A5 F#5 - - - | F5 - - Ab5 F5 - - - | E5 - G5 - Eb5 - F#5 - | D5 - - - . . . . | . . . . . . . .",
      0.78,
    ),
    bassoon: eighths(
      "D4 - - . D4 - - . | Db4 - - . Db4 - - . | C4 - - . B3 - - . | Bb3 - - - . . . . | . . . . . . . .",
      0.72,
    ),
    tuba: quarters("D2 . A2 . | Db2 . Ab2 . | C2 . B2 . | Bb2 . . . | A2 . D2 .", 0.72),
    boneFall: [
      { at: 13.5, beats: 1.4, pitches: [58], force: 0.85 },
      { at: 15, beats: 1.4, pitches: [57], force: 0.85 },
    ],
    violinsPluck: quarters(
      ". F#4+A4 . F#4+A4 | . F4+Ab4 . F4+Ab4 | . E4+G4 . Eb4+F#4 | . D4+F4 . . | . . . .",
      0.6,
    ),
    tick: hits(
      "x... x... x... x... | x... x... x... x... | x... x... x... x... | x... .... .... .... | .... .... .... ....",
    ),
    register: [{ at: 18, beats: 2, pitches: [0], force: 0.95 }],
    bassDrum: hits(
      "X... .... .... .... | X... .... .... .... | X... .... .... .... | X... .... .... .... | X... .... X... ....",
    ),
  },
};

export const kizami: Cell = {
  bars: 4,
  parts: {
    clapper: hasten(0, 15.4, 2, 0.13).concat({ at: 16, beats: 1, pitches: [0], force: 1.1 }),
    tight: hasten(13.4, 15.6, 0.25, 0.12).map((beat) => ({ ...beat, force: beat.force * 0.45 })),
    gong: [{ at: 0, beats: 8, pitches: [0], force: 0.5 }],
  },
};

export const bell: Cell = {
  bars: 2,
  parts: {
    tubular: [
      { at: 0, beats: 4, pitches: [64], force: 1 },
      { at: 4, beats: 4, pitches: [71], force: 0.9 },
    ],
    gong: hits("X... .... .... .... | .... .... .... ...."),
    odaiko: hits("X... .... .... .... | X... x... X.X. XXXX"),
    snare: louder(hits(".... .... .... .... | xoxo xoxo xxxx xxxx"), 0.9),
  },
};
