import { Pilot } from "#/controls/index.ts";
import { Hud } from "#/hud/index.ts";
import type { RoomCard } from "#/net/index.ts";
import { Session } from "#/play/index.ts";
import type { Host, Scene } from "#/play/index.ts";
import type { Quality } from "#/render/index.ts";
import { POST_IDS } from "#/rules/index.ts";
import { mark } from "#/signs/index.ts";
import { Stage } from "#/stage/index.ts";

export interface Means {
  quality: Quality;
  ratio: number;
}

const LONGEST = 0.1;

export class Round {
  readonly #stage: Stage;
  readonly #session: Session;
  readonly #hud: Hud;
  readonly #pilot: Pilot;
  readonly #off = new AbortController();
  readonly #ratio: number;
  #before = 0;
  #begun = false;

  private constructor(app: HTMLElement, stage: Stage, host: Host, card: RoomCard, ratio: number) {
    this.#stage = stage;
    this.#ratio = ratio;
    this.#hud = new Hud();
    this.#pilot = new Pilot(stage.renderer.domElement, this.#hud.buttons, {
      turning: () => stage.chase.turn,
      swing: (turn, tilt, hold) => {
        stage.chase.swing(turn, tilt, hold);
      },
    });
    this.#session = new Session(host, card, () => this.#pilot.sample());
    app.append(this.#hud.root, this.#pilot.touch.root);
    window.addEventListener("resize", this.#sized, { signal: this.#off.signal });
    this.#sized();
  }

  static async open(
    app: HTMLElement,
    host: Host,
    card: RoomCard,
    { quality, ratio }: Means,
  ): Promise<Round> {
    const canvas = document.createElement("canvas");
    app.append(canvas);
    const size = [window.innerWidth, window.innerHeight] as const;
    const { side } = card.seats[card.you]!;
    const stage = await Stage.open(canvas, size, side, quality);
    await document.fonts.ready;
    return new Round(app, stage, host, card, ratio);
  }

  readonly #sized = (): void => {
    this.#stage.size(window.innerWidth, window.innerHeight, this.#ratio);
  };

  update(card: RoomCard): void {
    this.#session.hold(card.held);
  }

  frame(now: number): boolean {
    const secs = Math.min(LONGEST, (now - this.#before) / 1000);
    this.#before = now;
    const scene = this.#session.frame(now);
    if (!scene?.me) return true;
    if (!this.#begun) this.#stage.reset(scene.now);
    this.#begun = true;
    this.#draw(scene, scene.me, secs);
    return scene.now.flow.phase !== "over";
  }

  #draw(scene: Scene, me: NonNullable<Scene["me"]>, secs: number): void {
    const { now, cues, you } = scene;
    this.#stage.play(cues, now);
    this.#hud.hear(cues, now, you);
    this.#pilot.see(now, me);
    this.#pilot.look(secs);
    this.#stage.show(scene, secs, you, me.prey < POST_IDS ? me.prey : null);
    const touching = this.#pilot.device === "touch";
    mark(this.#hud.root, "thumbs", touching);
    mark(this.#pilot.touch.root, "shown", touching);
    this.#hud.show(now, me, this.#stage.chase.turn, (id) => this.#stage.above(id), secs);
    this.#stage.render();
  }

  close(): void {
    this.#off.abort();
    this.#pilot.close();
    this.#hud.root.remove();
  }
}
