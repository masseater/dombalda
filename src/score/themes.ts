import { tune } from "./notation.ts";

export const GALOP = {
  chords: "D | D | A | D A7 | D | G | A | D",
  line: `
    F#5! - A5 B5 D6! - . . | D6! - B5 A5 F#5! - . . | E5! - F#5 A5 B5 - A5 - | F#5 E5 D5 F#5 E5! - . . |
    F#5! - A5 B5 D6! - . . | E6! - D6 B5 D6! - . . | A5! B5 A5 F#5 E5! G5 F#5 E5 | D5! - A4! - D5! - . . |`,
  mallets: `
    F#5! F#5 F#5 F#5 A5 A5 B5 B5 D6! - . . A5 B5 D6 E6 | F#6! D6 D6 D6 B5 B5 A5 A5 F#5! - . . D6 B5 A5 F#5 |
    E5! E5 E5 E5 F#5 F#5 A5 A5 B5! B5 B5 B5 A5 A5 A5 A5 | F#5 F#5 E5 E5 D5 D5 F#5 F#5 E5! - . . A5 B5 C#6 E6 |
    F#5! F#5 F#5 F#5 A5 A5 B5 B5 D6! - . . F#6 E6 D6 B5 | E6! E6 E6 E6 D6 D6 B5 B5 D6! - . . B5 D6 E6 G6 |
    A6! F#6 E6 D6 B5 A5 F#5 E5 E5! F#5 G5 A5 B5 C#6 E6 G6 | F#6! - . . A5! - . . D6! - . . . . . . |`,
  broad:
    "F#5! - - E5 | D5 - A4 - | B4 - C#5 E5 | F#5! - E5 - | F#5! - - E5 | D5 - G5! - | F#5 - E5 C#5 | D5! - - -",
} as const;

export const MISCHIEF = {
  chords: "Bm | Bm F#7 | Bm | E7 A | D | D Bm | Em7 A7 | D",
  line: `
    B5! B5 B5 B5 B5 A#5 B5 C#6 | D6! D6 D6 D6 C#6 B5 A#5 C#6 | B5! B5 B5 B5 B5 A#5 B5 D6 | C#6! B5 A5 G#5 A5! - . . |
    A5! A5 A5 A5 A5 G#5 A5 B5 | D6! D6 D6 D6 B5 A5 F#5 A5 | G5! B5 A5 G5 E5! G5 F#5 E5 | D5! - D5 D5 D5! - . . |`,
  mallets: `
    B5! B5 . B5 B5 B5 . B5 B5! A#5 B5 C#6 D6 C#6 B5 A#5 | D6! D6 . D6 D6 D6 . D6 C#6! B5 A#5 B5 C#6 D6 E6 C#6 |
    B5! B5 . B5 B5 B5 . B5 B5! A#5 B5 C#6 D6 E6 F#6 D6 | C#6! . B5 . A5 . G#5 . A5! - . . E6 C#6 A5 E5 |
    A5! A5 . A5 A5 A5 . A5 A5! G#5 A5 B5 C#6 B5 A5 G#5 | D6! D6 . D6 D6 D6 . D6 B5! . A5 . F#5 . A5 . |
    G5! A5 B5 C#6 D6 E6 F#6 G6 A6! G6 F#6 E6 D6 C#6 B5 A5 | D6! - . . D6 . D6 . D6! - . . . . . . |`,
} as const;

export const SIEGE = {
  chords: "Bm | F#m | G | F# | Bm | Em | Em F#7 | Bm",
  line: `
    F#4! - A4 B4 D5! - - - | C#5! - B4 A4 F#4! - - - | G4! - B4 D5 E5! - D5 - | C#5! - F#4 G4 F#4! - - - |
    F#4! - A4 B4 D5! - - - | E5! - D5 B4 G4! - B4 - | E5! - D5 B4 C#5! - A#4 - | B4! - F#4 - B3! - - - |`,
} as const;

