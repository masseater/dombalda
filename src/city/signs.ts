import { CanvasTexture, SRGBColorSpace } from "three/webgpu";
import { DOWNS, FACES, LONGS, NAMES, POSTERS, STACKS, TALLS, TOPS, WORDS } from "./faces.ts";
import { MARKS } from "./marks.ts";
import type { Designs } from "./pens.ts";

const WIDE = 4096;
const HIGH = 2048;
const GAP = 6;

interface Shelf {
  wide: number;
  high: number;
  designs: Designs;
}

const SHELVES = {
  sleeve: { wide: 100, high: 512, designs: DOWNS },
  stack: { wide: 122, high: 512, designs: STACKS },
  banner: { wide: 70, high: 512, designs: TALLS },
  face: { wide: 176, high: 240, designs: FACES },
  poster: { wide: 180, high: 240, designs: POSTERS },
  top: { wide: 500, high: 180, designs: TOPS },
  fascia: { wide: 670, high: 84, designs: LONGS },
  name: { wide: 330, high: 62, designs: NAMES },
  word: { wide: 670, high: 150, designs: WORDS },
  mark: { wide: 160, high: 280, designs: MARKS },
} satisfies Record<string, Shelf>;

export type ArtKind = keyof typeof SHELVES;
export type Art = readonly [u0: number, v0: number, u1: number, v1: number];

const KINDS = Object.keys(SHELVES) as ArtKind[];

const laid = (() => {
  const spots = new Map<ArtKind, { x: number; y: number }[]>();
  let [x, y, high] = [0, 0, 0];
  for (const kind of KINDS) {
    const shelf: Shelf = SHELVES[kind];
    const own = shelf.designs.map(() => {
      if (x + shelf.wide > WIDE || (high > 0 && shelf.high !== high)) {
        x = 0;
        y += high + GAP;
        high = 0;
      }
      high = Math.max(high, shelf.high);
      const spot = { x, y };
      x += shelf.wide + GAP;
      return spot;
    });
    spots.set(kind, own);
  }
  return { spots, used: y + high };
})();

const artsOf = (kind: ArtKind): Art[] => {
  const { wide, high } = SHELVES[kind];
  return laid.spots
    .get(kind)!
    .map(({ x, y }) => [x / WIDE, 1 - (y + high) / HIGH, (x + wide) / WIDE, 1 - y / HIGH]);
};

export const ART = Object.fromEntries(
  KINDS.map((kind) => [kind, artsOf(kind)]),
) as unknown as Record<ArtKind, readonly Art[]>;

const FONTS = [
  "900 40px 'M PLUS 1p'",
  "800 40px 'M PLUS Rounded 1c'",
  "900 40px Overpass",
  "400 40px DotGothic16",
];

export async function openSigns(): Promise<CanvasTexture> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDE;
  canvas.height = HIGH;
  const ctx = canvas.getContext("2d")!;
  const words = KINDS.flatMap((kind) => SHELVES[kind].designs.map(({ says }) => says)).join("");
  await Promise.all(FONTS.map((font) => document.fonts.load(font, words)));
  if (laid.used > HIGH) throw new Error(`the signs need a sheet ${laid.used} high`);
  for (const kind of KINDS) {
    const { wide, high, designs } = SHELVES[kind];
    designs.forEach(({ paint }, n) => {
      const { x, y } = laid.spots.get(kind)![n]!;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 2, y - 2, wide + 4, high + 4);
      ctx.clip();
      ctx.translate(x, y);
      paint(ctx, wide, high);
      ctx.restore();
    });
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
