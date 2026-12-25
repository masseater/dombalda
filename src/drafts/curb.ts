import { Blueprint, joined } from "#/forge/index.ts";
import type { Draft, Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { sign, stripes, words } from "./gear/signs.ts";
import { beam, pipe } from "./gear/steel.ts";

interface Paints {
  plain: number;
  steel: number;
  dark: number;
  red: number;
  orange: number;
  white: number;
  amber: number;
  lit: number;
}

type Make = (k: Kit, p: Paints) => Piece;

const box = (k: Kit, size: V3, at: V3, paint: number, bevel = 0.02): Piece =>
  k.block(...size, paint, bevel, 0).at(...at);
const twice = (label: Piece, away: number): Piece =>
  joined(label.copy().at(0, 0, away), label.copy().turn(0, 180, 0).at(0, 0, -away));

const COLORS = ["#d8432a", "#e8e2cf", "#3c7a4e", "#e8a326", "#2e5f94", "#7a4a2a"];
const DRINKS: Label = {
  wide: 0.98,
  high: 1.78,
  fine: 80,
  marks: [
    { rect: [0, 0, 0.98, 1.78], fill: "#f0eee6" },
    { rect: [0, 0, 0.98, 0.2], fill: "#c8281e" },
    {
      text: "しおさい",
      at: [0.49, 0.105],
      size: 0.14,
      fill: "#fff6e6",
      letters: "round",
      weight: 900,
    },
    { rect: [0.07, 0.25, 0.84, 0.78], fill: "#dcebe8" },
    ...[0, 1, 2].flatMap((r) =>
      Array.from({ length: 7 }, (_, n) => ({
        rect: [0.105 + n * 0.115, 0.29 + r * 0.25, 0.075, 0.17] as const,
        fill: COLORS[(n * 2 + r * 3) % COLORS.length]!,
      })),
    ),
    ...[0, 1, 2].map((r) => ({
      rect: [0.07, 0.475 + r * 0.25, 0.84, 0.03] as const,
      fill: "#59605e",
    })),
    { rect: [0.68, 1.1, 0.22, 0.3], fill: "#3a3f40" },
    { rect: [0.72, 1.14, 0.14, 0.05], fill: "#e8e2cf" },
    { rect: [0.1, 1.46, 0.6, 0.18], fill: "#2b2e2f" },
  ],
};

const vend: Make = (k, p) =>
  joined(
    box(k, [1.02, 1.8, 0.7], [0, 0.93, 0], p.red, 0.03),
    sign(k, DRINKS, p.lit).at(0, 0.93, 0.356),
  );

const SLOT = words("郵便", {
  wide: 0.34,
  high: 0.12,
  ink: "#c8281e",
  fill: "#f4efe2",
  size: 0.1,
  fine: 90,
});

const letter: Make = (k, p) =>
  joined(
    box(k, [0.5, 0.82, 0.44], [0, 0.98, 0], p.red, 0.05),
    box(k, [0.12, 0.6, 0.12], [0, 0.3, 0], p.dark, 0),
    box(k, [0.38, 0.05, 0.03], [0, 1.2, 0.222], p.dark, 0),
    k.fine && sign(k, SLOT, p.plain).at(0, 1.02, 0.224),
  );

const STOP: Label = {
  wide: 0.5,
  high: 0.5,
  fine: 90,
  marks: [
    { disc: [0.25, 0.25, 0.245], fill: "#2f7d5b" },
    { disc: [0.25, 0.25, 0.2], fill: "#f4f1e4" },
    { text: "バス", at: [0.25, 0.17], size: 0.12, fill: "#2f7d5b", weight: 900 },
    { text: "汐見駅前", at: [0.25, 0.31], size: 0.085, fill: "#1d2422", weight: 900 },
  ],
};
const TIMES: Label = {
  wide: 0.46,
  high: 0.62,
  fine: 90,
  marks: [
    { rect: [0, 0, 0.46, 0.62], fill: "#f4f1e4" },
    { rect: [0, 0, 0.46, 0.1], fill: "#2f7d5b" },
    { text: "時刻表", at: [0.23, 0.055], size: 0.07, fill: "#f4f1e4", weight: 900 },
    ...Array.from({ length: 8 }, (_, n) => ({
      rect: [0.05, 0.15 + n * 0.055, 0.36 - (n % 3) * 0.07, 0.018] as const,
      fill: "#59605e",
    })),
  ],
};

const bus: Make = (k, p) =>
  joined(
    k.turn(
      [
        [0.26, 0],
        [0.24, 0.12],
        [0.03, 0.15],
      ],
      p.dark,
      { sides: 10 },
    ),
    pipe([0, 0.1, 0], [0, 2.1, 0], 0.028, p.steel, 5),
    twice(sign(k, STOP, p.plain).at(0, 2.3, 0), 0.02),
    box(k, [0.5, 0.66, 0.03], [0, 1.45, 0], p.steel, 0),
    twice(sign(k, TIMES, p.plain).at(0, 1.45, 0), 0.022),
  );

const BAND = stripes(1.2, 0.2);

const gate: Make = (k, p) =>
  joined(
    ...[0.88, 0.5].map((y) =>
      joined(
        box(k, [1.2, 0.2, 0.03], [0, y, 0], p.white, 0),
        twice(sign(k, BAND, p.plain).at(0, y, 0), 0.018),
      ),
    ),
    ...[-0.5, 0.5].flatMap((x) => [
      beam([x, 0, 0.3], [x, 1.02, 0.02], [1, 0, 0], { wide: 0.04, paint: p.orange }),
      beam([x, 0, -0.3], [x, 1.02, -0.02], [1, 0, 0], { wide: 0.04, paint: p.orange }),
      box(k, [0.1, 0.14, 0.08], [x, 1.09, 0], p.amber, 0),
    ]),
  );

const cone: Make = (k, p) => {
  const wide = (y: number) => 0.15 - (y / 0.7) * 0.12;
  const ring = (from: number, to: number, paint: number): Piece => {
    const line: P2[] = [
      [wide(from), from],
      [wide(to), to],
    ];
    return k.turn(to > 0.68 ? [...line, [0, to]] : line, paint, { sides: k.fine ? 10 : 6 });
  };
  return joined(
    box(k, [0.4, 0.04, 0.4], [0, 0.02, 0], p.orange, 0),
    ring(0.03, 0.26, p.orange),
    ring(0.26, 0.4, p.white),
    ring(0.4, 0.52, p.orange),
    ring(0.52, 0.6, p.white),
    ring(0.6, 0.7, p.orange),
  );
};

const HALT: Label = {
  wide: 0.8,
  high: 0.72,
  fine: 90,
  marks: [
    { path: "M0.02 0.02 H0.78 L0.4 0.7Z", fill: "#f6f3ec" },
    { path: "M0.07 0.05 H0.73 L0.4 0.64Z", fill: "#c8281e" },
    { text: "止まれ", at: [0.4, 0.2], size: 0.17, fill: "#f6f3ec", weight: 900 },
  ],
};

const halt: Make = (k, p) => {
  const plate = k.turn(
    [
      [0.44, 0],
      [0, 0.012],
    ],
    p.steel,
    { sides: 3 },
  );
  return joined(
    pipe([0, 0, 0], [0, 2.75, 0], 0.032, p.white, 6),
    plate.turn(0, 90, 0).turn(-90, 0, 0).at(0, 2.42, 0.02),
    sign(k, HALT, p.plain).at(0, 2.36, 0.045),
  );
};

const MENU: Label = {
  wide: 0.56,
  high: 0.86,
  fine: 90,
  marks: [
    { rect: [0, 0, 0.56, 0.86], fill: "#24352c" },
    { text: "本日の", at: [0.28, 0.12], size: 0.1, fill: "#e8e2cf" },
    { text: "定食", at: [0.28, 0.3], size: 0.2, fill: "#f0c64a", weight: 900 },
    { text: "あじフライ", at: [0.28, 0.5], size: 0.095, fill: "#e8e2cf" },
    { text: "750円", at: [0.28, 0.69], size: 0.15, fill: "#e8846a", weight: 900 },
  ],
};

const menu: Make = (k, p) =>
  joined(
    ...[1, -1].map((s) =>
      joined(
        box(k, [0.62, 0.95, 0.03], [0, 0.5, 0], p.orange, 0),
        sign(k, MENU, p.plain).at(0, 0.5, 0.018),
      )
        .turn(-14, 0, 0)
        .at(0, 0, 0.15)
        .turn(0, s > 0 ? 0 : 180, 0),
    ),
  );

const SHELTER: Label = {
  wide: 0.7,
  high: 1,
  fine: 80,
  marks: [
    { rect: [0, 0, 0.7, 1], fill: "#1f7a4d" },
    { path: "M0.03 0.03 H0.67 V0.97 H0.03Z", line: "#f4f6f3", width: 0.018 },
    { text: "避難所", at: [0.35, 0.2], size: 0.19, fill: "#f4f6f3", weight: 900 },
    { path: "M0.1 0.47 L0.27 0.33 V0.42 H0.6 V0.52 H0.27 V0.61Z", fill: "#f4f6f3" },
    { text: "汐見中学校", at: [0.35, 0.73], size: 0.115, fill: "#f4f6f3", weight: 900 },
    { text: "400m", at: [0.35, 0.87], size: 0.11, fill: "#f4f6f3", letters: "latin" },
  ],
};

const shelter: Make = (k, p) =>
  joined(
    pipe([0, 0, 0], [0, 2.5, 0], 0.03, p.steel, 5),
    box(k, [0.7, 1, 0.03], [0, 1.95, 0.03], p.steel, 0),
    sign(k, SHELTER, p.plain).at(0, 1.95, 0.05),
  );

const MAKES: Record<string, Make> = { shelter, vend, letter, bus, gate, cone, halt, menu };

const draft: Draft = (k) => {
  const b = new Blueprint("curb", k);
  b.wear = 0.06;
  b.shading = { rounds: 0, far: 0.5, rays: 18 };
  const p: Paints = {
    plain: k.paint({ color: 0xffffff, rough: 0.55 }),
    steel: k.paint({ color: 0x9aa09e, rough: 0.45, metal: 0.4 }),
    dark: k.paint({ color: 0x232627, rough: 0.7 }),
    red: k.paint({ color: 0xb8281c, rough: 0.35 }),
    orange: k.paint({ color: 0xd9531e, rough: 0.5 }),
    white: k.paint({ color: 0xe9e8e1, rough: 0.5 }),
    amber: k.paint({ color: 0xff9a20, rough: 0.3, glow: 1.6 }),
    lit: k.paint({ color: 0xffffff, rough: 0.2, glow: 0.75, team: "lamp" }),
  };
  b.put("root", k.block(0.02, 0.01, 0.02, p.dark, 0, 0).at(0, -0.05, 0));
  b.joint("top", "root", [0, 0, 0]);
  b.put("top", k.block(0.02, 0.01, 0.02, p.dark, 0, 0).at(0, -0.05, 0));
  for (const [name, make] of Object.entries(MAKES)) {
    b.joint(name, "top", [0, 0, 0]);
    b.put(name, make(k, p));
  }
  b.spot("glow", "top", [0, 1.2, 0.75]);
  b.spot("blink", "top", [0.5, 1.12, 0]);
  return b;
};

export default draft;
