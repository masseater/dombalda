import type { Name } from "./band.ts";
import { again, cell, raised, slice, whole } from "./cell.ts";
import { comp, oom } from "./harmony.ts";
import { beats, brawl, even, lurk, pourOurs, pressed, push, ready } from "./match.ts";
import { folded, hits, later, louder, moved, once, swell, within } from "./notation.ts";
import type { Beat } from "./notation.ts";
import { METER } from "./perform.ts";
import type { Cell, Parts } from "./perform.ts";
import type { Stretch } from "./song.ts";
import { bell, front, kizami, lose, NIGHT, win } from "./songs.ts";
import { eighths, GALOP, quarters, sixteenths } from "./themes.ts";

interface Turn {
  name: string;
  cell: Cell;
  bpm: number;
  db?: number;
}

function inTurn(turns: readonly Turn[]): Stretch[] {
  let at = 0;
  return turns.map(({ name, cell: played, bpm, db = 0 }) => {
    const stretch = { name, at, bpm, cell: played, db };
    at += (played.bars * METER * 60) / bpm;
    return stretch;
  });
}

const twice = (name: keyof typeof beats) => again(beats[name].parts, 4, 2);

function without(parts: Parts, names: readonly Name[]): Parts {
  return Object.fromEntries(
    Object.entries(parts).filter(([name]) => !names.includes(name as Name)),
  );
}

function since(parts: Parts, bar: number): Parts {
  return Object.fromEntries(
    Object.entries(parts).map(([name, played]) => [name, within(played, bar * METER, Infinity)]),
  );
}

const halves = (played: readonly Beat[]) => played.filter(({ at }) => at % 2 === 0);
const clock = (bars: number) => hits("x... o... x... o..o | ".repeat(bars));

const NIGHTLY = 120;

const dusk: Cell = {
  bars: 4,
  parts: {
    doorBell: [once(0, 2, 0.8)],
    tick: clock(4),
    cellosPluck: halves(oom("D | D | G | A", 38, 0.6, 0.8)),
    marimba: later(oom("G | A", 45, 0.5, 0.6), 8),
    bowl: sixteenths(
      `
      . . . . . . . . . . . . . . . . | . . . . . . . . F#6 . A6 B6 D7 . . . |
      . . . . . . . . . . . . . . . . | . . . . . . . . E6 . A6 . C#7 . . . |`,
      0.55,
    ),
  },
};

const reverie: Cell = {
  bars: 8,
  parts: {
    cellosLong: moved(quarters(GALOP.broad, 0.75), -12),
    violinsLong: quarters(
      `
      D5+A5 - - - | D5+F#5 - - - | C#5+E5 - - - | D5+F#5 - C#5+G5 - |
      D5+A5 - - - | D5+B5 - - - | E5+A5 - C#5+G5 - | D5+F#5 - - - |`,
      0.2,
    ),
    marimba: comp(GALOP.chords, "..x...x.", { low: 57, skip: [7], notes: 2, force: 0.45 }),
    cellosPluck: halves(oom(GALOP.chords, 38, 0.55, 0.8)),
    glock: eighths(
      `
      . . . . . . . . | . . . . . . F#6 A6 | . . . . . . . . | . . . . . . A6 E6 |
      . . . . . . . . | . . . . . . B6 D7 | . . . . . . . . | . . . . F#6 A6 D7 . |`,
      0.45,
    ),
    tick: clock(8),
  },
};

const tune = louder(front.parts.recorder!, 1.2);
const under = louder(moved(front.parts.recorder!, -12), 0.6);
const pad = comp(NIGHT, "x.......", { low: 62, notes: 2, force: 0.18, beats: 3.8 });

