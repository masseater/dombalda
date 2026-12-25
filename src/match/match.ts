import { Pilot } from "#/controls/index.ts";
import { Hud } from "#/hud/index.ts";
import type { RoomCard } from "#/net/index.ts";
import { Session } from "#/play/index.ts";
import type { Host, Scene } from "#/play/index.ts";
import { POT } from "#/rules/index.ts";
import type { Sound } from "#/sound/index.ts";
import type { Stage } from "#/stage/index.ts";

export class Match {
  readonly root = document.createElement("div");
  readonly #stage: Stage;
  readonly #sound: Sound;
  readonly #session: Session;
  readonly #pilot: Pilot;
  readonly #hud: Hud;
  readonly #over: (scene: Scene) => void;
  #last = 0;
  #ended = 0;

  constructor(
    host: Host,
    card: RoomCard,
    stage: Stage,
    sound: Sound,
    over: (scene: Scene) => void,
  ) {
    this.#stage = stage;
    this.#sound = sound;
    this.#over = over;
    const side = card.seats[card.you]!.side;
    this.root.className = "match";
    this.#pilot = new Pilot(this.root, {
      get turn() {
        return stage.eye.turn;
      },
      ground: (px, py) => stage.eye.ground(px, py),
    });
    this.#session = new Session(host, card, () => this.#pilot.sample());
    this.#hud = new Hud(this.#pilot);
    this.root.append(this.#hud.root);
    void stage.dress(POT, side);
  }

  update(card: RoomCard): void {
    this.#session.hold(card.held);
  }

  fit(width: number, height: number, ratio: number): void {
    this.#hud.fit(width, height, ratio);
  }

  frame(now: number): void {
    const secs = this.#last > 0 ? Math.min(0.1, (now - this.#last) / 1000) : 0;
    this.#last = now;
    const scene = this.#session.frame(now);
    if (!scene) return;
    this.#pilot.see(scene);
    const focus =
      scene.me && scene.me.out <= 0
        ? scene.me
        : (scene.posts.find((post) => post.post === "core" && post.side === scene.me?.side) ?? {
            x: 0,
            z: 0,
          });
    this.#stage.play(scene, secs, focus, this.#pilot.aim);
    this.#sound.hear(scene, this.#stage.eye);
    this.#hud.draw(scene, this.#stage.eye, now, this.#session.lag);
    if (scene.flow.phase !== "over") return;
    if (this.#ended === 0) this.#ended = now;
    else if (this.#ended > 0 && now - this.#ended > 2600) {
      this.#ended = -1;
      this.#over(scene);
    }
  }

  close(): void {
    this.#pilot.close();
    this.#hud.close();
    this.root.remove();
  }
}
