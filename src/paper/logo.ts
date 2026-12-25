import { drawing } from "./signs.ts";

const NAME = "DOMBALDA";
const LETTERS: Record<string, { wide: number; line: string }> = {
  D: {
    wide: 89.3,
    line: "M65.7 -69.2Q76.6 -64.6 81 -56.6Q85.3 -48.5 85.3 -36.8Q85.3 -25.7 80.3 -17.4Q75.3 -9.1 65.3 -4.5Q55.3 0 40.7 0Q31.8 0 22.6 0Q13.4 0 4 -0.1Q4.8 -19.8 4.8 -36.8Q4.8 -54 4 -72.7Q15.9 -73.7 36 -73.7Q54.8 -73.7 65.7 -69.2ZM43.5 -19.9Q52.8 -19.9 55.9 -24.4Q59 -28.9 59 -36.8Q59 -44.4 55.8 -49.1Q52.5 -53.8 43.5 -53.8Q33.8 -53.8 29 -53.2L29 -19.9Z",
  },
  O: {
    wide: 97.1,
    line: "M14.8 -9Q4 -18.9 4 -36.9Q4 -54.7 14.8 -64.7Q25.5 -74.7 48.5 -74.7Q71.6 -74.7 82.4 -64.7Q93.1 -54.7 93.1 -36.9Q93.1 -18.8 82.4 -8.9Q71.7 1 48.5 1Q25.6 1 14.8 -9ZM64.5 -23.7Q69.4 -27.9 69.4 -36.9Q69.4 -45.7 64.5 -50Q59.6 -54.3 48.5 -54.3Q37.5 -54.3 32.6 -50Q27.7 -45.7 27.7 -36.9Q27.7 -28 32.6 -23.7Q37.5 -19.4 48.5 -19.4Q59.6 -19.4 64.5 -23.7Z",
  },
  M: {
    wide: 109.3,
    line: "M97.5 -72.6L105.3 0L79.4 0L77.8 -51.8L67.8 0L41.6 0L31.4 -51.4L29.9 0L4 0L11.8 -72.6L45.8 -72.6L54.5 -25.3L62.1 -72.6Z",
  },
  B: {
    wide: 89.4,
    line: "M85.4 -21.6Q85.4 -14.8 82.3 -10.1Q79.2 -5.3 71.2 -2.7Q63.2 0 49 0L4 0Q4.8 -19.4 4.8 -36.3Q4.8 -53.2 4 -72.6L27.5 -72.6L27.5 -72.5L48.8 -72.5Q61.2 -72.5 68.4 -70.5Q75.5 -68.4 78.5 -64.5Q81.4 -60.6 81.4 -54.6Q81.4 -48.5 77.2 -43.8Q72.9 -39 62.6 -36.1Q85.4 -36.1 85.4 -21.6ZM27.5 -54.3L27.5 -45L46.7 -45Q52.9 -45 55.4 -46.1Q57.8 -47.2 57.8 -50.1Q57.8 -52.4 55.2 -53.4Q52.7 -54.3 46.7 -54.3ZM46.7 -18.3Q51.9 -18.3 54.7 -18.8Q57.4 -19.2 58.6 -20.4Q59.8 -21.5 59.8 -23.5Q59.8 -26.1 57 -27.2Q54.1 -28.4 46.7 -28.4L27.5 -28.4L27.5 -18.3Z",
  },
  A: {
    wide: 94.3,
    line: "M67.1 0Q65.2 -5.7 62 -14.3L30.1 -14.3L25.1 0L0 0L28 -72.6L64.8 -72.6L93 0ZM56.3 -29.9Q52.5 -40.4 48.5 -50.9L46.1 -57.4Q42.6 -48.3 35.8 -29.9Z",
  },
  L: {
    wide: 80.4,
    line: "M28.4 -20.2Q57.4 -20.4 76.4 -21.2Q75.1 -16.1 74.8 -11.4Q74.5 -6.7 74.5 0L4 0Q4.8 -19.4 4.8 -36.3Q4.8 -53.2 4 -72.6L28.4 -72.6Z",
  },
};
const MARGIN = 30;
const HIGH = 118;
const BASE = 96;
const CURVE = "M401 118C448 84 452 52 424 26C412 15 402 8 396 0";

function word(): { drawn: string; wide: number } {
  let at = MARGIN;
  let drawn = "";
  for (const letter of NAME) {
    const { wide, line } = LETTERS[letter]!;
    drawn += '<path transform="translate(' + at.toFixed(1) + " " + BASE + ')" d="' + line + '"/>';
    at += wide;
  }
  return { drawn, wide: Math.ceil(at + MARGIN) };
}

export function logo(name = ""): SVGSVGElement {
  const { drawn, wide } = word();
  return drawing(
    ["0 0", wide, HIGH].join(" "),
    "logo " + name,
    '<clipPath id="logo-cut"><path d="' +
      CURVE +
      "H" +
      wide +
      "V" +
      HIGH +
      'Z"/></clipPath><path class="logo-cloth" d="M0 0H' +
      wide +
      "V" +
      HIGH +
      'H0Z"/><g class="logo-word">' +
      drawn +
      '</g><g clip-path="url(#logo-cut)"><path class="logo-cloth logo-over" d="M0 0H' +
      wide +
      "V" +
      HIGH +
      'H0Z"/><g class="logo-word logo-over">' +
      drawn +
      "</g></g>",
  );
}
