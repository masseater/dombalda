import { INK, ROAD, across, lettersOf, shape } from "./pens.ts";
import type { Ctx, Design, Designs, Point } from "./pens.ts";

const scaled = (points: readonly Point[], w: number, h: number): Point[] =>
  points.map(([x, y]) => [x * w, y * h]);

const arrow = (...parts: readonly (readonly Point[])[]): Design => ({
  says: "",
  paint(ctx, w, h) {
    for (const part of parts) shape(ctx, "white", scaled(part, w, h));
  },
});

const stem = (top: number): Point[] => [
  [0.44, 0.98],
  [0.44, top],
  [0.56, top],
  [0.56, 0.98],
];
const HEAD: readonly Point[] = [
  [0.5, 0.02],
  [0.74, 0.34],
  [0.26, 0.34],
];
const LEFT: readonly Point[] = [
  [0.56, 0.62],
  [0.3, 0.44],
  [0.3, 0.34],
  [0.02, 0.46],
  [0.3, 0.62],
  [0.3, 0.53],
  [0.46, 0.66],
];
const flipped = (points: readonly Point[]): Point[] => points.map(([x, y]) => [1 - x, y]);

const lid = (fine: boolean): Design => ({
  says: "",
  paint(ctx, w, h) {
    const r = w * 0.48;
    ctx.translate(w / 2, h / 2);
    ctx.fillStyle = "#4c4a46";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#6b6862";
    for (let ring = 1; ring < 6; ring++)
      for (let n = 0; n < ring * 6; n++) {
        const a = (n / (ring * 6)) * Math.PI * 2;
        const far = (r * ring) / 6.2;
        const size = fine ? 5 : 8;
        ctx.fillRect(Math.cos(a) * far - size / 2, Math.sin(a) * far - size / 2, size, size);
      }
    ctx.strokeStyle = "#2f2e2b";
    ctx.lineWidth = 5;
    for (const share of [0.98, 0.86]) {
      ctx.beginPath();
      ctx.arc(0, 0, r * share, 0, Math.PI * 2);
      ctx.stroke();
    }
  },
});

const letter = (ctx: Ctx, text: string, w: number, high: number, at: number): void => {
  ctx.save();
  ctx.translate(w / 2, at);
  ctx.scale(1, (high / w) * 0.98);
  ctx.fillStyle = INK.white;
  ctx.font = `900 ${w * 0.98}px 'M PLUS 1p'`;
  ctx.textAlign = "center";
  ctx.fillText(text, 0, w * 0.37);
  ctx.restore();
};

const tall = (text: string): Design => ({
  says: text,
  paint(ctx, w, h) {
    const letters = lettersOf(text);
    const each = h / letters.length;
    letters.forEach((one, n) => letter(ctx, one, w, each, each * (n + 0.5)));
  },
});

const speed: Design = {
  says: "40",
  paint(ctx, w, h) {
    ctx.scale(1, h / w);
    const type = { ink: "yellow", face: ROAD, weight: 900 } as const;
    across(ctx, "40", [w * 0.04, w * 0.08, w * 0.92, w * 0.86], type);
  },
};

const DIAMOND: readonly Point[] = [
  [0.5, 0.04],
  [0.9, 0.5],
  [0.5, 0.96],
  [0.1, 0.5],
];
const diamond: Design = {
  says: "",
  paint(ctx, w, h) {
    ctx.strokeStyle = INK.white;
    ctx.lineWidth = w * 0.12;
    ctx.beginPath();
    for (const [x, y] of scaled(DIAMOND, w, h)) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.stroke();
  },
};

const NAMES = [
  "stop",
  "ahead",
  "left",
  "right",
  "aheadLeft",
  "speed",
  "diamond",
  "lid",
  "drain",
  "slow",
  "station",
] as const;
export type MarkName = (typeof NAMES)[number];
export const markOf = (name: MarkName): number => NAMES.indexOf(name);

export const MARKS: Designs = [
  tall("止まれ"),
  arrow(stem(0.3), HEAD),
  arrow(LEFT, stem(0.58)),
  arrow(flipped(LEFT), stem(0.58)),
  arrow(stem(0.3), HEAD, LEFT),
  speed,
  diamond,
  lid(true),
  lid(false),
  tall("徐行"),
  tall("駅前"),
];
