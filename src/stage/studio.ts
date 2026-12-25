import { PerspectiveCamera, RenderTarget, Scene as Space } from "three/webgpu";
import type { WebGPURenderer } from "three/webgpu";
import { puppetFor } from "#/figures/index.ts";
import { LAMP, lampPower } from "#/gloss/index.ts";
import { Tableau } from "#/play/index.ts";
import type { HeroId, Side } from "#/rules/index.ts";

const SIZE = 256;
const FILL = 0.82;
const STRAY = 0.012;
const FOV = 22;
const FAR = 26;
const LIFT = 4;
const HEART = 2;

interface Sitting {
  done: number;
  face: number;
  above: number;
  roll: number;
  lamp: number;
}

const SITTINGS: Readonly<Record<HeroId, Sitting>> = {
  ebi: { done: 90, face: 0.6, above: 0.35, roll: 0.42, lamp: 0.6 },
  negi: { done: 90, face: 0.7, above: 0.2, roll: 0.62, lamp: 0.6 },
  tofu: { done: 90, face: 0.9, above: 0.5, roll: 0, lamp: 0.6 },
  gyu: { done: 32, face: 0.85, above: 0.3, roll: 0, lamp: 0.6 },
  mochi: { done: 90, face: 1, above: 0.4, roll: 0, lamp: 0.6 },
  hamaguri: { done: 90, face: 1.2, above: 0.35, roll: 0, lamp: 0.6 },
  shiitake: { done: 90, face: 1.2, above: 0.5, roll: 0, lamp: 0.6 },
  kani: { done: 90, face: 1.32, above: 0.8, roll: 0, lamp: 0.6 },
};

function spanOf(mass: readonly number[]): [number, number] {
  const stray = mass.reduce((sum, each) => sum + each, 0) * STRAY;
  const edge = (line: readonly number[]) => {
    let sum = 0;
    return line.findIndex((each) => (sum += each) > stray);
  };
  return [edge(mass), mass.length - edge(mass.toReversed())];
}

function bared({ data }: ImageData): void {
  for (let at = 0; at < data.length; at += 4) {
    const bare = 255 / Math.max(1, data[at + 3]!);
    data[at]! *= bare;
    data[at + 1]! *= bare;
    data[at + 2]! *= bare;
  }
}

async function printed(image: ImageData): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.getContext("2d", { willReadFrequently: true })!.putImageData(image, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve);
  });
  return URL.createObjectURL(blob!);
}

export class Studio {
  readonly #renderer: WebGPURenderer;
  readonly #space = new Space();
  readonly #camera = new PerspectiveCamera(FOV, 1, 1, 60);
  readonly #target = new RenderTarget(SIZE, SIZE, { samples: 4 });
  readonly #kept = new Map<string, Promise<string>>();
  #last: Promise<unknown> = Promise.resolve();

  constructor(renderer: WebGPURenderer) {
    this.#renderer = renderer;
  }

  portrait(hero: HeroId, side: Side): Promise<string> {
    const key = `${hero}${side}`;
    const kept = this.#kept.get(key);
    if (kept) return kept;
    const taken = this.#last.then(async () => await this.#take(hero, side));
    this.#kept.set(key, taken);
    this.#last = taken;
    return taken;
  }

  async #take(hero: HeroId, side: Side): Promise<string> {
    const { done, face, above, roll, lamp } = SITTINGS[hero];
    const [model] = new Tableau().at(0, [{ hero, side, x: 0, z: 0, face, done }]).heroes;
    const figure = puppetFor(hero, side);
    figure.pose(model!, 0, 1, { mood: "play", aura: "none" });
    figure.root.position.y += LIFT;
    const camera = this.#camera;
    camera.clearViewOffset();
    camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    camera.position.set(0, LIFT + HEART + FAR * Math.sin(above), FAR * Math.cos(above));
    camera.lookAt(0, LIFT + HEART, 0);
    this.#space.add(figure.root);
    await this.#aimed(() => this.#renderer.compileAsync(this.#space, camera), lamp);
    const draft = await this.#shot(lamp);
    this.#frame(draft);
    const image = await this.#shot(lamp);
    this.#space.remove(figure.root);
    bared(image);
    return await printed(image);
  }

  #frame({ data }: ImageData): void {
    const line = Array.from({ length: SIZE }, (_, at) => at);
    const [left, right] = spanOf(
      line.map((x) => line.reduce((sum, y) => sum + data[(y * SIZE + x) * 4 + 3]!, 0)),
    );
    const [top, bottom] = spanOf(
      line.map((y) => line.reduce((sum, x) => sum + data[(y * SIZE + x) * 4 + 3]!, 0)),
    );
    const wide = Math.max(right - left, bottom - top) / FILL;
    const [x, y] = [(left + right - wide) / 2, (top + bottom - wide) / 2];
    this.#camera.setViewOffset(SIZE, SIZE, x, y, wide, wide);
  }

  #aimed<T>(job: () => T, lamp: number): T {
    const { x, y } = LAMP;
    const power = lampPower.value;
    LAMP.set(Math.sin(lamp), Math.cos(lamp));
    lampPower.value = 1;
    this.#renderer.setRenderTarget(this.#target);
    const result = job();
    this.#renderer.setRenderTarget(null);
    LAMP.set(x, y);
    lampPower.value = power;
    return result;
  }

  async #shot(lamp: number): Promise<ImageData> {
    this.#aimed(() => {
      this.#renderer.render(this.#space, this.#camera);
    }, lamp);
    const read = this.#renderer.readRenderTargetPixelsAsync(this.#target, 0, 0, SIZE, SIZE);
    const pixels = (await read) as Uint8Array;
    const image = new ImageData(SIZE, SIZE);
    const wide = SIZE * 4;
    const flipped = "isWebGLBackend" in this.#renderer.backend;
    for (let row = 0; row < SIZE; row++) {
      const from = (flipped ? SIZE - 1 - row : row) * wide;
      image.data.set(pixels.subarray(from, from + wide), row * wide);
    }
    return image;
  }
}
