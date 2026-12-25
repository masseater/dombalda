import type { Kit, Piece, V3 } from "#/forge/index.ts";
import { SHELL } from "./coach.ts";
import { railPaints } from "./paints.ts";

const INK = "#1b2226";

export function numberPlate(k: Kit, text: string): Piece | null {
  if (!k.fine) return null;
  const [wide, high] = [1.75, 0.56];
  return k.stamp(k.panel(wide, high, railPaints(k).steel), {
    wide,
    high,
    marks: [
      { text, at: [wide / 2, high * 0.53], size: 0.46, fill: INK, letters: "latin", weight: 900 },
    ],
    fine: 64,
  });
}

export function sideSign(k: Kit, text: string): Piece | null {
  if (!k.fine) return null;
  const [wide, high] = [1.7, 0.36];
  const lit = k.paint({ color: 0xffffff, rough: 0.4, glow: 2.2 });
  return k.stamp(k.panel(wide, high, lit), {
    wide,
    high,
    marks: [
      { rect: [0, 0, wide, high], fill: "#0b0d0e" },
      { text, at: [wide / 2, high * 0.53], size: 0.3, fill: "#ff9d2e", letters: "dot" },
    ],
    fine: 84,
  });
}

const STICKERS = {
  cool: { back: "#2c6fae", ink: "#ffffff", text: "弱冷房車" },
  seat: { back: "#d8dfe2", ink: "#1d5c86", text: "優先席" },
  door: { back: "#e8b51d", ink: "#17191b", text: "ドア注意" },
} as const;

export function sticker(k: Kit, kind: keyof typeof STICKERS): Piece | null {
  if (!k.fine) return null;
  const { back, ink, text } = STICKERS[kind];
  const [wide, high] = [1.1, 0.3];
  return k.stamp(k.panel(wide, high, railPaints(k).second), {
    wide,
    high,
    marks: [
      { rect: [0, 0, wide, high], fill: back },
      { text, at: [wide / 2, high * 0.53], size: 0.23, fill: ink, weight: 900 },
    ],
    fine: 84,
  });
}

interface Crown {
  top: number;
  sag: number;
  high: number;
  size: number;
  paint?: number;
}

const COMMUTER: Crown = { top: SHELL.top, sag: 0.055, high: 2.5, size: 1.75 };

export function roofNumber(
  k: Kit,
  text: string,
  wide: number,
  { top, sag, high, size, paint = railPaints(k).roof }: Crown = COMMUTER,
): Piece | null {
  if (!k.fine) return null;
  const rows = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((s): readonly [number, number] => {
    const across = (s * high) / 2;
    return [across, top - sag * across * across];
  });
  const section = (x: number) => rows.map(([y, z]): V3 => [x, y, z + 0.035]);
  const strip = k.loft([section(-wide / 2), section(wide / 2)], paint, {
    smooth: 60,
    caps: false,
    closed: false,
  });
  const marks = [
    { text, at: [wide / 2, high * 0.53], size, fill: "#e9e6da", weight: 900 },
  ] as const;
  return k.stamp(strip, { wide, high, marks }).turn(-90, 0, 0);
}