const lightsOut: Cell = {
  bars: 4,
  parts: {
    recorder: eighths(
      "B5 - - - G5 - - - | E5 - - - C#5 - - - | D5 - - - - - . . | . . . . . . . .",
      0.65,
    ),
    chimes: comp("G | A | D", "..x...x.", { low: 71, force: 0.42, beats: 0.9 }),
    marimba: oom("G | A", 45, 0.5, 0.6),
    cellosPluck: quarters("G2 - - - | A2 - - - | D2+D3 - - - | . . . .", 0.6),
    violinsLong: quarters("D5+B4 - - - | C#5+A4 - - - | D5+A4 - - - | . . . .", 0.18),
    bowl: sixteenths(
      `
      . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |
      . . . . F#6 . A6 B6 D7 . . . . . . . | . . . . . . . . . . . . . . . . |`,
      0.55,
    ),
    tick: hits(
      "x... o... x... o... | x... .... o... .... | x... .... .... .... | .... .... .... ....",
    ),
    lightSwitch: [once(13, 0.25, 0.6)],
  },
};

export const showcase: Stretch[] = inTurn([
  { name: "のれんをしまう", db: 2, bpm: NIGHTLY, cell: dusk },
  {
    name: "閉店後",
    db: 2,
    bpm: NIGHTLY,
    cell: cell(16, without(front.parts, ["recorder", "violinsPluck", "plate", "sticks", "bowl"]), {
      recorder: tune,
    }),
  },
  { name: "昼のにぎわい", db: -1.8, bpm: NIGHTLY, cell: reverie },
  {
    name: "閉店後2",
    db: 2,
    bpm: NIGHTLY,
    cell: cell(16, without(front.parts, ["recorder"]), {
      recorder: tune,
      clarinet: under,
      violinsLong: pad,
    }),
  },
  { name: "消灯", db: 1, bpm: NIGHTLY, cell: lightsOut },
]);

const BRISK = 160;
const theme = eighths(GALOP.line, 0.72);

export const menu: Stretch[] = inTurn([
  {
    name: "まな板",
    db: 4.5,
    bpm: BRISK,
    cell: cell(2, slice(beats.kitchen.parts, 0, 2), { counterBell: [once(0, 2, 0.8)] }),
  },
  { name: "したく", db: 0.7, bpm: BRISK, cell: cell(8, even[0]!.low, twice("kitchen")) },
  {
    name: "ひと皿ずつ",
    bpm: BRISK,
    cell: cell(8, push[0]!.low, twice("kitchen"), {
      xylo: within(theme, 0, 8),
      muted: within(theme, 8, 16),
      recorder: within(theme, 16, 24),
      shamisen: within(theme, 24, 32),
    }),
  },
  { name: "おすすめ", db: 2, bpm: BRISK, cell: cell(8, whole(even[2]!).parts, twice("kitchen")) },
  {
    name: "目うつり",
    db: 0.5,
    bpm: BRISK,
    cell: cell(8, whole(even[1]!).parts, twice("kitchenFull")),
  },
  { name: "これに決めた", bpm: BRISK, cell: cell(8, whole(push[0]!).parts, twice("galop")) },
  { name: "拍子木", db: 2, bpm: BRISK, cell: kizami },
]);

const flourish: Cell = {
  bars: 1,
  parts: {
    odaiko: hits("X... X.X. X... ...."),
    taiko: hits("X... X.X. X... ...."),
    crash: hits(".... .... X... ...."),
    trumpetLong: quarters("F#4 A4 D5 -", 0.9),
    boneLong: quarters("D3 F#3 A3 -", 0.85),
    tuba: quarters("D2 D2 D2 -", 0.85),
  },
};

