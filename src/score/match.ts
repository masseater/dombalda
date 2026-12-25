import { comp, oom } from "./harmony.ts";
import { folded, hits, moved, swell } from "./notation.ts";
import { eighths, quarters, sixteenths } from "./themes.ts";
import { BACHI, GALE, GALOP, MISCHIEF, SCRUM, SIEGE, SNEAK } from "./themes.ts";
import type { Stems } from "./cell.ts";
import type { Cell, Parts } from "./perform.ts";

const OFF = ".x.x.x.x";
const [C, D, Fs, G, A, As, B] = [0, 2, 6, 7, 9, 10, 11] as const;

const galopFloor: Parts = {
  tuba: oom(GALOP.chords, 36),
  bass: oom(GALOP.chords, 34, 0.7),
  horn: comp(GALOP.chords, OFF, { low: 57, skip: [G] }),
  violas: comp(GALOP.chords, OFF, { low: 62, skip: [G], force: 0.55 }),
};

export const push: Stems[] = [
  {
    bars: 8,
    low: galopFloor,
    top: {
      xylo: sixteenths(GALOP.mallets),
      clarinet: eighths(GALOP.line, 0.62),
      piccolo: moved(eighths(GALOP.line, 0.6), 12),
      chop: hits(`
        .... .... .... X.xx | .... .... .... .... | .... .... .... .... | .... .... .... X.xx |
        .... .... .... X.xx | .... .... .... .... | .... .... .... .... | .... .... ..xx X...`),
      bowl: sixteenths(`
        . . . . . . . . . . . . . . . . | . . . . . . . . . . . . A6! . F#6 . |
        . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |
        . . . . . . . . . . . . . . . . | . . . . . . . . . . . . B6! . D7 . |
        . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |`),
    },
  },
  {
    bars: 8,
    low: {
      ...galopFloor,
      bone: comp(GALOP.chords, ".x.x.x.x", { low: 50, skip: [G], force: 0.6 }),
    },
    top: {
      trumpet: moved(eighths(GALOP.line, 0.8), -12),
      violins: folded(sixteenths(GALOP.mallets, 0.6), 62, 87),
      hornLong: moved(quarters(GALOP.broad, 0.62), -12),
      piccolo: sixteenths(`
        . . . . . . . . . . . . A6 B6 D7 E7 | F#7! - . . . . . . . . . . D7 B6 A6 F#6 |
        . . . . . . . . . . . . . . . . | . . . . . . . . . . . . A6 B6 C#7 E7 |
        . . . . . . . . . . . . F#7 E7 D7 B6 | . . . . . . . . . . . . B6 D7 E7 G7 |
        . . . . . . . . . . . . . . . . | F#7! - . . A6! - . . D7! - . . . . . . |`),
      lid: hits(`
        .... .... .... .... | .... .... .... X... | .... .... .... .... | .... .... .... .... |
        .... .... .... .... | .... .... .... X... | .... .... .... .... | .... .... X... ....`),
    },
  },
  {
    bars: 8,
    low: {
      tuba: oom(MISCHIEF.chords, 34),
      bass: oom(MISCHIEF.chords, 33, 0.7),
      horn: comp(MISCHIEF.chords, OFF, { low: 57, skip: [B, G, D, A, As] }),
      violasPluck: comp(MISCHIEF.chords, OFF, { low: 64, skip: [B, G, D, A, As], force: 0.6 }),
    },
    top: {
      xylo: sixteenths(MISCHIEF.mallets),
      violins: eighths(MISCHIEF.line, 0.66),
      bassoon: moved(eighths(MISCHIEF.line, 0.62), -24),
      flute: folded(moved(eighths(MISCHIEF.line, 0.55), 12), 80, 97),
      chop: hits(`
        X.xo x.xo X.xo x.xo | X.xo x.xo X... .... | X.xo x.xo X.xo x.xo | X.x. x.x. X... .... |
        X.xo x.xo X.xo x.xo | X.xo x.xo X.x. x.x. | .... .... .... .... | X... X.X. X... ....`),
      slap: hits(`
        .... .... .... .... | .... .... .... .... | .... .... .... .... | .... .... X... .... |
        .... .... .... .... | .... .... .... .... | .... .... .... .... | X... X.X. X... ....`),
    },
  },
  {
    bars: 8,
    low: {
      ...galopFloor,
      bone: comp(GALOP.chords, OFF, { low: 50, skip: [G], force: 0.65 }),
      bassBow: oom(GALOP.chords, 34, 0.7),
    },
    top: {
      xylo: sixteenths(GALOP.mallets),
      trumpet: moved(eighths(GALOP.line, 0.78), -12),
      shamisen: moved(sixteenths(GALOP.mallets, 0.62), -12),
      violinsLong: quarters(GALOP.broad, 0.6),
      hornLong: moved(quarters(GALOP.broad, 0.65), -12),
      piccolo: moved(eighths(GALOP.line, 0.62), 12),
      glock: eighths(`
        . . . . . . F#6 A6 | B6 . . . . . . . | . . . . . . . . | . . . . . . A6 E6 |
        . . . . . . F#6 A6 | B6 . . . . . B6 D7 | . . . . . . . . | D7! . A6! . D7! . . . |`),
    },
  },
];

