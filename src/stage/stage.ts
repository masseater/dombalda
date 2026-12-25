import { WebGPURenderer } from "three/webgpu";
import type { Aim } from "#/effects/index.ts";
import { LAMP } from "#/gloss/index.ts";
import type { Scene } from "#/play/index.ts";
import { AKA } from "#/rules/index.ts";
import type { Arena, Side } from "#/rules/index.ts";
import { Eye } from "./eye.ts";
import type { Shot } from "./eye.ts";
import { Set } from "./set.ts";

export class Stage {
  readonly renderer: WebGPURenderer;
  #eye = new Eye(AKA);
  #set: Set | undefined;
  #size = { width: 1, height: 1, ratio: 1 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGPURenderer({ canvas, antialias: true });
  }

  get eye(): Eye {
    return this.#eye;
  }

  async open(): Promise<void> {
    await Promise.all([
      this.renderer.init(),
      document.fonts.load('112px "Dela Gothic One"', "紅白"),
    ]);
  }

  dress(arena: Arena, side: Side): void {
    this.#set?.close();
    const eye = new Eye(side);
    this.#eye = eye;
    this.#set = new Set(arena, () => eye.turn);
    this.fit(this.#size.width, this.#size.height, this.#size.ratio);
  }

  fit(width: number, height: number, ratio: number): void {
    this.#size = { width, height, ratio };
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.#eye.fit(width, height);
    LAMP.set(-Math.sin(this.#eye.turn), Math.cos(this.#eye.turn));
  }

  play(scene: Scene, secs: number, focus: { x: number; z: number } | Shot, aim?: Aim): void {
    this.#set?.play(scene, secs, aim);
    if ("far" in focus) this.#eye.hold(focus);
    else this.#eye.follow(focus.x, focus.z, secs);
  }

  show(): void {
    if (this.#set) this.renderer.render(this.#set.space, this.#eye.camera);
  }
}