export const potBattle: Stretch[] = inTurn([
  { name: "開店", db: 1.5, bpm: BRISK, cell: ready },
  {
    name: "様子見",
    db: 2.4,
    bpm: BRISK,
    cell: cell(8, even[0]!.low, since(even[0]!.top, 4), twice("kitchen")),
  },
  {
    name: "様子見2",
    db: 1.5,
    bpm: BRISK,
    cell: cell(8, whole(even[2]!).parts, twice("kitchenFull")),
  },
  { name: "ギャロップ", db: 0.3, bpm: BRISK, cell: cell(8, whole(push[0]!).parts, twice("galop")) },
  {
    name: "ギャロップ2",
    db: -1,
    bpm: BRISK,
    cell: cell(8, whole(push[1]!).parts, twice("galopFull")),
  },
  { name: "いたずら", db: 0.5, bpm: BRISK, cell: cell(8, whole(push[2]!).parts, twice("galop")) },
  { name: "灰汁", db: 1.2, bpm: BRISK, cell: cell(8, whole(lurk[0]!).parts, twice("camp")) },
  { name: "陣太鼓", db: -0.4, bpm: BRISK, cell: cell(8, whole(pressed[0]!).parts, twice("camp")) },
  {
    name: "陣太鼓2",
    db: -0.8,
    bpm: BRISK,
    cell: cell(8, whole(pressed[1]!).parts, twice("campFull")),
  },
  {
    name: "陣太鼓3",
    db: -1.3,
    bpm: BRISK,
    cell: cell(8, whole(pressed[2]!).parts, twice("campFull")),
  },
  {
    name: "乱戦",
    db: -1,
    bpm: BRISK,
    cell: cell(8, whole(brawl[0]!).parts, twice("festival"), twice("galopFull")),
  },
  {
    name: "乱戦2",
    db: -1.3,
    bpm: BRISK,
    cell: cell(8, whole(brawl[1]!).parts, twice("festival"), twice("galopFull")),
  },
  { name: "おたま", bpm: BRISK, cell: whole(pourOurs) },
  {
    name: "ギャロップ3",
    db: -0.9,
    bpm: BRISK,
    cell: cell(8, whole(push[3]!).parts, twice("galopFull")),
  },
  { name: "ひと区切り", db: 1.6, bpm: BRISK, cell: flourish },
]);

const HURRIED = 180;
const UP = 2;
const banquet = (turn: number, up = UP) => raised(whole(push[turn]!).parts, up);

const hayashi: Cell = cell(4, beats.festival.parts, {
  taiko: beats.campFull.parts.taiko,
  odaiko: beats.campFull.parts.odaiko,
  snare: later(swell(hits("xoxo xoxo xxxx xxxx"), 0.5, 1.05), 12),
});

export const shime: Stretch[] = inTurn([
  { name: "シメの鐘", db: 1.2, bpm: BRISK, cell: bell },
  {
    name: "シメ",
    db: -2,
    bpm: HURRIED,
    cell: cell(8, banquet(3), twice("galopFull"), twice("festival")),
  },
  {
    name: "シメ2",
    bpm: HURRIED,
    cell: cell(8, without(banquet(2), ["flute"]), twice("galopFull"), {
      piccolo: banquet(2).flute,
    }),
  },
  {
    name: "土俵ぎわ",
    db: -0.6,
    bpm: HURRIED,
    cell: cell(8, raised(whole(pressed[1]!).parts, UP), twice("campFull")),
  },
  { name: "お囃子", db: 1, bpm: HURRIED, cell: hayashi },
  {
    name: "シメ3",
    db: -0.5,
    bpm: HURRIED,
    cell: cell(8, banquet(1), twice("galopFull"), twice("festival")),
  },
  { name: "追い込み", bpm: HURRIED, cell: { bars: 4, parts: raised(whole(pourOurs).parts, UP) } },
  {
    name: "シメ4",
    db: -0.8,
    bpm: HURRIED,
    cell: cell(8, banquet(3, UP * 2), twice("galopFull"), twice("festival")),
  },
  {
    name: "食べおわり",
    db: 1.8,
    bpm: HURRIED,
    cell: { bars: 1, parts: raised(flourish.parts, UP * 2) },
  },
]);

const STROLL = 126;
const claps = (bars: number) => hits(".... x... .... x... | ".repeat(bars));

