import type { Kit } from "#/forge/index.ts";
import type { Label, Mark } from "#/label/index.ts";
import { LONG } from "../container.ts";
import type { Box } from "../container.ts";
import { huesOf } from "./steel.ts";

const SIGNS = "0123456789A?BCDEFGHIJK?LMNOPQRSTU?VWXYZ";

export function numbered(owner: string, serial: number): string {
  const digits = String(serial).padStart(6, "0");
  const signs = Array.from(owner + digits);
  const sum = signs.reduce((all, sign, i) => all + SIGNS.indexOf(sign) * 2 ** i, 0);
  return `${owner} ${digits} ${(sum % 11) % 10}`;
}

type Say = (text: string, x: number, y: number, size: number, more?: Partial<Words>) => Mark;
type Words = Extract<Mark, { text: string }>;

const inked =
  (fill: string): Say =>
  (text, x, y, size, more = {}) => ({ text, at: [x, y], size, fill, ...more });

const LATIN = { letters: "latin", weight: 900 } as const;
const ROUND = { letters: "round", weight: 800 } as const;
const START = { align: "left" } as const;
const wave = (x: number, y: number, long: number, tall: number) => {
  const crests = Math.max(2, Math.round(long / 0.9));
  const step = long / crests;
  const swell = Array.from(
    { length: crests },
    () => `q${step / 4} ${-tall} ${step / 2} 0t${step / 2} 0`,
  );
  return `M${x} ${y}${swell.join("")}`;
};

interface Firm {
  owner: string;
  paint: (k: Kit) => number;
  ink: string;
  long(say: Say): readonly Mark[];
  mid?(say: Say): readonly Mark[];
  short(say: Say): readonly Mark[];
}

const plain = (color: number, rough = 0.62) => ({
  paint: (k: Kit) => k.paint({ color, rough }),
});

