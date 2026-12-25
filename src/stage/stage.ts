import { WebGPURenderer } from "three/webgpu";
import type { Aim } from "#/effects/index.ts";
import { LAMP } from "#/gloss/index.ts";
import type { Scene } from "#/play/index.ts";
import { AKA } from "#/rules/index.ts";
import type { Arena, HeroId, Side } from "#/rules/index.ts";
import { Eye } from "./eye.ts";
import type { Shot } from "./eye.ts";
import { Pace } from "./pace.ts";
import { portrait } from "./portrait.ts";
import { Set } from "./set.ts";

export type Grade = "auto" | "fine" | "light";

export class Stage {
  readonly renderer: WebGPURenderer;
  #eye = new Eye(AKA);
  #set: Set | undefined;
  #size = { width: 1, height: 1 };
  #grade: Grade = "auto";
  #pace = new Pace(1);
  #pinned: number | undefined;
  readonly #portraits = new Map<string, Promise<string>>();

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

  async dress(arena: Arena, side: Side): Promise<void> {
    this.#set?.close();
    const eye = new Eye(side);
    this.#eye = eye;
    this.#set = new Set(arena, () => eye.turn);
    this.#lay();
    await this.renderer.compileAsync(this.#set.space, eye.camera);
  }

  grade(grade: Grade): void {
    this.#grade = grade;
    this.#pace = new Pace(grade === "light" ? 1 : Math.min(2, window.devicePixelRatio));
    this.#lay();
  }

  fit(width: number, height: number, pinned?: number): void {
    this.#size = { width, height };
    this.#pinned = pinned;
    this.grade(this.#grade);
  }

  #lay(): void {
    const { width, height } = this.#size;
    this.renderer.setPixelRatio(this.#pinned ?? this.#pace.ratio);
    this.renderer.setSize(width, height, false);
    this.#eye.fit(width, height);
    LAMP.set(-Math.sin(this.#eye.turn), Math.cos(this.#eye.turn));
  }

  play(scene: Scene, secs: number, focus: { x: number; z: number } | Shot, aim?: Aim): void {
    this.#set?.play(scene, secs, aim);
    if ("far" in focus) this.#eye.hold(focus);
    else this.#eye.follow(focus.x, focus.z, secs);
  }

  show(now?: number): void {
    if (now !== undefined && this.#grade !== "fine" && this.#pace.beat(now)) this.#lay();
    if (this.#set) this.renderer.render(this.#set.space, this.#eye.camera);
  }

  portrait(hero: HeroId, side: Side): Promise<string> {
    const key = hero + side.toString();
    const kept = this.#portraits.get(key) ?? portrait(this.renderer, hero, side);
    this.#portraits.set(key, kept);
    return kept;
  }
}
