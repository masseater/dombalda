import { CODE } from "#/friends/index.ts";
import { Match } from "#/match/index.ts";
import {
  Closed,
  copied,
  develop,
  Form,
  Front,
  Gather,
  hand,
  Invite,
  mineOf,
  Receipt,
  Rest,
  resultOf,
  StampBook,
  stampCard,
  stampFor,
  Walk,
} from "#/menus/index.ts";
import type { Bill, Taste, Usual } from "#/menus/index.ts";
import type { Gone, RoomCard } from "#/net/index.ts";
import { Faces, see, tone } from "#/paper/index.ts";
import { cook, resume, visit } from "#/party/index.ts";
import type { Party } from "#/party/index.ts";
import type { Host, Scene } from "#/play/index.ts";
import { AKA, HEROES, POT, SHIRO } from "#/rules/index.ts";
import { Sound } from "#/sound/index.ts";
import { Stage } from "#/stage/index.ts";
import { Attract } from "./attract.ts";
import { Awake } from "./awake.ts";
import { keep, nameLeft, stampsLeft, tasteLeft, usualLeft } from "./kept.ts";
import { Dolly } from "./dolly.ts";
import { Noren } from "./noren.ts";
import { Showcase } from "./showcase.ts";
import { besides } from "./space.ts";
import type { Space } from "./space.ts";

const FAREWELLS: Record<Gone, string> = {
  typo: "合言葉が違う",
  unknown: "この合言葉の鍋はない",
  full: "鍋は満席",
  over: "その試合は終わった",
  left: "鍋の主が席を立った",
  relay: "呼び出しの回線につながらない",
  blocked: "この回線では鍋に届かない。別の回線で試す",
  version: "店が新しくなった。ページを読み直す",
};
const WAKING = ["pointerdown", "pointerup", "keydown", "click"] as const;
const STAMPING = 1150;
const DIVE = 1.8;

interface Room {
  readonly root: HTMLElement;
  back?: () => void;
}

function companyOf(card: RoomCard | undefined): number {
  return card?.seats.filter((seat) => seat.human).length ?? 0;
}

function drawable(): boolean {
  return "gpu" in navigator || document.createElement("canvas").getContext("webgl2") !== null;
}

export class Shop {
  readonly #root: HTMLElement;
  readonly #canvas = document.createElement("canvas");
  readonly #stage: Stage;
  readonly #sound = new Sound();
  readonly #faces: Faces;
  readonly #noren = new Noren();
  readonly #awake = new Awake();
  readonly #dolly = new Dolly();
  readonly #showcase = new Showcase(this.#dolly);
  readonly #walk: Walk;
  readonly #rooms: Room[] = [];
  #taste = tasteLeft();
  #space: Space = { left: 0, top: 0, width: 1, height: 1 };
  #attract: Attract | undefined;
  #gathering: Gather | undefined;
  #match: Match | undefined;
  #party: Party | undefined;
  #card: RoomCard | undefined;
  #reading = false;
  #hurry = false;
  #errand = 0;
  #shutter: ((picture: Promise<ImageBitmap>) => void) | undefined;
  #before = 0;