export const SNEAK = {
  chords: "D | D | D | D | G | G | Em7 | A7",
  riff: `
    D3! . D3 F#3 . A3 . B3 | . B3! A3 . F#3 . E3 . | D3! . D3 F#3 . A3 . D4 | . B3! A3 . F#3 E3 D3 . |
    G2! . G2 B2 . D3 . E3 | . E3! D3 . B2 . A2 . | E3! . E3 G3 . B3 . A3 | A2! . A2 C#3 . E3 G3 . |`,
  call: `
    . . . . . . . . | . . F#5 A5 B5 . D6! . | . . . . . . . . | . . D6 B5 A5 . F#5! . |
    . . . . . . . . | . . B4 D5 E5 . G5! . | E5' . G5' . F#5' . E5' . | C#5 . E5 . G5! - - . |`,
} as const;

const PLANES = [
  ["C#5 E5 F#5 A5", "A4", "A"],
  ["D5 F5 G5 Bb5", "Bb4", "Bb"],
  ["D#5 F#5 G#5 B5", "B4", "B"],
  ["E5 G5 A5 C6", "C5", "C"],
] as const;

function planed(order: readonly number[], falling: boolean) {
  const each = (shape: (tones: readonly string[], low: string) => string) =>
    order
      .map((turn) => {
        const [names, low] = PLANES[turn]!;
        const tones = names.split(" ");
        return shape(falling ? tones.toReversed() : tones, low);
      })
      .join(" | ");
  return {
    chords: order.map((turn) => `${PLANES[turn]![2]} | ${PLANES[turn]![2]}`).join(" | "),
    line: each(
      ([a, b, c, d], low) =>
        `${a}! - ${b} ${c} ${d}! - ${c} ${b} | ${a}! ${b} ${c} ${d} . ${low}! ${low} ${low}`,
    ),
    run: each(
      ([a, b, c, d]) =>
        `${a}! ${a} ${b} ${c} ${d}! ${c} ${b} ${a} ${b}! ${b} ${c} ${d} ${c}! ${b} ${a} ${b} |
         ${a}! ${b} ${c} ${d} ${c} ${b} ${a} ${b} ${c}! ${d} ${c} ${b} ${a} ${b} ${c} ${d}`,
    ),
  };
}

export const SCRUM = [planed([0, 1, 2, 3], false), planed([3, 2, 1, 0], true)] as const;

export const BACHI = {
  chords: "Em7 | A7 | D | Bm | G | A | D | D",
  line: `
    E4! E4 G4 B4 . B4 D5 . | C#5! . A4 . E4! . . . | F#4! F#4 A4 B4 . D5 B4 . | F#4! . D4 . B3! . . . |
    G4! G4 B4 D5 . D5 E5 . | E5! . C#5 . A4! . . . | D5! . A4 . B4 A4 F#4 A4 | D4! . D4 D4 D4! . . . |`,
  reply: `
    . . . . . . . . | . . . . . A5' C#6' E6' | . . . . . . . . | . . . . . F#5' B5' D6' |
    . . . . . . . . | . . . . . C#6' E6' A6' | . . . . . . . . | . . . . . A5' B5' D6' |`,
} as const;

export const GALE = `
  F#5! B5 D6 B5 F#5 B5 D6 B5 F#5! D5 B4 D5 F#5 D5 B4 D5 | C#6! A5 F#5 A5 C#6 A5 F#5 A5 C#6! A5 F#5 C#5 F#5 A5 F#5 C#5 |
  D6! B5 G5 B5 D6 B5 G5 B5 D6! B5 G5 D5 G5 B5 G5 D5 | C#6! A#5 F#5 A#5 C#6 A#5 F#5 A#5 C#6! A#5 F#5 C#5 F#5 A#5 F#5 C#5 |
  F#5! B5 D6 B5 F#5 B5 D6 B5 F#5! D5 B4 D5 F#5 D5 B4 D5 | E6! B5 G5 B5 E6 B5 G5 B5 E6! B5 G5 E5 G5 B5 G5 E5 |
  E6! B5 G5 B5 E6 B5 G5 B5 C#6! A#5 F#5 A#5 C#6 A#5 F#5 E5 | B5! F#5 D5 F#5 B5 F#5 D5 F#5 B4! - - - B4! - . . |`;

export const eighths = (text: string, force?: number) => tune(2, text, force);
export const sixteenths = (text: string, force?: number) => tune(4, text, force);
export const quarters = (text: string, force?: number) => tune(1, text, force);