export const even: Stems[] = [
  {
    bars: 8,
    low: {
      bassoon: eighths(SNEAK.riff, 0.72),
      cellosPluck: eighths(SNEAK.riff, 0.7),
      marimba: moved(eighths(SNEAK.riff, 0.6), 12),
    },
    top: {
      violinsPluck: comp(SNEAK.chords, "...x..x.", { low: 66, skip: [C], force: 0.6 }),
      bowl: moved(eighths(SNEAK.call, 0.62), 12),
      sticks: hits(`
        .o.. .x.. .o.. .xo. | .o.. .x.. .o.. x.xo | .o.. .x.. .o.. .xo. | .o.. .x.. xo.x .... |
        .o.. .x.. .o.. .xo. | .o.. .x.. .o.. x.xo | .o.. .x.. .o.. .xo. | x.x. x.x. xoxo xxxx`),
    },
  },
  {
    bars: 8,
    low: {
      bassoon: eighths(SNEAK.riff, 0.72),
      cellosPluck: eighths(SNEAK.riff, 0.7),
      bass: folded(eighths(SNEAK.riff, 0.6), 31, 57),
    },
    top: {
      oboe: eighths(
        `
        . . . . A4' . D5' . | E5' F#5 - . E5' D5' . . | . . . . A4' . D5' . | B4' A4 - . F#4' A4' . . |
        . . . . B4' . D5' . | E5' G5 - . E5' D5' . . | B4' . E5' . D5' . B4' . | A4 . C#5 . E5! - - . |`,
        0.7,
      ),
      muted: eighths(
        `
        . . . . . . . . | . . . . . . F#4' A4' | B4' A4' . . . . . . | . . . . . . . . |
        . . . . . . . . | . . . . . . B4' D5' | E5' D5' . . . . . . | . . . . . . . . |`,
        0.62,
      ),
      violinsPluck: comp(SNEAK.chords, "..x...x.", { low: 66, skip: [C], force: 0.55 }),
      sticks: hits(`
        xo.x .o.. xo.x .... | xo.x .o.. xo.x ..xo | xo.x .o.. xo.x .... | xo.x .o.. x.x. x... |
        xo.x .o.. xo.x .... | xo.x .o.. xo.x ..xo | xo.x .o.. xo.x .... | x.x. x.x. x.xx x.xx`),
    },
  },
  {
    bars: 8,
    low: {
      bassoon: oom(BACHI.chords, 43, 0.7),
      cellosPluck: oom(BACHI.chords, 36, 0.72),
      marimba: comp(BACHI.chords, OFF, { low: 57, skip: [G], force: 0.6 }),
    },
    top: {
      shamisen: eighths(BACHI.line, 0.8),
      recorder: eighths(BACHI.reply, 0.75),
      ocarina: folded(moved(eighths(BACHI.reply, 0.6), 12), 81, 97),
      sticks: hits(`
        ..o. ..o. ..o. ..o. | ..o. ..o. .... x.x. | ..o. ..o. ..o. ..o. | ..o. ..o. .... x.x. |
        ..o. ..o. ..o. ..o. | ..o. ..o. .... x.x. | ..o. ..o. ..o. ..o. | ..o. ..o. .... xxxx`),
    },
  },
];

