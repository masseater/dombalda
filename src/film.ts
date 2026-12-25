import "@fontsource/dela-gothic-one/400.css";
import "@fontsource/yusei-magic/400.css";
import type { WebGPURenderer } from "three/webgpu";
import { Touch } from "#/controls/index.ts";
import { Hud } from "#/hud/index.ts";
import { Tableau } from "#/play/index.ts";
import type { Pose, Scene } from "#/play/index.ts";
import { Broadcast, EyeTrack, Rehearsal, trialOf } from "#/reel/index.ts";
import type { Drama, Match, Shown, Track } from "#/reel/index.ts";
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
}

interface Take extends Frame {
  hud: boolean;
  shot?: Shot;
  track?: Track;
}

interface Still extends Frame {
  shot: Shot;
  poses: readonly Pose[];
  mobs?: MobState[];
}

class Film {
  readonly #shown: Shown;
  readonly #stage: Stage;
  readonly #hud: Hud | undefined;
  readonly #eye: EyeTrack | undefined;
  #now = 0;
  #rolled = 0;
  #scene: Scene | undefined;

  constructor(stage: Stage, shown: Shown, hud: Hud | undefined, track: Track | undefined) {
    this.#stage = stage;
    this.#shown = shown;
    this.#hud = hud;
    this.#eye = track && new EyeTrack(track);
  }

  #turn(span: number): void {
    this.#now += span;
    this.#shown.beat(this.#now);
    this.#scene = this.#shown.session.frame(this.#now) ?? this.#scene;
  }

  #play(span: number): void {
    const scene = this.#scene;
    if (!scene) return;
    const secs = span / 1000;
    const you = scene.heroes.find((hero) => hero.id === scene.you) ?? { x: 0, z: 0 };
    const focus = this.#eye?.at(this.#rolled, secs, scene) ?? you;
    this.#stage.play(scene, secs, focus);
    this.#hud?.draw(scene, this.#stage.eye, this.#now);
  }

  seek(tick: number): void {
    const goal = tick * STEP - 1e-6;
    while (this.#now < goal - WARM * STEP) this.#turn(STEP);
    while (this.#now < goal) {
      this.#turn(STEP);
      this.#play(STEP);
    }
    this.#stage.show();
  }

  roll(span: number, speed = 1): void {
    this.#rolled += span / 1000;
    this.#turn(span * speed);
    this.#play(span * speed);
    this.#stage.show();
  }

  async gauge(grade: Grade, from: number, count: number): Promise<object[]> {
    const { renderer } = this.#stage;
    this.#stage.grade(grade);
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

function hudFor(take: Take): Hud | undefined {
  if (!take.hud) return undefined;
  const device = take.width < 1000 ? "touch" : "desk";
  return new Hud({ touch: new Touch(), device, pick: () => {} });
}

async function dressed(frame: Frame, side: Side, hud?: Hud): Promise<Stage> {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "display:block;width:100%;height:100%";
  const app = document.querySelector<HTMLElement>("#app")!;
  app.style.cssText = `position:relative;width:${frame.width}px;height:${frame.height}px`;
  document.body.style.margin = "0";
  app.replaceChildren(canvas, ...(hud ? [hud.root] : []));
  const stage = new Stage(canvas);
  await stage.open();
  await Promise.all([
    document.fonts.load('16px "Yusei Magic"', "生煮食¥0123456789"),
    document.fonts.load('16px "Dela Gothic One"', "0123456789生煮食"),
  ]);
  stage.fit(frame.width, frame.height, frame.ratio);
  await stage.dress(POT, side);
  hud?.fit(frame.width, frame.height, frame.ratio);
  return stage;
}

async function openStill(plan: Still): Promise<void> {
  const stage = await dressed(plan, AKA);
  const tableau = new Tableau();
  for (let tick = 1; tick <= 40; tick++)
    stage.play(tableau.at(tick, plan.poses, plan.mobs), 1 / TICKS, plan.shot);
  stage.show();
}

async function open(shown: Shown, take: Take): Promise<void> {
  const hud = hudFor(take);
  const stage = await dressed(take, shown.side, hud);
  const track = take.track ?? (take.shot && { keys: [{ ...take.shot, at: 0 }] });
  window.film = new Film(stage, shown, hud, track);
}

async function openFilm(take: Take & Match): Promise<void> {
  await open(new Broadcast(take), take);
}

async function openDrama(take: Take & { drama: Drama }): Promise<void> {
  await open(new Rehearsal(take.drama), take);
}

async function openTrial(take: Take & { trial: readonly [HeroId, Slot] }): Promise<void> {
  await open(new Rehearsal(trialOf(...take.trial)), take);
}

declare global {
  interface Window {
    film: Film;
    openFilm: typeof openFilm;
    openDrama: typeof openDrama;
    openTrial: typeof openTrial;
    openStill: typeof openStill;
  }
}

window.openFilm = openFilm;
window.openDrama = openDrama;
window.openTrial = openTrial;
window.openStill = openStill;
