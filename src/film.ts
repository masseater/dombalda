import "@fontsource/dela-gothic-one/400.css";
import "@fontsource/yusei-magic/400.css";
import type { WebGPURenderer } from "three/webgpu";
import { Touch } from "#/controls/index.ts";
import { Hud } from "#/hud/index.ts";
import { Faces } from "#/paper/index.ts";
import { Tableau } from "#/play/index.ts";
import type { Pose, Scene } from "#/play/index.ts";
import { Broadcast, EyeTrack, glowAt, Rehearsal, trialOf } from "#/reel/index.ts";
import type { Caption, Cut, Drama, Glow, Match, Shown, Track } from "#/reel/index.ts";
import { Captions } from "#/reel/index.page.ts";
import { AKA, POT, TICKS } from "#/rules/index.ts";
import type { HeroId, MobState, Side, Slot } from "#/rules/index.ts";
import { Stage } from "#/stage/index.ts";
import type { Grade, Shot } from "#/stage/index.ts";

const STEP = 1000 / TICKS;
const WARM = 75;

interface Frame {
  width: number;
  height: number;
  ratio: number;
  zoom?: number;
}

interface Take extends Frame {
  hud?: Cut["hud"];
  shot?: Shot;
  track?: Track;
}

interface Still extends Frame {
  shot: Shot;
  poses: readonly Pose[];
  mobs?: MobState[];
  lamp?: number;
}

class Screen {
  readonly stage: Stage;
  readonly #shown: Shown;
  readonly #hud: Hud | undefined;
  readonly #eye: EyeTrack | undefined;
  #scene: Scene | undefined;

  constructor(stage: Stage, shown: Shown, hud: Hud | undefined, track: Track | undefined) {
    this.stage = stage;
    this.#shown = shown;
    this.#hud = hud;
    this.#eye = track && new EyeTrack(track);
  }

  turn(now: number): void {
    this.#shown.beat(now);
    this.#scene = this.#shown.session.frame(now) ?? this.#scene;
  }

  play(now: number, span: number, rolled: number): void {
    const scene = this.#scene;
    if (!scene) return;
    const secs = span / 1000;
    const you = scene.heroes.find((hero) => hero.id === scene.you) ?? { x: 0, z: 0 };
    this.stage.play(scene, secs, this.#eye?.at(rolled, secs, scene) ?? you);
    this.#hud?.draw(scene, this.stage.eye, now);
  }
}

interface Dressing {
  captions: Captions;
  lamp: readonly Glow[];
  from: number;
}

class Film {
  readonly #screens: readonly Screen[];
  readonly #dressing: Dressing | undefined;
  #now = 0;
  #rolled: number;

  constructor(screens: readonly Screen[], dressing?: Dressing) {
    this.#screens = screens;
    this.#dressing = dressing;
    this.#rolled = dressing?.from ?? 0;
  }

  #turn(span: number): void {
    this.#now += span;
    for (const screen of this.#screens) screen.turn(this.#now);
  }

  #play(span: number): void {
    for (const screen of this.#screens) screen.play(this.#now, span, this.#rolled);
  }

  #show(): void {
    const light = glowAt(this.#dressing?.lamp ?? [], this.#rolled);
    for (const { stage } of this.#screens) {
      stage.lamp(light);
      stage.show();
    }
    this.#dressing?.captions.draw(this.#rolled, light);
  }