const siegeFloor: Parts = {
  bassBow: eighths(
    `
    B1! B1 B1 B1 B1! B1 B1 B1 | F#2! F#2 F#2 F#2 F#2! F#2 E2 D2 | G1! G1 G1 G1 G1! G1 G1 G1 | F#1! F#1 F#1 . F#1! F#1 F#1 F#1 |
    B1! B1 B1 B1 B1! B1 B1 B1 | E2! E2 E2 E2 E2! E2 D2 C#2 | E2! E2 E2 E2 F#1! F#1 F#1 F#1 | B1! B1 B1 B1 B1! B1 B1 B1 |`,
    0.68,
  ),
  cellos: sixteenths(
    `
    B2! B2 F#3 B2 B2 B2 F#3 B2 B2! B2 F#3 B2 B2 B2 F#3 B2 | F#2! F#2 C#3 F#2 F#2 F#2 C#3 F#2 F#2! F#2 C#3 F#2 E3 E3 D3 D3 |
    G2! G2 D3 G2 G2 G2 D3 G2 G2! G2 D3 G2 G2 G2 D3 G2 | F#2! F#2 C#3 F#2 F#2 F#2 C#3 F#2 F#2! F#2 C#3 F#2 F#2 F#2 C#3 F#2 |
    B2! B2 F#3 B2 B2 B2 F#3 B2 B2! B2 F#3 B2 B2 B2 F#3 B2 | E2! E2 B2 E2 E2 E2 B2 E2 E2! E2 B2 E2 D3 D3 C#3 C#3 |
    E2! E2 B2 E2 E2 E2 B2 E2 F#2! F#2 C#3 F#2 F#2 F#2 C#3 F#2 | B2! B2 F#3 B2 B2 B2 F#3 B2 B2! B2 F#3 B2 B2 B2 F#3 B2 |`,
    0.6,
  ),
};

export const pressed: Stems[] = [
  {
    bars: 8,
    low: {
      ...siegeFloor,
      horn: comp(SIEGE.chords, "x..x..x.", { low: 54, skip: [Fs, D, G], force: 0.55 }),
    },
    top: {
      bone: moved(eighths(SIEGE.line, 0.78), -12),
      shamisen: eighths(SIEGE.line, 0.75).map((beat) => ({
        ...beat,
        ...(beat.beats > 0.9 ? { strokes: 4 } : {}),
      })),
      tuba: folded(moved(eighths(SIEGE.line, 0.6), -24), 34, 60),
    },
  },
  {
    bars: 8,
    low: {
      ...siegeFloor,
      bone: comp(SIEGE.chords, "x..x..x.", { low: 47, skip: [Fs, D, G], force: 0.62 }),
    },
    top: {
      trumpet: eighths(SIEGE.line, 0.72),
      hornLong: moved(eighths(SIEGE.line, 0.7), 0),
      violinsShake: quarters(
        "F#5 - - - | A5 - F#5 - | B5 - G5 - | A#5 - C#6 - | D6 - B5 - | B5 - G5 - | G5 - F#5 - | F#5 - D5 -",
        0.62,
      ),
      shamisen: sixteenths(
        `
        . . . . . . . . . . . . F#5 E5 D5 B4 | . . . . . . . . . . . . C#5 A4 F#4 E4 |
        . . . . . . . . . . . . . . . . | . . . . . . . . . . . . F#5 G5 F#5 C#5 |
        . . . . . . . . . . . . F#5 E5 D5 B4 | . . . . . . . . . . . . . . . . |
        . . . . . . . . . . . . . . . . | . . . . . . . . . . . . F#4 A4 B4 D5 |`,
        0.78,
      ),
    },
  },
  {
    bars: 8,
    low: {
      ...siegeFloor,
      boneLong: comp(SIEGE.chords, "X.......", {
        low: 47,
        skip: [Fs, D, G],
        force: 0.6,
        beats: 3.4,
      }),
    },
    top: {
      hornLong: eighths(SIEGE.line, 0.8),
      cellosLong: moved(eighths(SIEGE.line, 0.75), -12),
      shamisen: folded(moved(eighths(SIEGE.line, 0.6), -12), 50, 70).map((beat) => ({
        ...beat,
        strokes: 4,
      })),
      violins: sixteenths(GALE, 0.66),
      piccolo: folded(sixteenths(GALE, 0.5), 80, 99),
    },
  },
];

const scrum = ({ chords, line, run }: (typeof SCRUM)[number]): Stems => ({
  bars: 8,
  low: {
    bassBow: comp(chords, "Xxxxxxxx", { low: 33, notes: 1, force: 0.7 }),
    tuba: comp(chords, "X..x..x.", { low: 34, notes: 1, force: 0.8, beats: 0.6 }),
    bone: comp(chords, "X..x..x.", { low: 50, force: 0.72 }),
    horn: comp(chords, "X..x..x.", { low: 57, force: 0.62 }),
  },
  top: {
    trumpet: eighths(line, 0.78),
    violins: sixteenths(run, 0.66),
    clash: hits(`
      X... .... .... .... | .... .... .... .... | X... .... .... .... | .... .... .... .... |
      X... .... .... .... | .... .... .... .... | X... .... .... .... | .... .... X.X. X.X.`),
  },
});

