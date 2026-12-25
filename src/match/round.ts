import { Pilot } from "#/controls/index.ts";
import { Fit } from "#/frames/index.ts";
import { Hud } from "#/hud/index.ts";
import type { RoomCard } from "#/net/index.ts";
import { Session } from "#/play/index.ts";
import type { Host, Scene } from "#/play/index.ts";
import type { Quality } from "#/render/index.ts";
import { POST_IDS } from "#/rules/index.ts";
import type { Snapshot } from "#/rules/index.ts";
import { mark } from "#/signs/index.ts";
import { Stage } from "#/stage/index.ts";

const LONGEST = 0.1;
const FINEST = 1440;
const KEPT = "dombalda.fit";
const LINGERS = { felled: 9, called: 3 } as const;

export class Round {
  readonly #stage: Stage;
  readonly #session: Session;
  readonly #hud: Hud;
  readonly #pilot: Pilot;
  readonly #off = new AbortController();
  readonly #fit = new Fit(Number(localStorage.getItem(KEPT)));
  #before = 0;
  #begun = false;
  #ended = 0;

  private constructor(app: HTMLElement, stage: Stage, host: Host, card: RoomCard) {
    this.#stage = stage;
    this.#hud = new Hud();
    this.#pilot = new Pilot(stage.renderer.domElement, this.#hud.buttons, {
      turning: () => stage.chase.turn,
      held: () => stage.chase.held,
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
    quality: Quality,
  ): Promise<Round> {
    const canvas = document.createElement("canvas");
    app.append(canvas);
    const size = [window.innerWidth, window.innerHeight] as const;
    const { side } = card.seats[card.you]!;
    const stage = await Stage.open(canvas, size, side, quality);
    const round = new Round(app, stage, host, card);
    await Promise.all([stage.rehearse(card.seats), document.fonts.ready]);
    return round;
  }

  readonly #sized = (): void => {
    const [wide, high] = [window.innerWidth, window.innerHeight];
    const ratio = Math.min(devicePixelRatio, Math.max(1, FINEST / high));
    this.#stage.size(wide, high, ratio, this.#fit.scale(wide * high * ratio * ratio));
  };

  update(card: RoomCard): void {
    this.#session.hold(card.held);
  }

  frame(now: number): boolean {
    const [gap, began] = [now - this.#before, performance.now()];
    const secs = Math.min(LONGEST, gap / 1000);
    this.#before = now;
    const scene = this.#session.frame(now);
    if (!scene?.me) return true;
    if (!this.#begun) this.#stage.reset(scene.now);
    this.#begun = true;
    this.#draw(scene, scene.me, secs);
    if (this.#fit.feed(gap, performance.now() - began)) this.#sized();
    return this.#goes(scene.now, secs);
  }

  #goes({ flow, posts }: Snapshot, secs: number): boolean {
    if (flow.phase !== "over") return true;
    this.#ended += secs;
    const felled = posts.some(({ post, hp }) => post === "tower" && hp <= 0);
    return this.#ended < (felled ? LINGERS.felled : LINGERS.called);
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
    localStorage.setItem(KEPT, String(this.#fit.kept));
    this.#off.abort();
    this.#pilot.close();
    this.#hud.root.remove();
  }
}
