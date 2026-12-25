import "#/type/index.ts";
import { Hud } from "#/hud/index.ts";
import { Match } from "#/reel/index.ts";
import type { Card, Trial } from "#/reel/index.ts";
import type { Quality } from "#/render/index.ts";
import { TICKS } from "#/rules/index.ts";
import type { HeroState, OwnState } from "#/rules/index.ts";
import type { Hour } from "#/sky/index.ts";
import { Stage } from "#/stage/index.ts";
import type { Orbit } from "#/stage/index.ts";
import type { WebGPURenderer } from "three/webgpu";

interface Take {
  width: number;
  height: number;
  you: number;
  hour?: Hour;
  quality: Quality;
  ratio?: number;
  orbit?: Orbit;
  hud?: boolean;
  card?: Card;
  trial?: Trial;
}

interface Beat {
  own: number;
  whole: number;
  calls: number;
  triangles: number;
}

const WARM = 60;
const stopwatch = performance.now.bind(performance);

async function drained({ backend }: WebGPURenderer): Promise<void> {
  if ("device" in backend) await (backend.device as GPUDevice).queue.onSubmittedWorkDone();
  else {
    const { gl } = backend as unknown as { gl: WebGL2RenderingContext };
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }
}

class Film {
  readonly stage: Stage;
  readonly #match: Match;
  readonly #you: number;
  readonly #hud: Hud | undefined;
  #share = 0;
  #clock = 0;

  constructor(stage: Stage, match: Match, you: number, hud: Hud | undefined) {
    this.stage = stage;
    this.#hud = hud;
    this.#match = match;
    this.#you = you;
    stage.reset(match.now);
    performance.now = () => this.#clock;
  }

  #turn(seen: boolean): void {
    const cues = this.#match.step();
    if (!seen) return;
    this.stage.play(cues, this.#match.now);
    this.#hud?.hear(cues, this.#match.now, this.#you);
  }

  #draw(secs: number): void {
    this.#clock += secs * 1000;
    const { was, now } = this.#match;
    const { prey } = now.heroes[this.#you]!;
    this.stage.show({ was, now, share: this.#share }, secs, this.#you, prey < 16 ? prey : null);
    this.#hud?.show(
      now,
      now.heroes[this.#you]! as HeroState & OwnState,
      this.stage.chase.turn,
      (id) => this.stage.above(id),
      secs,
    );
  }

  async seek(tick: number): Promise<object> {
    if (this.#match.now.tick < tick - WARM) {
      while (this.#match.now.tick < tick - WARM) this.#turn(false);
      this.stage.reset(this.#match.now);
    }
    while (this.#match.now.tick < tick) {
      this.#turn(true);
      this.#share = 1;
      this.#draw(1 / TICKS);
    }
    return await this.#shown();
  }

  #run(secs: number): void {
    this.#share += secs * TICKS;
    while (this.#share > 1) {
      this.#turn(true);
      this.#share -= 1;
    }
    this.#draw(secs);
  }

  skip(frames: number, secs: number): void {
    for (let frame = 0; frame < frames; frame++) this.#run(secs);
  }

  async roll(secs: number): Promise<object> {
    this.#run(secs);
    return await this.#shown();
  }

  async rehearse(): Promise<number> {
    const from = stopwatch();
    await this.stage.rehearse(this.#match.now.heroes);
    return stopwatch() - from;
  }

  async gauge(count: number): Promise<Beat[]> {
    const { renderer } = this.stage;
    renderer.info.autoReset = false;
    const beats: Beat[] = [];
    for (let frame = 0; frame < count; frame++) {
      await new Promise(requestAnimationFrame);
      renderer.info.reset();
      const from = stopwatch();
      this.#run(1 / 60);
      this.stage.render();
      const own = stopwatch() - from;
      const { drawCalls: calls, triangles } = renderer.info.render;
      await drained(renderer);
      beats.push({ own, whole: stopwatch() - from, calls, triangles });
    }
    return beats;
  }

  async #shown(): Promise<object> {
    this.stage.render();
    await this.stage.ready();
    const { flow, heroes, tick } = this.#match.now;
    const { act, step, since, mass, kills, deaths } = heroes[this.#you]!;
    const clock = Math.round(flow.clock * 10) / 10;
    return { tick, clock, act, step, since, mass: Math.round(mass), kills, deaths };
  }
}

async function open(take: Take): Promise<void> {
  const canvas = document.querySelector("canvas")!;
  const match = take.trial ? Match.trial(take.trial) : Match.of(take.card!);
  const { side } = match.now.heroes[take.you]!;
  const size = [take.width, take.height] as const;
  const stage = await Stage.open(canvas, size, side, take.quality, take.hour);
  if (take.ratio) stage.size(take.width, take.height, take.ratio);
  stage.chase.orbit = take.orbit ?? null;
  const hud = take.hud ? new Hud() : undefined;
  if (hud) document.body.append(hud.root);
  await document.fonts.ready;
  Object.assign(window, { film: new Film(stage, match, take.you, hud) });
}

Object.assign(window, { openFilm: open });
