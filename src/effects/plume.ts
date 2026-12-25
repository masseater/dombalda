import {
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RGBAFormat,
  UnsignedByteType,
} from "three/webgpu";
import type { WebGPURenderer } from "three/webgpu";
import { BOOKS, FRAMES, type BookName } from "#/smoke/index.ts";
import { RES, unroll } from "./unroll.ts";
import type { Levels, Rolled } from "./unroll.ts";

export const NAMES = Object.keys(BOOKS) as BookName[];
export const BOOK = Object.fromEntries(NAMES.map((name, at) => [name, at])) as Record<
  BookName,
  number
>;
const FILES = import.meta.glob<string>("/public/fx/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});
const PAGES = FRAMES * NAMES.length;

interface Backend {
  device?: GPUDevice;
  get(texture: DataArrayTexture): { texture: GPUTexture };
}

async function fetched(name: string): Promise<Blob> {
  const answer = await fetch(FILES[`/public/fx/${name}.webp`]!);
  if (!answer.ok) throw new Error(`fx ${name}: ${answer.status}`);
  return await answer.blob();
}

function blank(size: number): DataArrayTexture {
  const sheet = new DataArrayTexture(null, size, size, PAGES);
  sheet.format = RGBAFormat;
  sheet.type = UnsignedByteType;
  sheet.colorSpace = NoColorSpace;
  sheet.magFilter = LinearFilter;
  sheet.minFilter = LinearMipmapLinearFilter;
  sheet.generateMipmaps = true;
  sheet.source.dataReady = sheet.mipmapsAutoUpdate = false;
  sheet.needsUpdate = true;
  return sheet;
}

async function unrolled(rolled: Rolled): Promise<Levels[]> {
  const worker = new Worker(new URL("./plume.worker.ts", import.meta.url), { type: "module" });
  try {
    return await new Promise<Levels[]>((done, fail) => {
      worker.onmessage = ({ data }: MessageEvent<Levels[]>) => {
        done(data);
      };
      worker.onerror = (event) => {
        event.preventDefault();
        fail(new Error(event.message));
      };
      worker.postMessage(rolled);
    });
  } catch {
    return await unroll(rolled);
  } finally {
    worker.terminate();
  }
}

function pour({ queue }: GPUDevice, texture: GPUTexture, levels: Levels, wide: number): void {
  levels.forEach((level, mipLevel) => {
    const size = wide >> mipLevel;
    queue.writeTexture(
      { texture, mipLevel },
      level,
      { bytesPerRow: size * 4, rowsPerImage: size },
      [size, size, PAGES],
    );
  });
}

const SIDE = 512;
const MARKS = 4;
const PLANES = 4;

export async function openMarks(): Promise<DataArrayTexture> {
  const image = await createImageBitmap(await fetched("scars"), { colorSpaceConversion: "none" });
  const canvas = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
  canvas.drawImage(image, 0, 0);
  const from = new Uint32Array(canvas.getImageData(0, 0, image.width, image.height).data.buffer);
  const to = new Uint8Array(SIDE * SIDE * MARKS * PLANES);
  for (let mark = 0, at = 0; mark < MARKS; mark++)
    for (let y = 0; y < SIDE; y++)
      for (let x = 0; x < SIDE; x++)
        for (let plane = 0; plane < PLANES; plane++)
          to[at++] = from[(plane * SIDE + y) * image.width + mark * SIDE + x]!;
  image.close();
  const marks = new DataArrayTexture(to, SIDE, SIDE, MARKS);
  marks.format = RGBAFormat;
  marks.type = UnsignedByteType;
  marks.colorSpace = NoColorSpace;
  marks.magFilter = LinearFilter;
  marks.minFilter = LinearMipmapLinearFilter;
  marks.generateMipmaps = marks.needsUpdate = true;
  marks.anisotropy = 8;
  return marks;
}

export type Sheets = readonly [DataArrayTexture, DataArrayTexture];

export async function openPlumes(renderer: WebGPURenderer, skip: number): Promise<Sheets> {
  const drawn = await unrolled({ books: await Promise.all(NAMES.map(fetched)), skip });
  const size = RES >> skip;
  const sheets: Sheets = [blank(size), blank(size)];
  const backend = renderer.backend as unknown as Backend;
  sheets.forEach((sheet, at) => {
    renderer.initTexture(sheet);
    if (backend.device) {
      pour(backend.device, backend.get(sheet).texture, drawn[at]!, size);
      return;
    }
    sheet.image.data = drawn[at]![0]!;
    sheet.source.dataReady = sheet.mipmapsAutoUpdate = true;
    sheet.needsUpdate = true;
    renderer.initTexture(sheet);
  });
  return sheets;
}
