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

interface Take {
  width: number;
  height: number;
  you: number;
  hour?: Hour;
  quality: Quality;
  orbit?: Orbit;
  hud?: boolean;
  card?: Card;
  trial?: Trial;
}

const WARM = 60;

class Film {
  readonly stage: Stage;
  readonly #match: Match;
  readonly #you: number;
  readonly #hud: Hud | undefined;
  #share = 0;

  constructor(stage: Stage, match: Match, you: number, hud: Hud | undefined) {
    this.stage = stage;
    this.#hud = hud;
    this.#match = match;
    this.#you = you;
    stage.reset(match.now);
  }

  #turn(seen: boolean): void {
    const cues = this.#match.step();
    if (!seen) return;
    this.stage.play(cues, this.#match.now);
    this.#hud?.hear(cues, this.#match.now, this.#you);
  }

  #draw(secs: number): void {
    const { was, now } = this.#match;
    const { prey } = now.heroes[this.#you]!;
    this.stage.show({ was, now, share: this.#share }, secs, this.#you, prey < 16 ? prey : null);
    this.#hud?.show(now, now.heroes[this.#you]! as HeroState & OwnState, this.stage, secs);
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

  async roll(secs: number): Promise<object> {
    this.#share += secs * TICKS;
    while (this.#share > 1) {
      this.#turn(true);
      this.#share -= 1;
    }
    this.#draw(secs);
    return await this.#shown();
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
  stage.chase.orbit = take.orbit ?? null;
  const hud = take.hud ? new Hud() : undefined;
  if (hud) document.body.append(hud.root);
  await document.fonts.ready;
  Object.assign(window, { film: new Film(stage, match, take.you, hud) });
}

Object.assign(window, { openFilm: open });