  seek(tick: number): void {
    const goal = tick * STEP - 1e-6;
    while (this.#now < goal - WARM * STEP) this.#turn(STEP);
    while (this.#now < goal) {
      this.#turn(STEP);
      this.#play(STEP);
    }
    this.#show();
  }

  roll(span: number, speed = 1): void {
    this.#rolled += span / 1000;
    const turns = Math.max(1, Math.ceil((span * speed) / STEP));
    for (let turn = 0; turn < turns; turn++) {
      this.#turn((span * speed) / turns);
      this.#play((span * speed) / turns);
    }
    this.#show();
  }

  async settled(): Promise<void> {
    await Promise.all(portraits);
    const shown = Array.from(document.images).filter((image) => image.src !== "");
    await Promise.all(shown.map(async (image) => await image.decode()));
  }

  async gauge(grade: Grade, from: number, count: number): Promise<object[]> {
    const [{ stage }] = this.#screens as [Screen];
    const { renderer } = stage;
    stage.grade(grade);
    this.seek(from);
    renderer.info.autoReset = false;
    const beats = [];
    for (let frame = 0; frame < count; frame++) {
      renderer.info.reset();
      const began = performance.now();
      this.roll(1000 / 60);
      const own = performance.now() - began;
      const { drawCalls: calls, triangles } = renderer.info.render;
      await drained(renderer);
      const whole = performance.now() - began;
      beats.push({ own, whole, calls, triangles });
      if (frame % 30 === 29) await new Promise(requestAnimationFrame);
    }
    return beats;
  }
}

async function drained({ backend }: WebGPURenderer): Promise<void> {
  if ("device" in backend) await (backend.device as GPUDevice).queue.onSubmittedWorkDone();
  else {
    const { gl } = backend as unknown as { gl: WebGL2RenderingContext };
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }
}

const portraits: Promise<string>[] = [];

function hudOn(stage: Stage, { width, height, ratio, zoom = 1 }: Frame): Hud {
  const faces = new Faces((hero, side) => {
    const portrait = stage.portrait(hero, side);
    portraits.push(portrait);
    return portrait;
  });
  const device = width < 1000 ? "touch" : "desk";
  const hud = new Hud({ touch: new Touch(), device, pick: () => {} }, faces);
  hud.fit(width, height, ratio * zoom);
  return hud;
}

async function lettered(): Promise<void> {
  await Promise.all([
    document.fonts.load('16px "Yusei Magic"', "生煮食¥0123456789"),
    document.fonts.load('16px "Dela Gothic One"', "0123456789生煮食"),
  ]);
}

async function dressed(pane: HTMLElement, frame: Frame, side: Side): Promise<Stage> {
  const { width, height, ratio, zoom = 1 } = frame;
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "display:block;width:100%;height:100%";
  pane.style.cssText = `position:relative;overflow:hidden;width:${width}px;height:${height}px;zoom:${zoom}`;
  pane.append(canvas);
  document.querySelector("#app")!.append(pane);
  const stage = new Stage(canvas);
  await stage.open();
  await lettered();
  stage.fit(width, height, ratio * zoom);
  await stage.dress(POT, side);
  return stage;
}

function cleared(): HTMLElement {
  document.body.style.margin = "0";
  const app = document.querySelector<HTMLElement>("#app")!;
  app.replaceChildren();
  return app;
}

async function openStill(plan: Still): Promise<void> {
  cleared();
  const stage = await dressed(document.createElement("div"), plan, AKA);
  stage.lamp(plan.lamp ?? 1);
  const tableau = new Tableau();
  for (let tick = 1; tick <= 40; tick++)
    stage.play(tableau.at(tick, plan.poses, plan.mobs), 1 / TICKS, plan.shot);
  stage.show();
}

async function screened(shown: Shown, take: Take): Promise<Screen> {
  const pane = document.createElement("div");
  const stage = await dressed(pane, take, shown.side);
  const hud = take.hud ? hudOn(stage, take) : undefined;
  if (hud) pane.append(hud.root);
  const track = take.track ?? (take.shot && { keys: [{ ...take.shot, at: 0 }] });
  return new Screen(stage, shown, hud, track);
}

async function openFilm(take: Take & Match): Promise<void> {
  cleared();
  window.film = new Film([await screened(new Broadcast(take), take)]);
}

async function openDrama(take: Take & { drama: Drama }): Promise<void> {
  cleared();
  window.film = new Film([await screened(new Rehearsal(take.drama), take)]);
}

async function openTrial(take: Take & { trial: readonly [HeroId, Slot] }): Promise<void> {
  await openDrama({ ...take, drama: trialOf(...take.trial) });
}

interface Cutting {
  takes: readonly (Take & ({ drama: Drama } | { match: Match }))[];
  captions: readonly Caption[];
  lamp: readonly Glow[];
  from: number;
}

async function openCut({ takes, captions, lamp, from }: Cutting): Promise<void> {
  const app = cleared();
  const screens = [];
  for (const take of takes)
    screens.push(
      await screened("drama" in take ? new Rehearsal(take.drama) : new Broadcast(take.match), take),
    );
  app.classList.toggle("strips", takes.length > 1);
  app.classList.toggle("tags", takes[0]?.hud === "tags");
  const layer = new Captions(captions);
  app.append(layer.root);
  window.film = new Film(screens, { captions: layer, lamp, from });
}

declare global {
  interface Window {
    film: Film;
    openFilm: typeof openFilm;
    openDrama: typeof openDrama;
    openTrial: typeof openTrial;
    openStill: typeof openStill;
    openCut: typeof openCut;
  }
}

window.openFilm = openFilm;
window.openDrama = openDrama;
window.openTrial = openTrial;
window.openStill = openStill;
window.openCut = openCut;