const stroll: Cell = {
  bars: 8,
  parts: {
    tuba: oom(GALOP.chords, 36, 0.7),
    marimba: comp(GALOP.chords, ".x.x.x.x", { low: 57, skip: [7], force: 0.55 }),
    clarinet: moved(eighths(GALOP.line, 0.7), -12),
    recorder: folded(eighths(GALOP.line, 0.62), 72, 94),
    bowl: eighths(
      `
      . . . . . . F#6 A6 | . . . . . . . . | . . . . . . . . | . . . . . . A6 E6 |
      . . . . . . F#6 A6 | . . . . . . B6 D7 | . . . . . . . . | . . . . . . . . |`,
      0.6,
    ),
    clap: claps(8),
    tick: hits("..o. ..o. ..o. ..o. | ".repeat(8)),
  },
};

export const thanks: Stretch[] = inTurn([
  { name: "ごちそうさま", db: -0.9, bpm: BRISK, cell: win },
  { name: "帰り道", db: 4.8, bpm: STROLL, cell: stroll },
  {
    name: "帰り道2",
    db: -2.2,
    bpm: STROLL,
    cell: cell(8, whole(push[3]!).parts, twice("galop"), { clap: claps(8) }),
  },
  { name: "またどうぞ", db: 1.5, bpm: STROLL, cell: { bars: 2, parts: slice(win.parts, 4, 6) } },
]);

const LATE = 92;
const SORRY = "Bm | Bm | F#m | Bm F#7";
const HOPE = "D | G | A | D";
const regret = quarters(GALOP.broad, 0.72);

const alone: Cell = {
  bars: 8,
  parts: {
    cellosLong: moved(regret, -12),
    violinsPluck: comp([SORRY, "Bm | Em | F#7 | Bm"].join(" | "), "..x...x.", {
      low: 62,
      notes: 2,
      force: 0.5,
    }),
    cellosPluck: halves(oom([SORRY, "Bm | Em | F#7 | Bm"].join(" | "), 38, 0.6, 0.8)),
    tick: clock(8),
    bowl: eighths(
      `
      . . . . . . . . | . . . . . . F#6 D6 | . . . . . . . . | . . . . . . . . |
      . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . F#6 . D6 . |`,
      0.5,
    ),
  },
};

const hopeful: Cell = {
  bars: 8,
  parts: {
    violinsLong: quarters(GALOP.broad, 0.34),
    recorder: moved(quarters(GALOP.broad, 0.5), 12),
    cellosLong: quarters(
      "D4 - - - | F#4 - - - | C#4 - - - | D4 - C#4 - | F#4 - - - | D4 - - - | C#4 - E4 - | F#4 - - -",
      0.6,
    ),
    hornLong: later(quarters("F#4+A4 - - - | G4+B4 - - - | E4+A4 - - - | F#4+A4 - - -", 0.42), 16),
    violinsPluck: comp([SORRY, HOPE].join(" | "), "..x...x.", {
      low: 62,
      skip: [7],
      notes: 2,
      force: 0.48,
    }),
    cellosPluck: halves(oom([SORRY, HOPE].join(" | "), 38, 0.6, 0.8)),
    marimba: later(comp(HOPE, ".x.x.x.x", { low: 57, skip: [7], notes: 2, force: 0.42 }), 16),
    tick: clock(8),
  },
};

const seeYou: Cell = {
  bars: 2,
  parts: {
    chimes: quarters("D5+F#5+A5 - - - | . . . .", 0.5),
    cellosPluck: quarters("D2+D3 - - - | . . . .", 0.6),
    bowl: sixteenths(
      "F#6 . A6 B6 D7 . . . . . . . . . . . | . . . . . . . . . . . . . . . .",
      0.55,
    ),
    doorBell: [once(4, 2, 0.8)],
  },
};

export const bill: Stretch[] = inTurn([
  { name: "お会計", bpm: 104, cell: lose },
  { name: "財布の中", db: -0.5, bpm: LATE, cell: alone },
  { name: "また来よう", db: -1, bpm: LATE, cell: hopeful },
  { name: "戸を閉める", db: 1.5, bpm: LATE, cell: seeYou },
]);
