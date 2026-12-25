import { FRAMES } from "#/smoke/index.ts";

export const RES = 192;
const COLS = 8;
const PLANES = 8;
const TEXEL = 4;
const PAIR = 0x00ff00ff;
const HALF = 0x00020002;
const COVER = 3;

export type Levels = Uint8Array<ArrayBuffer>[];

function halved(from: Uint32Array, size: number): Uint32Array<ArrayBuffer> {
  const next = size >> 1;
  const to = new Uint32Array((from.length / (size * size)) * next * next);
  const at = Array.from({ length: next }, (_, i) => Math.floor(((i + 0.5) * size) / next - 0.5));
  let o = 0;
  for (let page = 0; page < from.length; page += size * size) {
    for (const y of at)
      for (const x of at) {
        const i = page + y * size + x;
        const [a, b, c, d] = [from[i]!, from[i + 1]!, from[i + size]!, from[i + size + 1]!];
        const even = (((a & PAIR) + (b & PAIR) + (c & PAIR) + (d & PAIR) + HALF) >>> 2) & PAIR;
        const odd =
          ((((a >>> 8) & PAIR) +
            ((b >>> 8) & PAIR) +
            ((c >>> 8) & PAIR) +
            ((d >>> 8) & PAIR) +
            HALF) >>>
            2) &
          PAIR;
        to[o++] = even | (odd << 8);
      }
  }
  return to;
}

function levelsOf(sheet: Uint8Array<ArrayBuffer>, skip: number): Levels {
  const levels = [new Uint32Array(sheet.buffer)];
  for (let size = RES; size > 1; size >>= 1) levels.push(halved(levels.at(-1)!, size));
  return levels.slice(skip).map((level) => new Uint8Array(level.buffer));
}

function framed(sheet: Uint8Array, start: number): void {
  const [row, last] = [RES * TEXEL, RES - 1];
  for (let i = 0; i < RES; i++)
    for (const at of [i * TEXEL, last * row + i * TEXEL, i * row, i * row + last * TEXEL])
      sheet[start + at] = 0;
}

export interface Rolled {
  books: readonly Blob[];
  skip: number;
}

export async function unroll({ books, skip }: Rolled): Promise<Levels[]> {
  const page = RES * RES * TEXEL;
  const sheets = [0, 1].map(() => new Uint8Array(page * FRAMES * books.length));
  await Promise.all(
    books.map(async (blob, book) => {
      const image = await createImageBitmap(blob, {
        colorSpaceConversion: "none",
        premultiplyAlpha: "none",
      });
      const [w, h] = [image.width, image.height / PLANES];
      const canvas = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!;
      for (let plane = 0; plane < PLANES; plane++) {
        canvas.drawImage(image, 0, plane * h, w, h, 0, 0, w, h);
        const from = new Uint32Array(canvas.getImageData(0, 0, w, h).data.buffer);
        const to = sheets[plane >> 2]!;
        for (let k = 0; k < FRAMES; k++) {
          const [ox, oy] = [(k % COLS) * RES, Math.floor(k / COLS) * RES];
          let at = (book * FRAMES + k) * page + (plane & 3);
          for (let y = 0; y < RES; y++)
            for (let x = 0, o = (oy + y) * w + ox; x < RES; x++, o++, at += TEXEL)
              to[at] = from[o]!;
          if (plane === COVER) framed(to, (book * FRAMES + k) * page + COVER);
        }
      }
      image.close();
    }),
  );
  return sheets.map((sheet) => levelsOf(sheet, skip));
}
