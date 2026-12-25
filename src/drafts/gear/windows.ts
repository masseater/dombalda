import type { Label } from "#/label/index.ts";

type Marks = Label["marks"];

const SHADE = "#070808";
const STEEL = "#1d1c1a";
const LIT = "#b3a58c";

const person = (x: number, foot: number, tall: number): Marks => {
  const [half, head] = [tall * 0.14, tall * 0.075];
  const [low, up] = [tall * 0.56, tall * 0.26];
  const top = foot - tall + head;
  return [
    {
      path: `M${x - half} ${foot} v${-low} q0 ${-up} ${half} ${-up} q${half} 0 ${half} ${up} v${low} z`,
      fill: SHADE,
    },
    {
      path: `M${x - head} ${top} a${head} ${head} 0 1 0 ${head * 2} 0 a${head} ${head} 0 1 0 ${-head * 2} 0 z`,
      fill: SHADE,
    },
  ];
};

const family = (x: number, foot: number): Marks => [
  ...person(x + 0.4, foot, 1.72),
  ...person(x + 0.95, foot, 1.1),
  ...person(x + 1.4, foot, 1.58),
];

const pair = (x: number, foot: number): Marks => [
  ...person(x + 0.7, foot, 1.66),
  ...person(x + 1.16, foot, 1.78),
];

const alone = (x: number, foot: number): Marks => person(x + 1.6, foot, 1.7);

const scope = (x: number, foot: number): Marks => [
  { rect: [x + 0.95, foot - 1.05, 0.1, 1.05], fill: SHADE },
  { path: `M${x + 0.66} ${foot - 1.1} h0.68 v-0.32 h-0.52 z`, fill: SHADE },
  ...person(x + 1.75, foot, 1.64),
];

const lift = (x: number, foot: number): Marks => [
  { rect: [x + 0.3, foot - 2.1, 1.7, 2.1], fill: "#8c8069" },
  { rect: [x + 1.12, foot - 2.1, 0.06, 2.1], fill: STEEL },
  { rect: [x + 0.9, foot - 2.42, 0.5, 0.2], fill: LIT },
];

const stall = (x: number, foot: number): Marks => [
  { rect: [x + 0.2, foot - 2, 2, 0.42], fill: "#8a3526" },
  { rect: [x + 0.2, foot - 1.5, 2, 0.5], fill: "#8c8069" },
  { rect: [x + 0.2, foot - 0.95, 2, 0.95], fill: "#4a3c2a" },
  ...person(x + 1.3, foot, 1.62),
];

const drinks = (x: number, foot: number): Marks => [
  { rect: [x + 0.5, foot - 1.84, 0.95, 1.84], fill: "#a3a495" },
  { rect: [x + 0.6, foot - 1.7, 0.75, 0.8], fill: "#5c6a5e" },
];

const pillar = (x: number, foot: number): Marks => [
  { rect: [x + 0.9, foot - 4, 0.7, 4], fill: STEEL },
];

const none = (): Marks => [];

const SCENES = [family, none, lift, alone, none, pair, pillar, none, scope, stall, none, drinks];

export function gallery(wide: number, high: number, turn: number): Label {
  const eave = high * 0.46;
  const bays = Math.max(1, Math.round(wide / 2.6));
  const bay = wide / bays;
  const foot = high - 0.1;
  return {
    wide,
    high,
    fine: 26,
    marks: [
      { rect: [0, 0, wide, high], fill: "#3b3731" },
      { rect: [0, 0, wide, eave], fill: "#5a5449" },
      { rect: [0, eave - 0.14, wide, 0.14], fill: "#2a2723" },
      ...Array.from({ length: bays }, (_, n): Marks => {
        const x = n * bay;
        const dim = (n * 3 + turn) % 5 === 1;
        return [
          { rect: [x + bay * 0.06, 0, 0.09, eave], fill: "#423d35" },
          ...[0.22, 0.66].flatMap((share): Marks => [
            { rect: [x + bay * share, eave * 0.24, 0.5, 0.17], fill: dim ? "#6d6453" : LIT },
            {
              rect: [x + bay * share + 0.06, eave * 0.66, 0.36, 0.11],
              fill: dim ? "#5f5749" : LIT,
            },
          ]),
        ];
      }).flat(),
      ...Array.from({ length: bays }, (_, n) =>
        SCENES[(n * 5 + turn * 7) % SCENES.length]!(n * bay, foot),
      ).flat(),
      { rect: [0, high - 0.9, wide, 0.06], fill: STEEL },
      { rect: [0, high - 0.1, wide, 0.1], fill: SHADE },
    ],
  };
}