  constructor(root: HTMLElement) {
    this.#root = root;
    this.#stage = new Stage(this.#canvas);
    this.#faces = new Faces((hero, side) => this.#stage.portrait(hero, side));
    this.#walk = new Walk(
      () => this.#rooms.at(-1)?.root,
      () => {
        this.#rooms.at(-1)?.back?.();
      },
    );
    root.append(this.#canvas, this.#walk.pencil);
    window.addEventListener("resize", () => {
      this.#fit();
    });
    for (const kind of WAKING)
      window.addEventListener(kind, () => {
        this.#sound.wake();
      });
    document.addEventListener("visibilitychange", () => {
      this.#sound.hush(document.hidden);
      if (document.hidden && companyOf(this.#card) === 1) this.#rest();
    });
    document.addEventListener("gesturestart", (event) => {
      event.preventDefault();
    });
    root.addEventListener("click", ({ target }) => {
      const door = target instanceof Element && target.closest<HTMLElement>("button");
      if (door) this.#sound.tap((door.dataset["tap"] ?? "press") as Parameters<Sound["tap"]>[0]);
    });
    root.addEventListener("change", () => {
      this.#sound.tap("pick");
    });
  }

  async open(): Promise<void> {
    if (!drawable()) {
      this.#shut("この端末では鍋を描けない。新しい Chrome か Safari で開く");
      return;
    }
    const code = location.hash.slice(1).toUpperCase();
    const kept = resume(code);
    await this.#stage.open();
    this.#stage.renderer.onDeviceLost = () => {
      this.#shut("画面を描けなくなった", {
        name: "店を開け直す",
        go: () => {
          location.reload();
        },
      });
    };
    this.#serve(this.#taste);
    await this.#stage.renderer.setAnimationLoop(() => {
      this.#frame(performance.now());
    });
    if (kept) {
      this.#follow(kept);
      return;
    }
    await this.#front();
    if (CODE.pattern.test(code)) this.#visit(code);
  }

  #shut(text: string, press?: { name: string; go: () => void }): void {
    this.#errand++;
    void this.#noren.drop();
    void this.#stage.renderer.setAnimationLoop(null);
    this.#clear();
    this.#push(new Closed(text, press));
  }

  #serve(taste: Taste): void {
    this.#taste = taste;
    this.#sound.level("music", taste.music);
    this.#sound.level("effects", taste.effects);
    this.#stage.grade(taste.grade);
    this.#stage.sway(taste.sway ? 1 : 0);
    see(taste.sight);
    this.#stage.allies(tone("ally"));
    this.#match?.prefer(taste);
  }

  #form(): Form {
    return new Form(this.#taste, matchMedia("(pointer: coarse)").matches, (taste) => {
      keep("taste", taste);
      this.#serve(taste);
    });
  }

  #fit(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.#stage.fit(width, height);
    this.#match?.fit(width, height, Math.min(2, window.devicePixelRatio));
    const [room] = this.#rooms;
    const machine = room?.root.querySelector<HTMLElement>(".machine");
    if (room && machine) this.#space = besides(room.root, machine);
  }

  #frame(now: number): void {
    const secs = Math.min(0.5, (now - this.#before) / 1000);
    this.#before = now;
    this.#walk.frame(now);
    if (this.#match) this.#match.frame(now);
    else if (this.#gathering)
      this.#gathering.light(this.#showcase.play(this.#stage, secs, this.#space));
    else this.#attract?.play(this.#stage, secs, this.#space);
    this.#stage.show(now);
    this.#shutter?.(createImageBitmap(this.#canvas));
    this.#shutter = undefined;
  }

  #push(room: Room): void {
    const under = this.#rooms.at(-1);
    if (under) under.root.inert = true;
    this.#rooms.push(room);
    this.#root.append(room.root);
    this.#fit();
    this.#walk.enter();
  }

  #pop(): void {
    this.#rooms.pop()?.root.remove();
    const top = this.#rooms.at(-1);
    if (!top) return;
    top.root.inert = false;
    this.#walk.enter();
  }

  #clear(): void {
    while (this.#rooms.length > 0) this.#pop();
    this.#gathering = undefined;
  }

  #leaveMatch(): void {
    this.#match?.close();
    this.#match = undefined;
    this.#reading = false;
    this.#awake.keep(false);
  }

  #quit(): void {
    this.#clear();
    this.#leaveMatch();
    this.#party?.leave();
    this.#party = this.#card = undefined;
    this.#hurry = false;
    history.replaceState(null, "", location.pathname + location.search);
  }

  async #front(note = ""): Promise<void> {
    const errand = ++this.#errand;
    await this.#noren.drop();
    if (errand !== this.#errand) return;
    this.#quit();
    this.#dolly.cut();
    this.#attract = new Attract(this.#dolly);
    this.#fit();
    await this.#stage.dress(POT, AKA);
    if (errand !== this.#errand) return;
    const front = new Front(
      {
        cook: () => {
          this.#cook(false);
        },
        usual: () => {
          this.#cook(true);
        },
        visit: (code) => {
          this.#visit(code);
        },
        stamps: () => {
          this.#overlay((close) => new StampBook(stampsLeft(), this.#faces, close));
        },
        settings: () => {
          this.#overlay(
            (close) =>
              new Rest("音と画面", this.#form(), {
                resume: close,
                invite: undefined,
                leave: undefined,
              }),
          );
        },
      },
      this.#faces,
      usualLeft(),
    );
    front.say(note);
    this.#push(front);
    await this.#noren.light();
    this.#noren.lift("up");
    this.#attract?.reveal();
    this.#sound.enter("front");
    void this.#pose();
  }

  async #pose(): Promise<void> {
    for (const side of [AKA, SHIRO] as const)
      for (const hero of HEROES) await this.#stage.portrait(hero, side);
  }

  #overlay(make: (close: () => void) => Room): void {
    const close = () => {
      this.#pop();
    };
    const room = make(close);
    room.back = close;
    this.#push(room);
  }

  #cook(hurry: boolean): void {
    const usual: Usual = usualLeft() ?? { hero: "ebi", temper: "easy", side: AKA };
    this.#party?.leave();
    const party = cook(usual.temper);
    if (usual.side === SHIRO) party.host.ask({ kind: "side" });
    party.host.ask({ kind: "hero", hero: usual.hero });
    this.#hurry = hurry;
    this.#follow(party);
  }

  #visit(code: string): void {
    this.#party?.leave();
    this.#follow(visit(code));
    const front = this.#rooms[0];
    if (front instanceof Front) front.say("鍋を探している");
  }

  #follow(party: Party): void {
    const { host, code } = party;
    this.#party = party;
    this.#card = undefined;
    if (code) history.replaceState(null, "", "#" + code);
    const mine = (act: () => void) => {
      if (this.#party === party) act();
    };
    host.onGone((why) => {
      mine(() => void this.#front(FAREWELLS[why]));
    });
    host.onLink((linked) => {
      mine(() => this.#match?.link(linked));
    });
    host.onRoom((card) => {
      mine(() => {
        this.#hear(host, card);
      });
    });
  }

  #hear(host: Host, card: RoomCard): void {
    const before = this.#card;
    this.#card = card;
    if (!before && nameLeft()) host.ask({ kind: "name", name: nameLeft() });
    if (before && companyOf(card) > companyOf(before)) this.#welcome();
    if (before?.held && !card.held && this.#rooms.at(-1) instanceof Rest) this.#resume();
    if (card.stage === "gather") {
      if (!this.#reading) this.#gather(host, card);
    } else if (before && before.stage !== "gather") this.#match?.update(card);
    else void this.#begin(host);
  }

  #welcome(): void {
    this.#sound.tap("join");
    if (this.#rooms.at(-1) instanceof Invite) this.#pop();
    if (this.#rooms.at(-1) instanceof Rest) this.#resume();
  }

  #gather(host: Host, card: RoomCard): void {
    const alone = companyOf(card) === 1;
    if (alone && card.seats[card.you]!.ready) return;
    if (this.#hurry) {
      this.#hurry = false;
      this.#ready(host);
      if (alone) return;
    }
    if (this.#gathering) this.#gathering.draw(this.#card!);
    else void this.#seat(host);
  }

  #ready(host: Host): void {
    if (companyOf(this.#card) > 1) {
      host.ask({ kind: "ready" });
      return;
    }
    void this.#noren.drop().then(() => {
      host.ask({ kind: "ready" });
    });
  }

  async #seat(host: Host): Promise<void> {
    const errand = ++this.#errand;
    if (this.#match) {
      await this.#noren.drop();
      if (errand !== this.#errand) return;
      this.#leaveMatch();
      await this.#stage.dress(POT, AKA);
      if (errand !== this.#errand) return;
      this.#dolly.cut();
    }
    this.#clear();
    this.#attract = undefined;
    this.#dolly.leave(DIVE);
    const gather = new Gather(
      {
        ask: (ask) => {
          host.ask(ask);
        },
        ready: () => {
          this.#ready(host);
        },
        leave: () => {
          void this.#front();
        },
        invite: () => {
          this.#invite();
        },
        show: (hero, slot) => {
          this.#showcase.show(hero, slot);
        },
      },
      this.#faces,
    );
    gather.draw(this.#card!);
    this.#push(
      Object.assign(gather, {
        back: () => {
          void this.#front();
        },
      }),
    );
    this.#gathering = gather;
    this.#noren.lift("away");
    this.#sound.enter("gather");
  }

  #invite(): void {
    this.#overlay(
      (close) =>
        new Invite(
          {
            open: () => this.#party!.invite(),
            link: (code) => location.origin + location.pathname + "#" + code,
            close,
            rename: (name) => {
              keep("name", name);
              this.#party?.host.ask({ kind: "name", name });
            },
          },
          nameLeft(),
        ),
    );
  }

  async #begin(host: Host): Promise<void> {
    const errand = ++this.#errand;
    const rested = this.#card!.held;
    if (!rested) host.ask({ kind: "hold", on: true });
    await this.#noren.drop();
    if (errand !== this.#errand) return;
    this.#clear();
    this.#leaveMatch();
    this.#attract = undefined;
    const card = this.#card!;
    const { hero, side } = card.seats[card.you]!;
    keep("usual", { hero, side, temper: card.temper });
    const match = new Match(
      host,
      card,
      { stage: this.#stage, sound: this.#sound, faces: this.#faces },
      this.#taste,
      {
        over: (scene, shares) => {
          this.#bill(host, scene, shares);
        },
        rest: () => {
          this.#rest();
        },
      },
    );
    this.#match = match;
    this.#root.append(match.root);
    this.#fit();
    await match.dressed;
    if (errand !== this.#errand) return;
    this.#noren.lift("away");
    this.#sound.enter("match");
    this.#awake.keep(true);
    if (rested) this.#rest();
    else host.ask({ kind: "hold", on: false });
  }

  #rest(): void {
    if (!this.#match || this.#reading || this.#rooms.length > 0) return;
    const shared = companyOf(this.#card) > 1;
    this.#party!.host.ask({ kind: "hold", on: true });
    this.#match.still(true);
    const resume = () => {
      this.#resume();
    };
    const rest = new Rest("ひと休み", this.#form(), {
      resume,
      invite: () => {
        this.#invite();
      },
      leave: {
        warning: shared ? "友だちの試合は続く" : "試合を捨てる",
        press: () => {
          void this.#front();
        },
      },
    });
    this.#push(Object.assign(rest, { back: resume }));
  }

  #resume(): void {
    this.#clear();
    this.#match?.still(false);
    this.#party?.host.ask({ kind: "hold", on: false });
  }

  #bill(host: Host, scene: Scene, shares: readonly number[]): void {
    const { temper, seats, bill: tally } = this.#card!;
    const bill: Bill = {
      ...copied(scene),
      temper,
      seats: seats.map((seat) => ({ ...seat })),
      tally,
      shares,
      at: new Date(),
    };
    const mine = mineOf(bill);
    const won = resultOf(bill.flow.winner, mine.side) === "won";
    const stamp = stampFor(mine.hero, temper);
    const fresh = won && !(stamp in stampsLeft());
    if (fresh) keep("stamps", { ...stampsLeft(), [stamp]: bill.at.getTime() });
    const picture = new Promise<ImageBitmap>((resolve) => {
      this.#shutter = resolve;
    });
    const next = (hurry: boolean) => {
      this.#reading = false;
      this.#hurry = hurry;
      if (this.#card!.stage === "over") host.ask({ kind: "again" });
      else this.#gather(host, this.#card!);
    };
    this.#clear();
    this.#reading = true;
    this.#match!.still(true);
    this.#awake.keep(false);
    this.#push(
      new Receipt(
        bill,
        stampCard(stampsLeft(), this.#faces, fresh ? stamp : undefined),
        this.#faces,
        {
          again: () => {
            next(true);
          },
          change: () => {
            next(false);
          },
          photo: () => {
            void picture.then((taken) => develop(taken, bill, this.#faces)).then(hand);
          },
          leave: () => {
            void this.#front();
          },
        },
      ),
    );
    this.#sound.enter("receipt");
    this.#sound.tap("print");
    if (fresh)
      window.setTimeout(() => {
        if (this.#reading) this.#sound.tap("stamp");
      }, STAMPING);
  }
}
