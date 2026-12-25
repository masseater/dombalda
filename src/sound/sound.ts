import { actionOf } from "#/heroes/index.ts";
import { clamp, gap } from "#/math.ts";
import { POST_IDS } from "#/rules/index.ts";
import type { Cue } from "#/rules/index.ts";
import { stillFor } from "#/stage/index.ts";
import type { Ear } from "#/stage/index.ts";
import { Hums } from "./hums.ts";
import type { Order } from "./order.ts";
import { ordersOf } from "./orders.ts";
import type { Heard } from "./orders.ts";
import { Pantry } from "./pantry.ts";
import type { TapId } from "./pantry.ts";
import { Rails } from "./rails.ts";
import { Rig, UNITY } from "./rig.ts";
import type { Bus } from "./rig.ts";
import { Tray } from "./tray.ts";
import type { Bite, Seat } from "./tray.ts";
import { Treads } from "./treads.ts";
import { Watcher } from "./watcher.ts";

export type Tap = TapId;
export type Place = "title" | "gather" | "match" | "result";

interface Desk {
  context: BaseAudioContext;
  rig: Rig;
  tray: Tray;
  hums: Hums;
  furnished: boolean;
}

const quiet = () => undefined;
const EVERY = 60;
const STUCK = 700;
const PATIENCE = 3000;
const GESTURES = ["pointerup", "touchend", "click", "keydown"] as const;
const FADE = 22;
const CARRY = 45;
const SPREAD = { full: 25, most: 0.7 } as const;
const BREATH = { near: 60, far: 170 } as const;
const SLIP = { secs: 0.26, late: 0.14 } as const;

function seatOf({ spot, carry = CARRY }: Order, ear: Ear): Seat {
  if (!spot) return { db: 0, pan: 0, far: 0 };
  const far = gap(spot.x, spot.z, ear.x, ear.z);
  const aside = (spot.x - ear.x) * ear.sideX + (spot.z - ear.z) * ear.sideZ;
  const pan = (aside / Math.max(far, 1)) * Math.min(1, far / SPREAD.full) * SPREAD.most;
  return { far, pan, db: -FADE * Math.log10(Math.max(1, far / carry)) };
}

export class Sound {
  readonly #open: () => BaseAudioContext;
  readonly #trace: (bite: Bite) => void;
  readonly #pantry = new Pantry();
  readonly #share: Record<Bus, number> = { music: UNITY, effects: UNITY };
  #watcher = new Watcher();
  #treads = new Treads();
  #rails = new Rails();
  #desk: Desk | undefined;
  #place: Place = "title";
  #heard = 0;
  #moved = 0;
  #asked = false;

  constructor(
    open: () => BaseAudioContext = () => new AudioContext({ latencyHint: "interactive" }),
    trace: (bite: Bite) => void = quiet,
  ) {
    this.#open = open;
    this.#trace = trace;
    void this.#pantry.stock("board");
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
    this.#desk = { context, rig, tray, hums: new Hums(tray, context), furnished: false };
    this.#moved = performance.now();
    this.#asked = false;
    for (const bus of ["music", "effects"] as const) rig.level(bus, this.#share[bus]);
    this.step();
  }

  #stuck(): boolean {
    const context = this.#desk?.context;
    if (!(context instanceof AudioContext)) return false;
    const still = performance.now() - this.#moved;
    const running = context.state === "running";
    return context.state === "closed" || still > (running ? STUCK : PATIENCE);
  }

  step(): void {
    const desk = this.#desk;
    if (!desk) return;
    const { context } = desk;
    const moving = context.currentTime !== this.#heard;
    if (moving) this.#asked = false;
    if (moving || (context.state !== "running" && !this.#asked)) this.#moved = performance.now();
    this.#heard = context.currentTime;
    this.#furnish(desk);
  }

  #furnish(desk: Desk): void {
    if (desk.furnished) return;
    const [left, right] = [this.#pantry.air("canyonL"), this.#pantry.air("canyonR")];
    if (!left || !right) return;
    desk.furnished = true;
    desk.rig.furnish(left, right).catch(quiet);
  }

  stocked(): Promise<void> {
    return this.#pantry.settled();
  }

  level(bus: Bus, share: number): void {
    this.#share[bus] = share;
    this.#desk?.rig.level(bus, share);
  }

  enter(place: Place): void {
    this.#place = place;
    if (place === "gather" || place === "match") {
      void this.#pantry.stock("foley");
      void this.#pantry.stock("air");
    }
    if (place === "match") {
      this.#watcher = new Watcher();
      this.#treads = new Treads();
      this.#rails = new Rails();
      return;
    }
    this.#desk?.hums.hush();
    this.#desk?.rig.veil(false);
  }

  hear(scene: Heard, ear: Ear): void {
    const noticed = [
      ...this.#watcher.notice(scene),
      ...this.#treads.notice(scene, ear),
      ...this.#rails.notice(scene, ear),
    ];
    if (!this.#desk || this.#place !== "match") return;
    const { tray, hums, rig } = this.#desk;
    rig.veil((scene.now.heroes[scene.you]?.out ?? 0) > 0);
    hums.tend(scene, ear);
    for (const cue of scene.cues) this.#shape(cue, scene, ear, rig);
    const called = scene.cues.flatMap((cue) => ordersOf(cue, scene));
    for (const order of [...called, ...noticed]) tray.serve(order, seatOf(order, ear));
  }

  #shape(cue: Cue, { now, you }: Heard, ear: Ear, rig: Rig): void {
    if (cue.kind === "hit" && cue.to < POST_IDS && (cue.to === you || cue.by === you)) {
      const secs = stillFor(cue.harm, cue.heavy);
      if (secs > 0) rig.still(secs);
    }
    if (cue.kind === "dodge" && (cue.by === you || cue.from === you))
      rig.still(SLIP.secs, SLIP.late);
    if (cue.kind !== "act" || cue.act !== "ult") return;
    const hero = now.heroes[cue.by];
    if (!hero) return;
    const far = cue.by === you ? 0 : gap(cue.x, cue.z, ear.x, ear.z);
    const depth = 1 - clamp((far - BREATH.near) / (BREATH.far - BREATH.near), 0, 1);
    if (depth > 0) rig.inhale(actionOf(hero.hero, "ult", 0).windup, depth);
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
