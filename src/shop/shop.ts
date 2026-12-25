import { CODE, openDoor, visit } from "#/friends/index.ts";
import type { Door } from "#/friends/index.ts";
import { Match } from "#/match/index.ts";
import { Dials, Front, Gather, Receipt } from "#/menus/index.ts";
import type { Taste } from "#/menus/index.ts";
import type { Gone, RoomCard } from "#/net/index.ts";
import { Guest, House } from "#/play/index.ts";
import type { Host } from "#/play/index.ts";
import { AKA, POT } from "#/rules/index.ts";
import { Sound } from "#/sound/index.ts";
import { Stage } from "#/stage/index.ts";
import { Attract } from "./attract.ts";
import { Showcase } from "./showcase.ts";
import { keepTaste, tasteLeft, tokenLeft } from "./kept.ts";

type Screen = Front | Gather | Receipt;

const FAREWELLS: Record<Gone, string> = {
  typo: "合言葉が違う",
  unknown: "この合言葉の鍋はない",
  full: "鍋は満席",
  over: "その試合は終わった",
  left: "鍋の主が席を立った",
  relay: "呼び出しの回線につながらない",
  blocked: "この回線では鍋に届かない。別の回線で試す",
  version: "鍋の版が違う。読み直してください",
};

export class Shop {
  readonly #root: HTMLElement;
  readonly #stage: Stage;
  readonly #sound = new Sound();
  readonly #showcase = new Showcase();
  #attract: Attract | undefined;
  #house: House | undefined;
  #door: Door | undefined;
  #host: Host | undefined;
  #match: Match | undefined;
  #screen: Screen | undefined;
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
    document.addEventListener("visibilitychange", () => {
      this.#sound.hush(document.hidden);
      this.#host?.ask({ kind: "hold", on: document.hidden });
    });
    root.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("button"))
        this.#sound.tap("press");
    });
  }

  #serve(taste: Taste): void {
    this.#sound.level("music", taste.music);
    this.#sound.level("effects", taste.effects);
    this.#stage.grade(taste.grade);
  }

  async open(): Promise<void> {
    const code = location.hash.slice(1).toUpperCase();
    await this.#stage.open();
    this.#serve(tasteLeft());
    this.#front();
    if (CODE.pattern.test(code)) this.#visit(code);
    await this.#stage.renderer.setAnimationLoop(() => {
      this.#frame(performance.now());
    });
  }

  #fit(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.#stage.fit(width, height);
    this.#match?.fit(width, height, Math.min(2, window.devicePixelRatio));
  }

  #frame(now: number): void {
    const secs = Math.min(0.1, (now - this.#before) / 1000);
    this.#before = now;
    if (this.#match) this.#match.frame(now);
    else if (this.#attract) this.#attract.play(this.#stage, secs);
    else this.#showcase.play(this.#stage, now, secs);
    this.#stage.show(now);
  }

  #show(next: Screen | undefined): void {
    this.#screen?.root.remove();
    this.#screen = next;
    if (next) this.#root.append(next.root);
  }

  #dress(): void {
    void this.#stage.dress(POT, AKA);
    this.#fit();
  }

  #finish(): void {
    this.#match?.close();
    this.#match = undefined;
    this.#attract = undefined;
  }

  #quit(): void {
    this.#finish();
    this.#host?.close();
    this.#host = undefined;
    this.#door?.close();
    this.#door = undefined;
    this.#house?.close();
    this.#house = undefined;
    history.replaceState(null, "", location.pathname);
  }

  #front(note = ""): void {
    this.#quit();
    const dials = new Dials(tasteLeft(), (taste) => {
      keepTaste(taste);
      this.#serve(taste);
    });
    const front = new Front(
      () => {
        this.#cook();
      },
      (code) => {
        this.#visit(code);
      },
      dials.root,
    );
    front.say(note);
    this.#attract = new Attract();
    this.#dress();
    this.#show(front);
    this.#sound.enter("front");
  }

  #cook(): void {
    this.#sound.wake();
    this.#house = new House({ seed: Math.floor(Math.random() * 1e9), temper: "easy" });
    this.#enter(this.#house.host);
  }

  #visit(code: string): void {
    history.replaceState(null, "", "#" + code);
    const guest = new Guest();
    this.#enter(guest);
    void visit(code, tokenLeft(), guest);
    if (this.#screen instanceof Front) this.#screen.say("鍋を探している");
  }

  async #invite(): Promise<string> {
    this.#door ??= await openDoor((token, link) => this.#house!.sit(token, link));
    return this.#door.code;
  }

  #enter(host: Host): void {
    this.#host = host;
    host.onGone((why) => {
      if (this.#host === host) this.#front(FAREWELLS[why]);
    });
    host.onRoom((card) => {
      if (this.#host !== host) return;
      if (card.stage === "gather") this.#gather(host, card);
      else if (!this.#match && card.stage === "play") this.#begin(host, card);
      else this.#match?.update(card);
    });
  }

  #gather(host: Host, card: RoomCard): void {
    if (this.#screen instanceof Gather) {
      this.#screen.draw(card);
      return;
    }
    this.#finish();
    this.#dress();
    const gather = new Gather({
      ask: (ask) => {
        host.ask(ask);
      },
      leave: () => {
        this.#front();
      },
      invite: this.#house ? async () => await this.#invite() : undefined,
      show: (hero) => {
        this.#showcase.hero = hero;
      },
      portrait: (hero, side) => this.#stage.portrait(hero, side),
    });
    gather.draw(card);
    this.#show(gather);
    this.#sound.enter("gather");
  }

  #begin(host: Host, card: RoomCard): void {
    this.#finish();
    this.#show(undefined);
    this.#sound.enter("match");
    this.#match = new Match(host, card, this.#stage, this.#sound, (scene) => {
      this.#sound.enter("receipt");
      this.#show(
        new Receipt(
          scene,
          () => {
            host.ask({ kind: "again" });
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
}
