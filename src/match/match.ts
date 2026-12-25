import { Pilot } from "#/controls/index.ts";
import type { Hand } from "#/controls/index.ts";
import { Hud } from "#/hud/index.ts";
import { button, make, sign, wear } from "#/paper/index.ts";
import type { Faces } from "#/paper/index.ts";
import type { RoomCard, SeatCard } from "#/net/index.ts";
import { Session } from "#/play/index.ts";
import type { Host, Scene } from "#/play/index.ts";
import { FLOW_RULE, POT, TICKS } from "#/rules/index.ts";
import type { Sound } from "#/sound/index.ts";
import type { Stage } from "#/stage/index.ts";

export interface Habits {
  hand: Hand;
  dish: number;
  auto: boolean;
  sway: boolean;
}

export interface Floor {
  stage: Stage;
  sound: Sound;
  faces: Faces;
}

interface Bells {
  over: (scene: Scene, shares: readonly number[]) => void;
  rest: () => void;
}

const LINGER = 4800;
const NOTE = 10;
const RIPE = 24;
const SETTLED = 3;

function movedOf(before: SeatCard, after: SeatCard): string {
  if (!before.human && after.human) return "席についた";
  if (before.human && !after.human) return "席を立った";
  if (before.linked && !after.linked) return "切れた";
  if (!before.linked && after.linked) return "戻った";
  return "";
}

export class Match {
  readonly root = make("div", "match");
  readonly dressed: Promise<void>;
  readonly #floor: Floor;
  readonly #session: Session;
  readonly #pilot: Pilot;
  readonly #hud: Hud;
  readonly #bells: Bells;
  readonly #shares: number[] = [];
  #card: RoomCard;
  #last = 0;
  #ended = 0;
  #left = 0;
  #drawn = 0;
  #settle = (): void => {};

  constructor(host: Host, card: RoomCard, floor: Floor, habits: Habits, bells: Bells) {
    this.#floor = floor;
    this.#bells = bells;
    this.#card = card;
    const { stage } = floor;
    this.#pilot = new Pilot(
      this.root,
      {
        get turn() {
          return stage.eye.turn;
        },
        ground: (px, py) => stage.eye.ground(px, py),
      },
      bells.rest,
    );
    this.#session = new Session(
      host,
      card,
      () => this.#pilot.sample(),
      () => this.#pilot.eager,
    );
    this.#hud = new Hud(this.#pilot, floor.faces);
    const rest = button("rest", bells.rest, sign("rest"));
    rest.setAttribute("aria-label", "ひと休み");
    this.#hud.root.append(rest);
    this.root.append(this.#hud.root);
    this.prefer(habits);
    const drawn = new Promise<void>((resolve) => {
      this.#settle = resolve;
    });
    this.dressed = stage.dress(POT, card.seats[card.you]!.side).then(() => drawn);
  }

  prefer({ hand, dish, auto, sway }: Habits): void {
    this.#pilot.auto = auto;
    this.#pilot.touch.hand = hand;
    this.#pilot.touch.buzz = sway;
    this.#hud.root.dataset["hand"] = hand;
    wear(this.#hud.root, "--dish", dish.toString());
  }

  still(on: boolean): void {
    this.root.inert = on;
    if (on) this.#pilot.drop();
  }

  update(card: RoomCard): void {
    this.#session.hold(card.held);
    card.seats.forEach((seat, at) => {
      const before = this.#card.seats[at];
      const moved = before && seat.id !== card.you ? movedOf(before, seat) : "";
      if (!moved) return;
      const face = make("img", "slip-face");
      face.alt = "";
      this.#floor.faces.show(face, seat.hero, seat.side);
      this.#hud.tell("plain", face, make("b", "", seat.name || "友だち"), make("span", "", moved));
    });
    this.#card = card;
  }

  link(on: boolean): void {
    this.#hud.link(on);
  }

  fit(width: number, height: number, ratio: number): void {
    this.#hud.fit(width, height, ratio);
  }

  #count({ flow, tick }: Scene): void {
    const counting = flow.phase === "ready" && !this.#card.held;
    const left = counting ? Math.ceil(FLOW_RULE.ready - tick / TICKS) : 0;
    if (left === this.#left) return;
    this.#left = left;
    this.#hud.count(left);
    if (left > 0) this.#floor.sound.tap("count");
  }

  #note({ flow }: Scene): void {
    if (this.#shares.length <= flow.clock / NOTE) this.#shares.push(flow.share);
  }

  frame(now: number): void {
    const secs = this.#last > 0 ? Math.min(0.1, (now - this.#last) / 1000) : 0;
    this.#last = now;
    const scene = this.#session.frame(now);
    if (!scene) return;
    const { stage, sound } = this.#floor;
    this.#pilot.see(scene);
    this.#note(scene);
    this.#count(scene);
    for (const cue of scene.cues)
      if (cue.kind === "done" && cue.to === scene.you && cue.done === "prime")
        this.#pilot.touch.feel(RIPE);
    const focus =
      scene.me && scene.me.out <= 0
        ? scene.me
        : (scene.posts.find((post) => post.post === "core" && post.side === scene.me?.side) ?? {
            x: 0,
            z: 0,
          });
    stage.play(scene, secs, focus, this.#pilot.aim);
    sound.hear(scene, stage.eye);
    const { you, host } = this.#card;
    this.#hud.draw(scene, stage.eye, now, you === host ? undefined : this.#session.lag);
    if (++this.#drawn === SETTLED) this.#settle();
    if (scene.flow.phase !== "over") return;
    if (this.#ended === 0) this.#ended = now;
    else if (this.#ended > 0 && now - this.#ended > LINGER) {
      this.#ended = -1;
      this.#hud.root.hidden = true;
      this.#shares.push(scene.flow.share);
      this.#bells.over(scene, this.#shares);
    }
  }

  close(): void {
    this.#pilot.close();
    this.#hud.close();
    this.root.remove();
  }
}
