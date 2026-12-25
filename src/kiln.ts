import { type BookName } from "#/smoke/index.ts";
import { Kiln, openDevice } from "#/smoke/index.kiln.ts";

let kiln: Kiln | undefined;

async function openKiln(name: BookName, cells: number, res: number): Promise<void> {
  const device = await openDevice();
  device.addEventListener("uncapturederror", ({ error }) => {
    console.error(error.message);
  });
  kiln = new Kiln(device, name, cells, res);
}

function written(bytes: Uint8Array): string {
  let text = "";
  for (let o = 0; o < bytes.length; o += 32768)
    text += String.fromCharCode(...bytes.subarray(o, o + 32768));
  return btoa(text);
}

async function nextFrame(frame: number, seen: boolean): Promise<string> {
  await kiln!.advance(frame);
  return seen ? written(await kiln!.picture()) : "";
}

Object.assign(window, { openKiln, nextFrame });
