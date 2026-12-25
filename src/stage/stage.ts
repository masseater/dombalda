import { LinearSRGBColorSpace, WebGPURenderer } from "three/webgpu";
import type { Object3D } from "three/webgpu";
import { befriend } from "#/effects/index.ts";
import type { Aim } from "#/effects/index.ts";
import { LAMP, lampPower } from "#/gloss/index.ts";
import type { Scene } from "#/play/index.ts";
import { chase, ease } from "#/math.ts";
import { written } from "#/pot/index.ts";
import { AKA, FLOW_RULE, TICKS } from "#/rules/index.ts";
import type { Arena, HeroId, Side } from "#/rules/index.ts";
import { Eye } from "./eye.ts";
import type { Shot, Sweep } from "./eye.ts";
import { Finale } from "./finale.ts";
import { Pace } from "./pace.ts";
import { portrait } from "./portrait.ts";
import { Set } from "./set.ts";

export type Grade = "auto" | "fine" | "light";

const ARRIVE = 0.3;
const HEAVE = 2.8;
const SPARE = 6;
const RUSH = 30;
const SHARE = 0.4;

export class Stage {
  readonly renderer: WebGPURenderer;
  #eye = new Eye(AKA);
  #set: Set | undefined;
  #front = Promise.resolve();
  #whole = Promise.resolve();
  #waiting = 0;
  #size = { width: 1, height: 1 };
  #grade: Grade = "auto";
  #pace = new Pace(1);
  #pinned: number | undefined;
  #sway = 1;
  #gaze = 0;
  #finale: Finale | undefined;
  readonly #portraits = new Map<string, Promise<string>>();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGPURenderer({ canvas, antialias: true });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
  }

  get eye(): Eye {
    return this.#eye;
  }

  async open(): Promise<void> {
    await Promise.all([
      this.renderer.init(),
      document.fonts.load('112px "Dela Gothic One"', "紅白"),
      written(),
    ]);
  }

  async dress(arena: Arena, side: Side, hurried = false): Promise<void> {
    this.#eye = new Eye(side);
    this.#eye.tremor.share = this.#sway;
    this.#finale = undefined;
    this.#gaze = 0;
    if (this.#set?.arena === arena) this.#set.renew();
    else this.#build(arena);
    this.#lay();
    this.#waiting++;
    await (hurried ? this.#front : this.#whole);
    this.#waiting--;
  }

  #build(arena: Arena): void {
    const set = new Set(arena, () => this.#eye);
    this.#set = set;
    this.#front = this.#worked(set.cast()).then(() => this.#compiled(set.space));
    this.#whole = this.#front
      .then(() => this.#worked(set.furnish()))
      .then(() => this.#compiled(set.space));
  }

  async #worked(job: Generator<void>): Promise<void> {
    let since = performance.now();
    let spare = SPARE;
    while (!job.next().done) {
      const now = performance.now();
      if (now - since < (this.#waiting > 0 ? RUSH : spare)) continue;
      await new Promise((resolve) => {
        if (this.#waiting > 0) setTimeout(resolve);
        else requestAnimationFrame(resolve);
      });
      since = performance.now();
      spare = Math.max(SPARE, (since - now) * SHARE);
    }
  }

  async #compiled(space: Object3D): Promise<void> {
    const hidden: Object3D[] = [];
    const culled: Object3D[] = [];
    space.traverse((each) => {
      if (!each.visible) hidden.push(each);
      if (each.frustumCulled) culled.push(each);
      each.visible = true;
      each.frustumCulled = false;
    });
    const compiled = this.renderer.compileAsync(space, this.#eye.camera);
    for (const each of hidden) each.visible = false;
    for (const each of culled) each.frustumCulled = true;
    await compiled;
  }

  grade(grade: Grade): void {
    this.#grade = grade;
    this.#pace = new Pace(grade === "light" ? 1 : Math.min(2, window.devicePixelRatio));
    this.#lay();
  }

  sway(share: number): void {
    this.#sway = share;
    this.#eye.tremor.share = share;
  }

  lamp(share: number): void {
    lampPower.value = share;
  }

  allies(color: string): void {
    befriend(color);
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
    for (const cue of scene.cues)
      if (cue.kind === "fall" && (cue.by === scene.you || cue.to === scene.you)) this.#eye.punch();
    this.#look(scene, secs, focus);
    this.#set?.play(scene, Math.min(0.1, secs), aim);
  }

  #look(scene: Scene, secs: number, focus: { x: number; z: number } | Shot): void {
    if ("far" in focus) {
      this.#eye.hold(focus, secs);
      return;
    }
    const { flow } = scene;
    if (flow.phase === "over") {
      this.#finale ??= new Finale(this.#eye.turn);
      this.#eye.hold(this.#finale.step(scene, secs), secs);
      return;
    }
    const plucked =
      (flow.hashi === "snap" || flow.hashi === "lift") && flow.hashiPrey === scene.you;
    this.#gaze = chase(this.#gaze, plucked ? 1 : 0, plucked ? 3.2 : 6, secs);
    const spot = plucked ? { x: flow.hashiX, z: flow.hashiZ } : focus;
    this.#eye.follow(spot.x, spot.z, secs, this.#sweep(scene));
  }

  #sweep({ flow, tick, arena }: Scene): Sweep {
    const gaze = this.#gaze;
    if (flow.phase === "ready") {
      const share = (tick / TICKS - ARRIVE) / (FLOW_RULE.ready - ARRIVE - 0.4);
      return { gaze, wide: 1 - ease(share) };
    }
    const heave = flow.phase === "shime" ? (flow.clock - arena.times.shime) / HEAVE : 1;
    return { gaze, wide: heave < 1 ? 0.3 * Math.sin(Math.max(0, heave) * Math.PI) ** 2 : 0 };
  }

  show(now?: number): void {
    if (now !== undefined && this.#grade !== "fine" && this.#pace.beat(now)) this.#lay();
    if (this.#set) this.renderer.render(this.#set.space, this.#eye.camera);
  }

  portrait(hero: HeroId, side: Side, done = 74): Promise<string> {
    const key = [hero, side, done].join();
    const kept = this.#portraits.get(key) ?? portrait(this.renderer, hero, side, done);
    this.#portraits.set(key, kept);
    return kept;
  }
}
