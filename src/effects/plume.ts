import {
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RGBAFormat,
  UnsignedByteType,
} from "three/webgpu";
import type { WebGPURenderer } from "three/webgpu";
import { FRAMES, RES, unroll } from "./unroll.ts";
import type { Levels } from "./unroll.ts";

export const BOOK = { blast: 0, puff: 1 } as const;
const FILES = import.meta.glob<string>("/public/fx/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});
const NAMES = Object.keys(BOOK);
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

function blank(): DataArrayTexture {
  const sheet = new DataArrayTexture(null, RES, RES, PAGES);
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

async function unrolled(books: Blob[]): Promise<Levels[]> {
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
      worker.postMessage(books);
    });
  } catch {
    return await unroll(books);
  } finally {
    worker.terminate();
  }
}

function pour({ queue }: GPUDevice, texture: GPUTexture, levels: Levels): void {
  levels.forEach((level, mipLevel) => {
    const size = RES >> mipLevel;
    queue.writeTexture(
      { texture, mipLevel },
      level,
      { bytesPerRow: size * 4, rowsPerImage: size },
      [size, size, PAGES],
    );
  });
}

export type Sheets = readonly [DataArrayTexture, DataArrayTexture];

export async function openPlumes(renderer: WebGPURenderer): Promise<Sheets> {
  const drawn = await unrolled(await Promise.all(NAMES.map(fetched)));
  const sheets: Sheets = [blank(), blank()];
  const backend = renderer.backend as unknown as Backend;
  sheets.forEach((sheet, at) => {
    renderer.initTexture(sheet);
    if (backend.device) {
      pour(backend.device, backend.get(sheet).texture, drawn[at]!);
      return;
    }
    sheet.image.data = drawn[at]![0]!;
    sheet.source.dataReady = sheet.mipmapsAutoUpdate = true;
    sheet.needsUpdate = true;
    renderer.initTexture(sheet);
  });
  return sheets;
}