export const brawl: Stems[] = SCRUM.map((plan, turn) => {
  const base = scrum(plan);
  const color: Parts =
    turn === 0
      ? { xylo: moved(sixteenths(plan.run, 0.66), 12), piccolo: moved(eighths(plan.line, 0.6), 12) }
      : {
          shamisen: sixteenths(plan.run, 0.75),
          muted: eighths(plan.line, 0.7),
          flute: moved(eighths(plan.line, 0.6), 12),
        };
  return { ...base, top: { ...base.top, ...color } };
});

export const lurk: Stems[] = [
  {
    bars: 8,
    low: {
      tuba: quarters(
        "D2! - - - | Eb2 - D2 - | D2! - - - | Ab2 - G2 - | D2! - - - | Eb2 - F2 - | Gb2! - F2 - | Eb2 - E2 -",
        0.75,
      ),
      bassBow: eighths(
        `
        D2! . D2 . D2 . D2 . | Eb2 . Eb2 . D2 . D2 . | D2! . D2 . D2 . D2 . | Ab1 . Ab1 . G1 . G1 . |
        D2! . D2 . D2 . D2 . | Eb2 . Eb2 . F2 . F2 . | Gb2! . Gb2 . F2 . F2 . | Eb2 . Eb2 . E2 . E2 . |`,
        0.62,
      ),
      gong: hits(
        "o... .... .... .... | .... .... .... .... | .... .... .... .... | .... .... .... .... | o... .... .... .... | .... .... .... .... | .... .... .... .... | .... .... .... ....",
      ),
    },
    top: {
      bassoon: eighths(
        `
        . . A3 . Ab3 . A3 . | Bb3' . . . . . . . | . . A3 . Ab3 . A3 . | . . C4' . B3' . . . |
        . . A3 . Ab3 . A3 . | Bb3' . . . C4' . . . | Db4' . . . C4' . . . | Bb3' . Bb3' . B3' . B3' . |`,
        0.75,
      ),
      cellosShake: quarters(
        "D3 - - - | . . . . | D3 - - - | Ab2 - G2 - | D3 - - - | Bb2 - C3 - | Db3 - C3 - | Bb2 - B2 -",
        0.6,
      ),
      vibraslap: hits(
        ".... .... .... .... | .... .... x... .... | .... .... .... .... | .... .... .... .... | .... .... .... .... | .... .... x... .... | .... .... .... .... | .... .... .... ....",
      ),
    },
  },
];

export const pourOurs: Stems = {
  bars: 4,
  low: {
    tuba: oom("D | G A | D | D", 36, 0.85),
    bass: oom("D | G A | D | D", 34, 0.75),
    bone: comp("D | G A | D | D", "X..x..x.", { low: 50, force: 0.72 }),
    odaiko: hits(
      "X... .... X... .... | X... .... X.X. X.X. | X... .... X... .... | X... X.X. X... ....",
    ),
  },
  top: {
    trumpet: sixteenths(
      `
      F#4! - - - A4 A4 A4 - B4 - - - A4 - - - | B4! - - - D5 D5 D5 - C#5 - - - E5 - - - |
      F#5! - - - A5 A5 A5 - F#5! - - - A5! - - - | D5! - - - D5 - D5 - D5! - - - . . . . |`,
      0.82,
    ),
    hornLong: quarters("F#4 - A4 - | B4 - C#5 - | D5! - - - | F#4! - - -", 0.7),
    piccolo: sixteenths(
      `
      . . . . . . . . . . . . . . . . | . . . . . . . . A6 B6 C#7 D7 E7 F#7 G7 A7 |
      A7! - A7 F#7 A7 F#7 D7 A6 F#7! D7 A6 F#6 A6 B6 D7 F#7 | D7! - . . D7 . D7 . D7! - . . . . . . |`,
      0.66,
    ),
    crash: hits(
      ".... .... .... .... | .... .... .... .... | X... .... .... .... | .... .... .... ....",
    ),
    snare: hits(
      "x.oo x.oo x.oo x.oo | xoxo xoxo xxxx xxxx | X... .... .... .... | X... X.X. X... ....",
    ),
  },
};