const FIRMS = {
  futo: {
    owner: "FTOU",
    paint: (k: Kit) => huesOf(k).first,
    ink: "#f0ece0",
    long: (say) => [
      { disc: [1.3, 1.16, 0.92], fill: "#f0ece0" },
      { text: "埠", at: [1.3, 1.16], size: 1.35, fill: "#23272b", weight: 900 },
      say("埠頭海運", 5.15, 1.16, 1.42, { weight: 900 }),
      say("FUTO LINE", 9.95, 1.42, 0.78, LATIN),
    ],
    mid: (say) => [
      { disc: [1.35, 1.2, 0.98], fill: "#f0ece0" },
      { text: "埠", at: [1.35, 1.2], size: 1.45, fill: "#23272b", weight: 900 },
      say("埠頭海運", 5.15, 1.24, 1.32, { weight: 900 }),
    ],
    short: (say) => [
      { disc: [0.95, 1.3, 0.72], fill: "#f0ece0" },
      { text: "埠", at: [0.95, 1.3], size: 1.05, fill: "#23272b", weight: 900 },
      say("埠頭海運", 3.7, 1.3, 0.98, { weight: 900 }),
    ],
  },
  own: {
    owner: "FTOU",
    paint: (k: Kit) => huesOf(k).faded,
    ink: "#1d2226",
    long: (say) => [
      say("FUTO", 3.7, 1.24, 2.05, { ...LATIN, wide: 1.25 }),
      say("港から、まちへ。", 9.1, 1.42, 0.62, { weight: 900 }),
      { rect: [0, 2.02, 11.83, 0.22], fill: "#1d2226" },
    ],
    short: (say) => [
      say("FUTO", 2.5, 1.3, 1.6, { ...LATIN, wide: 1.1 }),
      { rect: [0, 2.02, 5.7, 0.22], fill: "#1d2226" },
    ],
  },
  oki: {
    owner: "OKNU",
    paint: (k: Kit) => huesOf(k).kin,
    ink: "#efece1",
    long: (say) => [
      { path: wave(0.4, 1.24, 3, 0.62), line: "#efece1", width: 0.24 },
      say("沖波ライン", 6.2, 1.2, 1.36, { weight: 900 }),
    ],
    mid: (say) => [
      { path: wave(0.35, 1.2, 2, 0.6), line: "#efece1", width: 0.24 },
      say("沖波ライン", 5.1, 1.24, 1.08, { weight: 900 }),
    ],
    short: (say) => [say("沖波", 1.8, 1.3, 1.36, { weight: 900 })],
  },
  mute: {
    owner: "FTOU",
    paint: (k: Kit) => huesOf(k).deep,
    ink: "#c9ccc8",
    long: (say) => [say("埠頭海運", 2.2, 1.6, 0.62, { weight: 900 })],
    short: (say) => [say("埠頭海運", 1.5, 1.7, 0.46, { weight: 900 })],
  },
  still: {
    owner: "OKNU",
    paint: (k: Kit) => huesOf(k).tide,
    ink: "#c9ccc8",
    long: (say) => [say("沖波ライン", 2.4, 1.6, 0.6, { weight: 900 })],
    short: (say) => [say("沖波", 1, 1.7, 0.5, { weight: 900 })],
  },
  right: {
    owner: "FTOU",
    paint: (k: Kit) => huesOf(k).chalk,
    ink: "#1d2226",
    long: () => [],
    short: (say) => [say("頭", 2.85, 1.2, 2.2, { weight: 900 })],
  },
  left: {
    owner: "FTOU",
    paint: (k: Kit) => huesOf(k).chalk,
    ink: "#1d2226",
    long: () => [],
    short: (say) => [say("埠", 2.85, 1.2, 2.2, { weight: 900 })],
  },
  kurage: {
    owner: "KRGU",
    ...plain(0xc08d2e),
    ink: "#33241a",
    long: (say) => [
      { path: "M.7 1.2a.85.85 0 0 1 1.7 0z", fill: "#33241a" },
      {
        path: "M.95 1.3q.18.35 0 .7M1.35 1.3q.18.4 0 .8M1.8 1.3q.18.35 0 .7M2.2 1.3q.16.3 0 .55",
        line: "#33241a",
        width: 0.13,
      },
      say("KURAGE", 5.6, 1.2, 1.75, ROUND),
      say("くらげ急送", 10.1, 1.5, 0.52, ROUND),
    ],
    short: (say) => [
      say("KURAGE", 2.85, 1.12, 1.18, ROUND),
      say("くらげ急送", 2.85, 1.86, 0.34, ROUND),
    ],
  },
  kitashio: {
    owner: "KSOU",
    ...plain(0x3e6a55),
    ink: "#e9e6da",
    long: (say) => [
      say("北潮汽船", 3.2, 0.98, 1.25, { weight: 900 }),
      say("KITASHIO", 8.8, 1.06, 1.05, LATIN),
      { path: wave(0.4, 1.86, 11, 0.42), line: "#e9e6da", width: 0.16 },
    ],
    short: (say) => [
      say("北潮汽船", 2.85, 0.96, 0.98, { weight: 900 }),
      { path: wave(0.35, 1.78, 5, 0.4), line: "#e9e6da", width: 0.14 },
    ],
  },
  tokage: {
    owner: "TKGU",
    ...plain(0x8a8f92),
    ink: "#8f2f22",
    long: (say) => [
      { path: "M0 2.24L1.5 0H2.5L1 2.24zM1.6 2.24L3.1 0H3.5L2 2.24z", fill: "#8f2f22" },
      say("TOKAGE", 6.1, 1.2, 1.55, { ...LATIN, wide: 1.1 }),
      say("トカゲ運輸", 10.3, 1.5, 0.5, { weight: 900 }),
    ],
    short: (say) => [
      { path: "M0 2.24L1.1 0H1.7L.6 2.24z", fill: "#8f2f22" },
      say("TOKAGE", 3.55, 1.3, 1.05, LATIN),
    ],
  },
  empty: {
    owner: "NNDU",
    ...plain(0x71402f, 0.78),
    ink: "#cfc4b0",
    long: (say) => [
      say("空", 1.4, 1.2, 1.5, { weight: 900 }),
      say("返却ずみ", 9.6, 1.4, 0.8, { weight: 800, turn: -3 }),
    ],
    short: (say) => [
      say("空", 1.2, 1.2, 1.3, { weight: 900 }),
      say("返却", 3.9, 1.35, 0.8, { turn: -4 }),
    ],
  },
  hachi: {
    owner: "HGTU",
    ...plain(0xc9c5b9),
    ink: "#2d5a46",
    long: (say) => [
      say("八月海運", 4.4, 1.18, 1.5, { weight: 900 }),
      say("HACHIGATSU", 9.6, 1.4, 0.66, LATIN),
      { rect: [0, 0, 0.6, 2.24], fill: "#2d5a46" },
      { rect: [0.8, 0, 0.22, 2.24], fill: "#2d5a46" },
    ],
    short: (say) => [
      say("八月", 2.1, 1.25, 1.6, { weight: 900 }),
      say("HGT", 4.6, 1.5, 0.62, LATIN),
      { rect: [0, 0, 0.36, 2.24], fill: "#2d5a46" },
    ],
  },
} as const satisfies Record<string, Firm>;
export type FirmName = keyof typeof FIRMS;

