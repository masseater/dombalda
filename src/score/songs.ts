import { again, cell, raised, slice, whole } from "./cell.ts";
import { comp, oom } from "./harmony.ts";
import { beats, brawl, even, pourOurs, pressed, push, ready } from "./match.ts";
import { folded, hasten, hits, later, louder } from "./notation.ts";
import type { Cell } from "./perform.ts";
import type { Stretch } from "./song.ts";
import { eighths, quarters, sixteenths } from "./themes.ts";

const NIGHT = "D | D | G | D | Em | A | D | A | D | D | G | D | Em | A | D | D";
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

const twice = (name: keyof typeof beats) => again(beats[name].parts, 4, 2);

interface Turn {
  name: string;
  cell: Cell;
  bpm?: number;
  db?: number;
}

function inTurn(turns: readonly Turn[], from = 0): Stretch[] {
  let at = from;
  return turns.map(({ name, cell: played, bpm = 160, db = 0 }) => {
    const stretch = { name, at, bpm, cell: played, db };
    at += (played.bars * 4 * 60) / bpm;
    return stretch;
  });
}

const UP = 2;

export const potBattle: Stretch[] = inTurn([
  { name: "開店", cell: ready },
  { name: "様子見", cell: cell(8, whole(even[0]!).parts, twice("kitchen")), db: 1.5 },
  { name: "様子見2", cell: cell(8, whole(even[2]!).parts, twice("kitchenFull")), db: 1 },
  { name: "ギャロップ", cell: cell(8, whole(push[0]!).parts, twice("galop")) },
  { name: "ギャロップ2", cell: cell(8, whole(push[1]!).parts, twice("galopFull")), db: -1.5 },
  { name: "いたずら", cell: cell(8, whole(push[2]!).parts, twice("galop")) },
  { name: "陣太鼓", cell: cell(8, whole(pressed[0]!).parts, twice("camp")), db: -0.5 },
  { name: "陣太鼓2", cell: cell(8, whole(pressed[2]!).parts, twice("campFull")), db: -1.5 },
  {
    name: "乱戦",
    cell: cell(8, whole(brawl[0]!).parts, twice("festival"), twice("galopFull")),
    db: -2,
  },
  {
    name: "乱戦2",
    cell: cell(4, slice(whole(brawl[1]!).parts, 0, 4), beats.festival.parts, beats.galopFull.parts),
    db: -2,
  },
  { name: "おたま", cell: whole(pourOurs), db: -1 },
  { name: "ギャロップ3", cell: cell(8, whole(push[3]!).parts, twice("galopFull")), db: -2 },
]);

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

const banquet = (turn: number) => raised(whole(push[turn]!).parts, UP);

export const shime: Stretch[] = inTurn([
  { name: "シメの鐘", cell: bell },
  { name: "シメ", bpm: 180, cell: cell(8, banquet(3), twice("galopFull"), twice("festival")) },
  { name: "シメ2", bpm: 180, cell: cell(8, banquet(2), twice("galopFull")), db: 1 },
  {
    name: "土俵ぎわ",
    bpm: 180,
    cell: cell(8, raised(whole(pressed[1]!).parts, UP), twice("campFull")),
  },
  { name: "シメ3", bpm: 180, cell: cell(8, banquet(1), twice("galopFull"), twice("festival")) },
  {
    name: "シメ4",
    bpm: 180,
    cell: cell(8, banquet(3), twice("galopFull"), twice("festival")),
    db: 0.5,
  },
  {
    name: "食べおわり",
    bpm: 180,
    cell: {
      bars: 1,
      parts: {
        odaiko: hits("X... X.X. X... ...."),
        crash: hits(".... .... X... ...."),
        trumpetLong: raised({ trumpetLong: quarters("F#4 A4 D5 -", 0.9) }, UP).trumpetLong!,
        boneLong: raised({ boneLong: quarters("D3 F#3 A3 -", 0.85) }, UP).boneLong!,
        tuba: raised({ tuba: quarters("D2 D2 D2 -", 0.85) }, UP).tuba!,
      },
    },
  },
]);

export const showcase: Stretch[] = inTurn([
  { name: "閉店後", bpm: 120, cell: front },
  { name: "閉店後2", bpm: 120, cell: front },
]);

export const thanks: Stretch[] = inTurn([{ name: "ごちそうさま", cell: win }]);
export const bill: Stretch[] = inTurn([{ name: "お会計", bpm: 104, cell: lose }]);