export const pourTheirs: Stems = {
  bars: 4,
  low: {
    tuba: oom("Bm | G F#7 | Bm | Bm", 34, 0.85),
    bass: oom("Bm | G F#7 | Bm | Bm", 33, 0.75),
    bone: comp("Bm | G F#7 | Bm | Bm", "X..x..x.", { low: 47, force: 0.75 }),
    odaiko: hits(
      "X... .... X... .... | X... .... X.X. X.X. | X... .... X... .... | X... X.X. X... ....",
    ),
  },
  top: {
    trumpet: sixteenths(
      `
      F#4! - - - A4 A4 A4 - B4 - - - A4 - - - | B4! - - - D5 D5 D5 - C#5 - - - A#4 - - - |
      B4! - - - D5 D5 D5 - B4! - - - F#5! - - - | B4! - - - B4 - B4 - B4! - - - . . . . |`,
      0.82,
    ),
    hornLong: quarters("F#4 - D4 - | G4 - F#4 - | B4! - - - | F#4! - - -", 0.7),
    violinsShake: quarters("F#5 - - - | G5 - A#5 - | B5! - - - | B5 - - -", 0.7),
    crash: hits(
      ".... .... .... .... | .... .... .... .... | X... .... .... .... | .... .... .... ....",
    ),
    snare: hits(
      "x.oo x.oo x.oo x.oo | xoxo xoxo xxxx xxxx | X... .... .... .... | X... X.X. X... ....",
    ),
  },
};

