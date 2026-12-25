import { Pilot } from "#/controls/index.ts";
import { Hud } from "#/hud/index.ts";
import { Match } from "#/reel/index.ts";
import type { Card } from "#/reel/index.ts";
import type { Quality } from "#/render/index.ts";
import { DAY, TICKS } from "#/rules/index.ts";
import type { HeroState, OwnState } from "#/rules/index.ts";
import { mark } from "#/signs/index.ts";
import { Stage } from "#/stage/index.ts";

export interface Means {
  quality: Quality;
  ratio: number;
}

const YOU = 0;
const LONGEST = 0.1;

export class Round {
  readonly #stage: Stage;
  readonly #match: Match;
  readonly #hud: Hud;
  readonly #pilot: Pilot;
  readonly #off = new AbortController();
  readonly #ratio: number;
  #share = 0;
  #before = 0;
  #over = false;

  private constructor(app: HTMLElement, stage: Stage, card: Card, ratio: number) {
    this.#stage = stage;
    this.#ratio = ratio;
    this.#hud = new Hud();
    this.#pilot = new Pilot(stage.renderer.domElement, this.#hud.buttons, stage.chase);
    this.#match = Match.of(card, { seat: YOU, sample: () => this.#pilot.sample() });
    app.append(this.#hud.root, this.#pilot.touch.root);
    stage.reset(this.#match.now);
    window.addEventListener("resize", this.#sized, { signal: this.#off.signal });
    this.#sized();
  }

  static async open(app: HTMLElement, card: Card, { quality, ratio }: Means): Promise<Round> {
    const canvas = document.createElement("canvas");
    app.append(canvas);
    const size = [window.innerWidth, window.innerHeight] as const;
    const stage = await Stage.open(canvas, size, 0, "day", quality);
    await document.fonts.ready;
    return new Round(app, stage, card, ratio);
  }

  readonly #sized = (): void => {
    this.#stage.size(window.innerWidth, window.innerHeight, this.#ratio);
  };

  #turn(): void {
    const { now } = this.#match;
    this.#pilot.see(now, now.heroes[YOU]!);
    const cues = this.#match.step();
    this.#stage.play(cues, this.#match.now);
    this.#hud.hear(cues, this.#match.now, YOU);
  }

  frame(now: number): boolean {
    const secs = Math.min(LONGEST, (now - this.#before) / 1000);
    this.#before = now;
    this.#share += secs * TICKS;
    while (this.#share > 1) {
      this.#turn();
      this.#share -= 1;
    }
    this.#pilot.look(secs);
    const { was, now: seen } = this.#match;
    const me = seen.heroes[YOU]! as HeroState & OwnState;
    this.#stage.show(
      { was, now: seen, share: this.#share },
      secs,
      YOU,
      me.prey < 16 ? me.prey : null,
    );
    const touching = this.#pilot.device === "touch";
    mark(this.#hud.root, "thumbs", touching);
    mark(this.#pilot.touch.root, "shown", touching);
    this.#hud.show(seen, me, this.#stage, secs);
    this.#stage.render();
    this.#over ||= seen.flow.phase === "over" || seen.flow.clock > DAY.end + 30;
    return !this.#over;
  }

  close(): void {
    this.#off.abort();
    this.#pilot.close();
    this.#hud.root.remove();
  }
}
