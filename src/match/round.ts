import { Pilot } from "#/controls/index.ts";
import { Hud } from "#/hud/index.ts";
import type { RoomCard } from "#/net/index.ts";
import { Session } from "#/play/index.ts";
import type { Host, Scene } from "#/play/index.ts";
import { POST_IDS } from "#/rules/index.ts";
import type { Snapshot } from "#/rules/index.ts";
import { mark } from "#/signs/index.ts";
import type { Sound } from "#/sound/index.ts";
import type { Stage } from "#/stage/index.ts";

const LINGERS = { felled: 9, called: 3 } as const;

export class Round {
  readonly #stage: Stage;
  readonly #session: Session;
  readonly #hud: Hud;
  readonly #pilot: Pilot;
  readonly #sound: Sound;
  #begun = false;
  #ended = 0;

  constructor(app: HTMLElement, stage: Stage, host: Host, card: RoomCard, sound: Sound) {
    this.#stage = stage;
    this.#sound = sound;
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
  }

  update(card: RoomCard): void {
    this.#session.hold(card.held);
  }

  frame(now: number, secs: number): boolean {
    const scene = this.#session.frame(now);
    if (!scene?.me) return true;
    if (!this.#begun) this.#stage.reset(scene.now);
    this.#begun = true;
    this.#draw(scene, scene.me, secs);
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
    this.#sound.hear(scene, this.#stage.ear);
    const touching = this.#pilot.device === "touch";
    mark(this.#hud.root, "thumbs", touching);
    mark(this.#pilot.touch.root, "shown", touching);
    this.#hud.show(now, me, this.#stage.chase.turn, (id) => this.#stage.above(id), secs);
    this.#stage.render();
  }

  close(): void {
    this.#pilot.close();
    this.#hud.root.remove();
  }
}
