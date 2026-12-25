import { Match } from "#/match/index.ts";
import { Front, Gather, Receipt } from "#/menus/index.ts";
import type { Choice } from "#/menus/index.ts";
import type { RoomCard } from "#/net/index.ts";
import { Kitchen, seatFor, WireHost } from "#/play/index.ts";
import type { Host } from "#/play/index.ts";
import { AKA, arenaOf, SHIRO } from "#/rules/index.ts";
import type { ArenaId, HeroId } from "#/rules/index.ts";
import { Sound } from "#/sound/index.ts";
import { Stage } from "#/stage/index.ts";
import { Attract } from "./attract.ts";
import { Pace } from "./pace.ts";
import { keepSeat, seatLeft } from "./seat.ts";
import { Showcase } from "./showcase.ts";

const ARENA: ArenaId = "straight";

type Screen = Front | Gather | Receipt;

function rivalOf(hero: HeroId): HeroId {
  return hero === "ebi" ? "negi" : "ebi";
}

function soloCard(hero: HeroId): RoomCard {
  return {
    kind: "room",
    stage: "gather",
    arena: ARENA,
    code: "",
    you: 0,
    left: 0,
    seats: [
      { id: 0, side: AKA, hero, name: "", human: true, ready: false, linked: true },
      {
        id: 1,
        side: SHIRO,
        hero: rivalOf(hero),
        name: "",
        human: false,
        ready: true,
        linked: true,
      },
    ],
  };
}

export class Shop {
  readonly #root: HTMLElement;
  readonly #stage: Stage;
  readonly #sound = new Sound();
  readonly #pace = new Pace(Math.min(2, window.devicePixelRatio));
  readonly #showcase = new Showcase(ARENA);
  #attract: Attract | undefined;
  #match: Match | undefined;
  #screen: Screen | undefined;
  #last: Choice = { mode: "solo" };
  #before = 0;

  constructor(root: HTMLElement) {
    this.#root = root;
    const canvas = document.createElement("canvas");
    root.append(canvas);
    this.#stage = new Stage(canvas);
    window.addEventListener("resize", () => {
      this.#fit();
    });
    window.addEventListener("pointerdown", () => {
      this.#sound.wake();
    });
  }

  async open(): Promise<void> {
    await this.#stage.open();
    const kept = seatLeft();
    this.#front();
    if (kept) this.#join(new WireHost(kept, location.href));
    await this.#stage.renderer.setAnimationLoop(() => {
      this.#frame(performance.now());
    });
  }

  #fit(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.#stage.fit(width, height, this.#pace.ratio);
    this.#match?.fit(width, height, Math.min(2, window.devicePixelRatio));
  }

  #frame(now: number): void {
    const secs = Math.min(0.1, (now - this.#before) / 1000);
    this.#before = now;
    if (this.#pace.beat(now)) this.#fit();
    if (this.#match) this.#match.frame(now);
    else if (this.#attract) this.#attract.play(this.#stage, now, secs);
    else this.#showcase.play(this.#stage, now, secs);
    this.#stage.show();
  }

  #show(next: Screen | undefined): void {
    if (this.#screen instanceof Gather) this.#screen.close();
    this.#screen?.root.remove();
    this.#screen = next;
    if (next) this.#root.append(next.root);
  }

  #dress(): void {
    this.#stage.dress(arenaOf(ARENA), AKA);
    this.#fit();
  }

  #front(note = ""): void {
    this.#finish();
    const front = new Front((choice) => {
      this.#choose(choice);
    });
    front.say(note);
    this.#attract = new Attract(ARENA);
    this.#dress();
    this.#show(front);
  }

  #finish(): void {
    this.#match?.close();
    this.#match = undefined;
    this.#attract = undefined;
    this.#sound.hush();
  }

  #begin(host: Host, card: RoomCard): void {
    this.#show(undefined);
    this.#attract = undefined;
    this.#match = new Match(host, card, this.#stage, this.#sound, (scene) => {
      this.#show(
        new Receipt(
          scene,
          () => {
            this.#finish();
            this.#choose(this.#last);
          },
          () => {
            this.#front();
          },
        ),
      );
    });
    this.#root.append(this.#match.root);
    this.#fit();
  }

  #choose(choice: Choice): void {
    this.#last = choice;
    this.#sound.wake();
    if (choice.mode === "solo") {
      this.#alone();
      return;
    }
    seatFor(choice, location.href).then(
      (ticket) => {
        keepSeat(ticket);
        this.#join(new WireHost(ticket, location.href));
      },
      (error: unknown) => {
        this.#front(error instanceof Error ? error.message : "つながらない");
      },
    );
  }

  #gather(choose: (hero: HeroId) => void, ready: () => void, leave: () => void): Gather {
    this.#attract = undefined;
    this.#dress();
    const gather = new Gather(choose, ready, leave, (hero) => {
      this.#showcase.hero = hero;
    });
    this.#show(gather);
    return gather;
  }

  #alone(): void {
    let hero = this.#showcase.hero;
    const gather = this.#gather(
      (chosen) => {
        hero = chosen;
        gather.draw(soloCard(hero));
      },
      () => {
        const kitchen = new Kitchen({
          arena: ARENA,
          seed: Math.floor(Math.random() * 1e9),
          you: 0,
          seats: soloCard(hero).seats.map((seat) => ({
            side: seat.side,
            hero: seat.hero,
            human: seat.human,
            temper: "plain" as const,
          })),
        });
        kitchen.onRoom((card) => {
          this.#begin(kitchen, card);
        });
        kitchen.run();
      },
      () => {
        this.#front();
      },
    );
    gather.draw(soloCard(hero));
  }

  #join(host: WireHost): void {
    let gather: Gather | undefined;
    let playing = false;
    host.onGone((why) => {
      keepSeat(undefined);
      this.#front(why);
    });
    host.onRoom((card) => {
      if (card.stage === "gather") {
        gather ??= this.#gather(
          (hero) => {
            host.choose(hero);
          },
          () => {
            host.ready();
          },
          () => {
            keepSeat(undefined);
            host.close();
            this.#front();
          },
        );
        gather.draw(card);
      } else if (!playing) {
        playing = true;
        this.#begin(host, card);
      }
    });
  }
}
