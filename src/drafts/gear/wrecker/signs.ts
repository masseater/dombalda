import type { Label } from "#/label/index.ts";
import { print } from "./parts.ts";

const PAPER = "#f1efe6";
const INK = "#1b1c1f";
const GREEN = "#11663b";
const RED = "#b5231c";
const BLUE = "#1c4c94";
const YELLOW = "#e6ae17";

const cross = (x: number, y: number, r: number) => {
  const t = r * 0.36;
  const line = [
    [x - t, y - r],
    [x + t, y - r],
    [x + t, y - t],
    [x + r, y - t],
    [x + r, y + t],
    [x + t, y + t],
    [x + t, y + r],
    [x - t, y + r],
    [x - t, y + t],
    [x - r, y + t],
    [x - r, y - t],
    [x - t, y - t],
  ];
  return "M" + line.map((spot) => spot.join(" ")).join("L") + "z";
};

export const SAFETY: Label = print(5.6, 1.0, [
  { rect: [0, 0, 5.6, 1.0], fill: PAPER },
  { text: "安全", at: [1.3, 0.53], size: 0.84, fill: GREEN, weight: 900, wide: 1.12 },
  { path: cross(2.8, 0.5, 0.34), fill: GREEN },
  { text: "第一", at: [4.3, 0.53], size: 0.84, fill: GREEN, weight: 900, wide: 1.12 },
]);

export const SORRY: Label = print(2.4, 3.1, [
  { rect: [0, 0, 2.4, 3.1], fill: PAPER },
  { rect: [0, 0, 2.4, 0.98], fill: BLUE },
  { text: "ご迷惑を", at: [1.2, 0.34], size: 0.44, fill: PAPER, weight: 900 },
  { text: "おかけしております", at: [1.2, 0.77], size: 0.25, fill: PAPER, weight: 900 },
  {
    path: "M0.62 2.52L0.7 1.92Q0.74 1.68 1.0 1.66L1.4 1.66Q1.66 1.68 1.7 1.92L1.78 2.52L1.56 2.52L1.5 2.06L1.5 2.56L0.9 2.56L0.9 2.06L0.84 2.52z",
    fill: BLUE,
  },
  { disc: [1.2, 1.5, 0.35], fill: YELLOW },
  { path: "M0.8 1.6Q1.2 1.94 1.6 1.6L1.6 1.7Q1.2 2.06 0.8 1.7z", fill: YELLOW },
  { path: cross(1.2, 1.44, 0.13), fill: GREEN },
  { rect: [0, 2.62, 2.4, 0.48], fill: YELLOW },
  { text: "丸喰解体工業", at: [1.2, 2.87], size: 0.32, fill: INK, weight: 900 },
]);

export const WRECKING: Label = print(4.4, 1.7, [
  { rect: [0, 0, 4.4, 1.7], fill: PAPER },
  { rect: [0, 0, 4.4, 1.16], fill: RED },
  { text: "解体工事中", at: [2.2, 0.62], size: 0.8, fill: PAPER, weight: 900 },
  { text: "施工 丸喰解体工業 株式会社", at: [2.2, 1.45], size: 0.27, fill: INK, weight: 800 },
]);

export const GUIDE: Label = print(3.6, 2.4, [
  { rect: [0, 0, 3.6, 2.4], fill: PAPER },
  { rect: [0.07, 0.07, 3.46, 2.26], fill: BLUE },
  {
    path: "M0.75 2.1L0.75 0.78L0.52 0.78L0.87 0.32L1.22 0.78L0.99 0.78L0.99 1.35L1.45 1.35L1.45 1.12L1.9 1.47L1.45 1.82L1.45 1.59L0.99 1.59L0.99 2.1z",
    fill: PAPER,
  },
  { text: "環状通り", at: [2.4, 0.62], size: 0.44, fill: PAPER, weight: 800 },
  { text: "埠頭", at: [2.72, 1.48], size: 0.52, fill: PAPER, weight: 800 },
]);

export const CLOSED: Label = print(1.9, 1.9, [
  { disc: [0.95, 0.95, 0.94], fill: PAPER },
  { disc: [0.95, 0.95, 0.86], fill: RED },
  { disc: [0.95, 0.95, 0.63], fill: PAPER },
  { path: "M0.4 0.58L0.58 0.4L1.5 1.32L1.32 1.5z", fill: RED },
]);

export const KEEP_OUT: Label = print(3.0, 0.9, [
  { rect: [0, 0, 3.0, 0.9], fill: YELLOW },
  { text: "旋回範囲内", at: [1.5, 0.25], size: 0.3, fill: INK, weight: 900 },
  { text: "立入禁止", at: [1.5, 0.61], size: 0.42, fill: INK, weight: 900, wide: 1.2 },
]);

export const SHEET: Label = print(7.2, 1.5, [
  { rect: [0, 0, 7.2, 1.5], fill: "#c9d0d2" },
  { disc: [0.95, 0.75, 0.6], fill: GREEN },
  { disc: [0.95, 0.75, 0.5], fill: "#c9d0d2" },
  { text: "喰", at: [0.95, 0.76], size: 0.72, fill: GREEN, weight: 900 },
  { text: "丸喰解体工業", at: [4.25, 0.78], size: 0.86, fill: GREEN, weight: 900, wide: 1.05 },
]);