export const beats = {
  kitchen: {
    bars: 4,
    parts: {
      chop: hits(
        "x..o ..x. .o.. x.o. | x..o ..x. .o.. x.xo | x..o ..x. .o.. x.o. | x..o ..x. x.xo x.xx",
      ),
      tick: hits(
        "..o. ..o. ..o. ..o. | ..o. ..o. ..o. ..o. | ..o. ..o. ..o. ..o. | ..o. ..o. ..o. ..o.",
      ),
      bassDrum: hits(
        "x... .... o... .... | x... .... o... .... | x... .... o... .... | x... .... o... ....",
      ),
    },
  },
  kitchenFull: {
    bars: 4,
    parts: {
      chop: hits(
        "X.xo x.xo X.xo x.xo | X.xo x.xo X.xo xxxo | X.xo x.xo X.xo x.xo | X.xo x.xo xxxo xxxx",
      ),
      tick: hits(
        "..xo ..xo ..xo ..xo | ..xo ..xo ..xo ..xo | ..xo ..xo ..xo ..xo | ..xo ..xo ..xo ..xo",
      ),
      plate: hits(
        ".... x... .... x... | .... x... .... x... | .... x... .... x... | .... x... .... x.x.",
      ),
      bassDrum: hits(
        "X... ..o. x... .... | X... ..o. x... .... | X... ..o. x... .... | X... ..o. x... x...",
      ),
      tight: hits(
        "..o. ..o. ..o. ..oo | ..o. ..o. ..o. ..oo | ..o. ..o. ..o. ..oo | ..o. ..o. ..o. oxxx",
      ),
    },
  },
  galop: {
    bars: 4,
    parts: {
      snare: hits(
        "x.oo x.oo x.oo x.oo | x.oo x.oo x.oo xoox | x.oo x.oo x.oo x.oo | x.oo x.oo xoxo xxxx",
      ),
      bassDrum: hits(
        "X... x... X... x... | X... x... X... x... | X... x... X... x... | X... x... X... x...",
      ),
      clash: hits(
        "..x. ..x. ..x. ..x. | ..x. ..x. ..x. ..x. | ..x. ..x. ..x. ..x. | ..x. ..x. ..x. ....",
      ),
      triangle: hits(
        ".... x... .... x... | .... x... .... x... | .... x... .... x... | .... x... .... x...",
      ),
    },
  },
  galopFull: {
    bars: 4,
    parts: {
      snare: hits(
        "X.xx x.xx X.xx x.xx | X.xx x.xx X.xx xxxx | X.xx x.xx X.xx x.xx | X.xx x.xx Xxxx XxXx",
      ),
      bassDrum: hits(
        "X... X... X... X... | X... X... X... X... | X... X... X... X... | X... X... X... X.X.",
      ),
      clash: hits(
        "..x. ..x. ..x. ..x. | ..x. ..x. ..x. ..x. | ..x. ..x. ..x. ..x. | ..x. ..x. ..x. ..x.",
      ),
      crash: hits(
        "X... .... .... .... | .... .... .... .... | .... .... .... .... | .... .... .... ....",
      ),
      taiko: hits(
        "X..x ..x. X..x ..x. | X..x ..x. X.x. x.xx | X..x ..x. X..x ..x. | X..x ..x. X.xx X.xx",
      ),
      tambourine: hits(
        "..x. ..x. ..x. ..x. | ..x. ..x. ..x. ..x. | ..x. ..x. ..x. ..x. | ..x. ..x. ..x. ..xx",
      ),
    },
  },
  camp: {
    bars: 4,
    parts: {
      taiko: hits(
        "X... x.x. X... x.x. | X... x.x. x.xx x.x. | X... x.x. X... x.x. | X... x.x. xxx. xxxx",
      ),
      rim: hits(
        "..o. .... ..o. .... | ..o. .... .... .... | ..o. .... ..o. .... | ..o. .... .... ....",
      ),
      odaiko: hits(
        "X... .... .... .... | X... .... .... .... | X... .... .... .... | X... .... .... ....",
      ),
    },
  },
  campFull: {
    bars: 4,
    parts: {
      taiko: hits(
        "X.xx X.xx X.xx X.xx | X.xx X.xx XxxX xxXx | X.xx X.xx X.xx X.xx | X.xx X.xx XxXx XXXX",
      ),
      tight: hits(
        "x.xx x.xx x.xx x.xx | x.xx x.xx x.xx x.xx | x.xx x.xx x.xx x.xx | x.xx x.xx xxxx xxxx",
      ),
      rim: hits(
        ".... x... .... x... | .... x... .... x.x. | .... x... .... x... | .... x... .... x.xx",
      ),
      odaiko: hits(
        "X... .... x... .... | X... .... x... x... | X... .... x... .... | X... .... x... x.x.",
      ),
      clash: hits(
        ".... .... .... .... | .... .... .... x... | .... .... .... .... | .... .... .... x...",
      ),
    },
  },
  festival: {
    bars: 4,
    parts: {
      kane: hits(
        "X.xo x.xo X.xo x.xo | X.xo x.xo X.xo x.xo | X.xo x.xo X.xo x.xo | X.xo x.xo XxXx XxXx",
      ),
      tight: hits(
        "xoxo xoxo xoxo xoxo | xoxo xoxo xoxo xxxx | xoxo xoxo xoxo xoxo | xoxo xoxo xxxx xxxx",
      ),
      clap: hits(
        ".... x... .... x... | .... x... .... x... | .... x... .... x... | .... x... .... x.x.",
      ),
      whistle: hits(
        "x... .... .... .... | .... .... .... .... | x.x. x... .... .... | .... .... .... ....",
      ),
    },
  },
  warm: {
    bars: 4,
    parts: {
      tick: hits(
        "x.o. x.o. x.o. x.oo | x.o. x.o. x.o. xooo | x.o. x.o. x.o. x.oo | x.o. x.o. x.oo xooo",
      ),
    },
  },
  prime: {
    bars: 4,
    parts: {
      tick: hits(
        "xoxo xoxo xoxo xoxo | xoxo xoxo xoxo xxxx | xoxo xoxo xoxo xoxo | xoxo xoxo xoxo xxxx",
      ),
      lid: hits(
        "x... ..o. .... x... | .... x... ..o. .... | x... ..o. .... x... | .... x... x.x. x...",
      ),
    },
  },
  over: {
    bars: 4,
    parts: {
      tick: hits(
        "XxXx XxXx XxXx XxXx | XxXx XxXx XxXx XxXx | XxXx XxXx XxXx XxXx | XxXx XxXx XxXx XxXx",
      ),
      lid: hits(
        "X.X. .X.X X.X. .X.X | X.X. .X.X X.X. XXXX | X.X. .X.X X.X. .X.X | X.X. .X.X X.X. XXXX",
      ),
    },
  },
} satisfies Record<string, Cell>;

export const ready: Cell = {
  bars: 2,
  parts: {
    odaiko: hits("X... .... X... .... | X... x... X.X. X..."),
    taiko: hits(".... .... .... .... | X... x... x.x. xxxx"),
    rim: hits(".... .... .... .... | .... .... .... ...."),
    snare: swell(hits(".... .... .... .... | xoxo xoxo xxxx xxxx"), 0.5, 1),
  },
};
