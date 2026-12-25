import { chosen, keep } from "#/kept/index.ts";
import { Round } from "#/match/index.ts";
import type { RoomCard } from "#/net/index.ts";
import { join } from "#/party/index.ts";
import type { Quality } from "#/render/index.ts";
import { AKA, HEROES, TEMPERS } from "#/rules/index.ts";
import { make, mark } from "#/signs/index.ts";
import { Sound } from "#/sound/index.ts";
import { Stage } from "#/stage/index.ts";
import { Perch, Title } from "#/title/index.ts";
import type { Choice } from "#/title/index.ts";
import { Glass } from "./glass.ts";

type Party = ReturnType<typeof join>;

const LONGEST = 0.1;

interface Ready {
  stage: Stage;
  glass: Glass;
  perch: Perch;
}

export class Station {
  readonly #app: HTMLElement;
  readonly #canvas = make("canvas", "");
  readonly #title: Title;
  readonly #sound = new Sound();
  readonly #choice: Choice = {
    hero: chosen("hero", HEROES, "futo"),
    temper: chosen("temper", TEMPERS, "easy"),
  };
  readonly #party: Party;
  #ready: Ready | undefined;
  #card: RoomCard | undefined;
  #round: Round | undefined;
  #departing = false;
  #before = 0;

  private constructor(app: HTMLElement) {
    this.#app = app;
    this.#title = new Title(app.querySelector<HTMLElement>(".title")!, {
      hero: (hero) => {
        this.#sound.tap("pick");
        this.#choice.hero = hero;
        keep("hero", hero);
        this.#chosen();
        this.#party.host.ask({ kind: "hero", hero });
      },
      temper: (temper) => {
        this.#sound.tap("press");
        this.#choice.temper = temper;
        keep("temper", temper);
        this.#chosen();
        this.#party.host.ask({ kind: "temper", temper });
      },
      depart: () => {
        this.#sound.tap("ready");
        this.#departing = true;
        this.#depart();
      },
      friends: () => {},
      options: () => {},
    });
    document.addEventListener("visibilitychange", () => {
      this.#sound.hush(document.hidden);
    });
    this.#chosen();
    this.#party = join(location.hash.slice(1).toUpperCase(), this.#choice.temper);
    this.#party.host.onRoom((card) => {
      this.#told(card);
    });
    this.#party.host.ask({ kind: "hero", hero: this.#choice.hero });
  }

  static open(app: HTMLElement): void {
    void new Station(app).#prepare();
  }

  #chosen(): void {
    this.#title.show(this.#choice);
  }

  #told(card: RoomCard): void {
    const was = this.#card;
    this.#card = card;
    if (card.stage === "gather" && (was?.stage !== "gather" || heroOf(was) !== heroOf(card)))
      this.#ready?.perch.stand(card);
    if (card.stage !== "gather") this.#board(card);
  }

  async #prepare(): Promise<void> {
    const quality: Quality = matchMedia("(pointer: coarse)").matches ? "low" : "high";
    const size = [window.innerWidth, window.innerHeight] as const;
    const stage = await Stage.open(this.#canvas, size, AKA, quality);
    const [glass, perch] = [new Glass(stage), new Perch(stage)];
    const card = await this.#seated();
    perch.stand(card);
    await stage.rehearse(card.seats);
    this.#ready = { stage, glass, perch };
    this.#app.prepend(this.#canvas);
    requestAnimationFrame(this.#frame);
    this.#depart();
    if (this.#card!.stage !== "gather") this.#board(this.#card!);
  }

  async #seated(): Promise<RoomCard> {
    while (!this.#card) await new Promise((next) => setTimeout(next, 20));
    return this.#card;
  }

  #depart(): void {
    if (!this.#departing) return;
    this.#title.waits(!this.#ready);
    if (!this.#ready) return;
    this.#departing = false;
    this.#party.host.ask({ kind: "ready" });
  }

  #board(card: RoomCard): void {
    if (this.#round) this.#round.update(card);
    if (this.#round || !this.#ready) return;
    const { stage, perch } = this.#ready;
    perch.close();
    mark(this.#title.root, "away", true);
    this.#round = new Round(this.#app, stage, this.#party.host, card, this.#sound);
    this.#sound.enter("match");
    this.#party.host.ask({ kind: "hold", on: false });
  }

  readonly #frame = (now: number): void => {
    requestAnimationFrame(this.#frame);
    const { glass, perch } = this.#ready!;
    const [gap, began] = [now - this.#before, performance.now()];
    const secs = Math.min(LONGEST, gap / 1000);
    this.#before = now;
    if (!this.#round) perch.draw(secs, glass.tall);
    else if (!this.#round.frame(now, secs)) this.#arrive();
    glass.feed(gap, performance.now() - began);
  };

  #arrive(): void {
    this.#ready!.glass.keep();
    this.#round!.close();
    this.#round = undefined;
    this.#sound.enter("title");
    mark(this.#title.root, "away", false);
    this.#party.host.ask({ kind: "again" });
  }
}

function heroOf(card: RoomCard): string {
  return card.seats[card.you]!.hero;
}
