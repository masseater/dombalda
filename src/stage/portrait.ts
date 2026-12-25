import { PerspectiveCamera, RenderTarget, Scene as Space, SRGBColorSpace } from "three/webgpu";
import type { WebGPURenderer } from "three/webgpu";
import { puppetFor } from "#/figures/index.ts";
import { kitOf } from "#/heroes/index.ts";
import { Tableau } from "#/play/index.ts";
import type { HeroId, Side } from "#/rules/index.ts";

const SIZE = 256;
const FOV = 26;
const GAMMA = 1 / 2.2;

function rows(pixels: Uint8Array, upsideDown: boolean): Uint8ClampedArray<ArrayBuffer> {
  const image = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    const from = (upsideDown ? SIZE - 1 - y : y) * SIZE * 4;
    for (let x = 0; x < SIZE * 4; x += 4) {
      const alpha = pixels[from + x + 3]!;
      if (alpha === 0) continue;
      const bare = (255 / alpha) ** GAMMA;
      const to = y * SIZE * 4 + x;
      image[to] = pixels[from + x]! * bare;
      image[to + 1] = pixels[from + x + 1]! * bare;
      image[to + 2] = pixels[from + x + 2]! * bare;
      image[to + 3] = alpha;
    }
  }
  return image;
}

export async function portrait(
  renderer: WebGPURenderer,
  hero: HeroId,
  side: Side,
  done: number,
): Promise<string> {
  const { high } = kitOf(hero).body;
  const [model] = new Tableau().at(0, [{ hero, side, x: 0, z: 0, face: 1.05, done }]).heroes;
  const figure = puppetFor(hero, side);
  figure.pose(model!, 0, 1, { mood: "play", aura: "none" });
  const space = new Space();
  space.add(figure.root);
  const camera = new PerspectiveCamera(FOV, 1, 0.5, 80);
  const far = (high * 0.72) / Math.tan((FOV * Math.PI) / 360);
  camera.position.set(0, high * 0.5 + far * 0.26, far * 0.96);
  camera.lookAt(0, high * 0.5, 0);
  const target = new RenderTarget(SIZE, SIZE, { samples: 4, colorSpace: SRGBColorSpace });
  renderer.setRenderTarget(target);
  renderer.render(space, camera);
  renderer.setRenderTarget(null);
  const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE);
  target.dispose();
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const flat = rows(pixels as Uint8Array, "isWebGLBackend" in renderer.backend);
  canvas.getContext("2d")!.putImageData(new ImageData(flat, SIZE, SIZE), 0, 0);
  return canvas.toDataURL();
}