const kilos = (value: number) => value.toLocaleString("en-US");

function weights(say: Say, long: number): Mark[] {
  const [gross, tare] = long > 8 ? [30480, 3750] : [24000, 2230];
  const rows = [
    ["MAX.GR.", kilos(gross)],
    ["TARE", kilos(tare)],
    ["NET", kilos(gross - tare)],
    ["CU.CAP.", long > 8 ? "67.7" : "33.2"],
  ] as const;
  return rows.flatMap(([name, value], i) => [
    say(name, 1.14, 0.98 + i * 0.16, 0.1, { ...LATIN, ...START }),
    say(value, 1.96, 0.98 + i * 0.16, 0.1, { ...LATIN, align: "right" }),
  ]);
}

export function dressed(
  k: Kit,
  name: FirmName,
  long: number,
  serial: number,
): Required<Pick<Box, "paint" | "marks" | "doorMarks" | "roofMarks">> {
  const firm: Firm = FIRMS[name];
  const say = inked(firm.ink);
  const code = numbered(firm.owner, serial);
  const [owner = "", digits = "", check = ""] = code.split(" ");
  const kind = long > 8 ? "42G1" : "22G1";
  const wide = long - 0.36;
  const small = { ...LATIN, align: "right" } as const;
  const { mid, short } = {
    mid: (each: Say) => firm.mid?.(each),
    short: (each: Say) => firm.short(each),
  };
  const face = long >= LONG.forty ? firm.long(say) : (long > 8 && mid(say)) || short(say);
  const roof = long - 0.3;
  const stripe = (x: number): Mark => ({
    path: `M${x} 0h.3l-.5 .5h-.3zM${x + 0.6} 0h.3l-.5 .5h-.3z`,
    fill: "#17181a",
  });
  return {
    paint: firm.paint(k),
    roofMarks: [
      say(code, roof / 2, 1.1, roof / 10.5, LATIN),
      { rect: [0, 0, 1.6, 0.5], fill: "#e6e2d6" },
      { rect: [roof - 1.6, 0, 1.6, 0.5], fill: "#e6e2d6" },
      stripe(0.5),
      stripe(roof - 1.1),
    ],
    marks: [
      ...face,
      say(code, wide - 0.2, 0.24, 0.27, small),
      say(kind, wide - 0.2, 0.5, 0.22, small),
    ],
    doorMarks: [
      say(owner, 1.52, 0.24, 0.24, LATIN),
      say(`${digits} ${check}`, 1.52, 0.5, 0.24, LATIN),
      say(kind, 1.52, 0.75, 0.2, LATIN),
      ...weights(say, long),
      { rect: [0.24, 1.62, 0.34, 0.24], fill: "#b9b5a8" },
      { path: "M.42 .3L.66 .72H.18z", fill: "#e0a81c", line: "#1c1c1c", width: 0.03 },
    ],
  };
}

export function hazard(wide: number, high: number, lean = 1): Label {
  const step = high * 0.9;
  const count = Math.ceil(wide / step) + 2;
  const bars = Array.from({ length: count }, (_, i): Mark => {
    const x = (i - 1) * step;
    const [low, top] = lean > 0 ? [0, high] : [high, 0];
    return {
      path: `M${x + low} ${high}L${x + top} 0H${x + top + step / 2}L${x + low + step / 2} ${high}z`,
      fill: "#17181a",
    };
  });
  return { wide, high, marks: bars, fine: 60 };
}

export function told(wide: number, high: number, marks: readonly Mark[], fine = 60): Label {
  return { wide, high, marks, fine };
}
