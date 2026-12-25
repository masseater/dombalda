import { clamp, gap } from "#/math.ts";
import type { Scene } from "#/play/index.ts";
import type { Eye } from "#/stage/index.ts";
import { Clerk, quietFor, wordAt, wordOf } from "./clerk.ts";
import type { WordId } from "./clerk.ts";
import { centre, Feeler } from "./feeler.ts";
import { Maestro } from "./maestro.ts";
import type { Place } from "./maestro.ts";
import { ordersOf } from "./orders.ts";
import type { Order } from "./orders.ts";
import { Pantry } from "./pantry.ts";
import { Rig, UNITY } from "./rig.ts";
import type { Bus } from "./rig.ts";
import { Stove } from "./stove.ts";
import { Tray } from "./tray.ts";
import type { Bite, Seat } from "./tray.ts";
import { Watcher } from "./watcher.ts";

export type Tap =
  | "press"
  | "pick"
  | "ready"
  | "back"
  | "deny"
  | "join"
  | "count"
  | "print"
  | "stamp";

type Ear = Pick<Eye, "project">;

interface Desk {
  context: BaseAudioContext;
  rig: Rig;
  maestro: Maestro;
  tray: Tray;
  stove: Stove;
  clerk: Clerk;
}

const quiet = () => undefined;
const EVERY = 60;
const STUCK = 700;
const PATIENCE = 3000;
const GESTURES = ["pointerup", "touchend", "click", "keydown"] as const;
const CLEAR = 10;
const FADE = 0.9;
const LOST = 32;
const FLOOR = -7;
const SPREAD = 0.65;

function seatOf({ spot, wide }: Order, scene: Scene, ear: Ear): Seat | undefined {
  if (!spot) return { db: 0, pan: 0 };
  const here = centre(scene);
  const far = gap(spot.x, spot.z, here.x, here.z);
  if (far > LOST && !wide) return undefined;
  const db = -Math.max(0, far - CLEAR) * FADE;
  const off = (ear.project(spot.x, 0, spot.z).x / window.innerWidth) * 2 - 1;
  return { db: wide ? Math.max(FLOOR, db) : db, pan: clamp(off, -1.2, 1.2) * SPREAD };
}

export class Sound {
  readonly #open: () => BaseAudioContext;
  readonly #trace: (bite: Bite) => void;
  readonly #pantry = new Pantry();
  readonly #share: Record<Bus, number> = { music: UNITY, effects: UNITY };
  #feeler = new Feeler();
  #watcher = new Watcher();
  #desk: Desk | undefined;
  #place: Place = "front";
  #heard = 0;
  #moved = 0;
  #asked = false;

  constructor(
    open: () => BaseAudioContext = () => new AudioContext({ latencyHint: "interactive" }),
    trace: (bite: Bite) => void = quiet,
  ) {
    this.#open = open;
    this.#trace = trace;
    void this.#pantry.want("front").then(() => this.#pantry.stock("clerk"));
    void this.#pantry.stock("counter");
    for (const name of GESTURES)
      window.addEventListener(name, () => this.wake(), { capture: true, passive: true });
    setInterval(() => this.step(), EVERY);
  }

  wake(): void {
    const context = this.#desk?.context;
    if (context && !this.#stuck()) {
      if (context instanceof AudioContext && context.state !== "running") {
        this.#asked = true;
        context.resume().catch(quiet);
      }
      return;
    }
    if (context instanceof AudioContext) context.close().catch(quiet);
    this.#set();
  }

  #set(): void {
    const context = this.#open();
    const rig = new Rig(context);
    const tray = new Tray(rig, this.#pantry, this.#trace);
    const maestro = new Maestro(rig, this.#pantry);
    const clerk = new Clerk((line) => this.#pantry.line(line)?.secs);
    this.#desk = { context, rig, maestro, tray, stove: new Stove(rig, tray), clerk };
    this.#moved = performance.now();
    this.#asked = false;
    this.#mix();
    maestro.enter(this.#place);
    this.step();
  }

  #stuck(): boolean {
    const context = this.#desk?.context;
    if (!(context instanceof AudioContext)) return false;
    const { state } = context;
    const still = performance.now() - this.#moved;
    return state === "closed" || still > (state === "running" ? STUCK : PATIENCE);
  }

  step(): void {
    const desk = this.#desk;
    if (!desk) return;
    const { context, maestro } = desk;
    const moving = context.currentTime !== this.#heard;
    if (moving) this.#asked = false;
    if (moving || (context.state !== "running" && !this.#asked)) this.#moved = performance.now();
    this.#heard = context.currentTime;
    if (context.state !== "closed") maestro.step();
  }

  stocked(): Promise<void> {
    return this.#pantry.settled();
  }

  get score(): string {
    return this.#desk?.maestro.score ?? "";
  }

  #mix(): void {
    for (const bus of ["music", "effects"] as const) this.#desk?.rig.level(bus, this.#share[bus]);
  }

  level(bus: Bus, share: number): void {
    this.#share[bus] = share;
    this.#mix();
  }

  hear(scene: Scene, ear: Ear): void {
    const mood = this.#feeler.feel(scene);
    const noticed = this.#watcher.notice(scene);
    if (!this.#desk) return;
    const { maestro, tray, stove } = this.#desk;
    maestro.hear(scene, mood);
    stove.tend(scene);
    for (const order of [...scene.cues.flatMap((cue) => ordersOf(cue, scene)), ...noticed]) {
      const seat = seatOf(order, scene, ear);
      if (seat) tray.serve(order, seat, maestro.tune);
    }
    for (const cue of scene.cues) {
      const word = wordOf(cue, scene);
      if (word) this.#speak(word, quietFor(word, scene));
    }
  }

  #speak(word: WordId, quiet?: number): void {
    if (!this.#desk) return;
    const { clerk, tray, context } = this.#desk;
    const saying = clerk.call(word, context.currentTime, quiet);
    if (saying) tray.say(saying);
  }

  enter(place: Place): void {
    const word = wordAt(this.#place, place);
    if (word) this.#speak(word);
    this.#place = place;
    if (place === "gather" || place === "match") void this.#pantry.stock("foley");
    if (place === "match") {
      this.#feeler = new Feeler();
      this.#watcher = new Watcher();
    } else this.#desk?.stove.off();
    this.#desk?.maestro.enter(place);
  }

  tap(tap: Tap): void {
    this.#desk?.tray.tap(tap);
  }

  hush(on: boolean): void {
    const context = this.#desk?.context;
    if (!(context instanceof AudioContext)) return;
    this.#asked = false;
    this.#moved = performance.now();
    (on ? context.suspend() : context.resume()).catch(quiet);
  }
}
