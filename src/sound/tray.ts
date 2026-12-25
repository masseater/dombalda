import { clamp } from "#/math.ts";
import { RANKS } from "./orders.ts";
import type { Crowd, Order, Rank } from "./orders.ts";
import type { Saying } from "./clerk.ts";
import type { DishId, Pantry, Serving, TapId } from "./pantry.ts";
import type { Rig } from "./rig.ts";

export interface Bite {
  dish: string;
  rank: Rank;
  at: number;
  db: number;
  rate: number;
}

export interface Seat {
  db: number;
  pan: number;
}

interface Served {
  source: AudioBufferSourceNode;
  gain: GainNode;
  key: string;
  weight: number;
  until: number;
}

const MOST = 24;
const HEARD = -34;
const CROWDS: Record<Crowd, { most: number; gap: number }> = {
  swing: { most: 4, gap: 0.03 },
  hurt: { most: 5, gap: 0.025 },
  thud: { most: 2, gap: 0.05 },
  mob: { most: 3, gap: 0.045 },
  post: { most: 3, gap: 0.06 },
  splash: { most: 2, gap: 0.07 },
  pop: { most: 3, gap: 0.045 },
  wind: { most: 2, gap: 0.08 },
};
const ALONE = { most: 2, gap: 0.09 };
const DUCK: Record<Rank, readonly [deep: number, secs: number] | undefined> = {
  star: [0.4, 0.7],
  main: [0.75, 0.16],
  side: undefined,
  garnish: undefined,
};
const JITTER = 0.55;
const TUNED: ReadonlySet<DishId> = new Set([
  ...(["prime", "primeMate", "warm", "level", "shaken", "dripped", "grated", "cracked"] as const),
  ...(["cash", "turnOurs", "turnTheirs", "scumGone", "thanks", "heal", "wanted"] as const),
  ...(["tofuA", "tofuUlt", "hamaguriA", "hamaguriUlt", "shiitakeUlt"] as const),
]);
const TAP_DB = -5;
const SAY_DB = 0;
const CENTRE: Seat = { db: 0, pan: 0 };

const gainOf = (db: number) => 10 ** (db / 20);
const weightOf = (rank: Rank, db: number) => RANKS.indexOf(rank) * 100 + db;

export class Tray {
  readonly #rig: Rig;
  readonly #pantry: Pantry;
  readonly #trace: (bite: Bite) => void;
  readonly #last = new Map<string, number>();
  #served: Served[] = [];
  #roll = 11;

  constructor(rig: Rig, pantry: Pantry, trace: (bite: Bite) => void) {
    this.#rig = rig;
    this.#pantry = pantry;
    this.#trace = trace;
  }

  #chance(): number {
    this.#roll = (this.#roll * 16807) % 2147483647;
    return (this.#roll / 2147483647) * 2 - 1;
  }

  #room(key: string, crowd: Crowd | undefined, weight: number): boolean {
    const now = this.#rig.context.currentTime;
    const { most, gap } = crowd ? CROWDS[crowd] : ALONE;
    const since = now - (this.#last.get(key) ?? -1);
    this.#served = this.#served.filter(({ until }) => until > now);
    const alike = this.#served.filter((each) => each.key === key);
    const lightest = (among: readonly Served[]) =>
      among.reduce((least, each) => (each.weight < least.weight ? each : least));
    if (since < gap && alike.some((each) => each.weight >= weight)) return false;
    for (const [among, limit] of [
      [alike, most],
      [this.#served, MOST],
    ] as const) {
      if (among.length < limit) continue;
      const least = lightest(among);
      if (least.weight > weight) return false;
      this.#drop(least);
    }
    this.#last.set(key, now);
    return true;
  }

  #drop(served: Served): void {
    const now = this.#rig.context.currentTime;
    served.gain.gain.cancelScheduledValues(now);
    served.gain.gain.setTargetAtTime(0, now, 0.006);
    served.source.stop(now + 0.04);
    this.#served = this.#served.filter((each) => each !== served);
  }

  serve(order: Order, seat: Seat = CENTRE, tune = 1): void {
    const { dish, rank, crowd, late = 0, shift = 0 } = order;
    const db = order.db + seat.db;
    if (db < HEARD) return;
    const key = crowd ?? dish;
    const weight = weightOf(rank, db);
    const serving = this.#pantry.dish(dish);
    if (!serving || !this.#room(key, crowd, weight)) return;
    const bend = 2 ** ((shift + (crowd ? this.#chance() * JITTER : 0)) / 12);
    const at = this.#rig.context.currentTime + late;
    const out = rank === "star" || rank === "main" ? this.#rig.front : this.#rig.back;
    const rate = TUNED.has(dish) ? bend * tune : bend;
    this.#play(serving, { at, db, pan: seat.pan, rate, key, weight }, out);
    this.#trace({ dish, rank, at, db, rate });
    const duck = DUCK[rank];
    if (duck) this.#rig.yield(at, duck[0], Math.min(duck[1], serving.secs * 0.7));
  }

  tap(tap: TapId): void {
    const serving = this.#pantry.tap(tap);
    const weight = weightOf("star", 0);
    if (!serving || !this.#room(tap, undefined, weight)) return;
    const at = this.#rig.context.currentTime;
    this.#play(serving, { at, db: TAP_DB, pan: 0, rate: 1, key: tap, weight }, this.#rig.front);
  }

  say({ line, at }: Saying): void {
    const serving = this.#pantry.line(line);
    if (!serving) return;
    const said = { at, db: SAY_DB, pan: 0, rate: 1, key: "clerk", weight: weightOf("star", 0) };
    this.#play(serving, said, this.#rig.voice);
    this.#trace({ dish: ["clerk", line].join(":"), rank: "main", at, db: SAY_DB, rate: 1 });
    this.#rig.attend(at, serving.secs);
  }

  loop(dish: DishId): GainNode | undefined {
    const serving = this.#pantry.dish(dish);
    if (!serving) return undefined;
    const { context, back } = this.#rig;
    const source = new AudioBufferSourceNode(context, {
      buffer: serving.buffer,
      loop: true,
      loopStart: serving.at,
      loopEnd: serving.at + serving.secs,
    });
    const gain = new GainNode(context, { gain: 0 });
    source.connect(gain).connect(back);
    source.start(0, serving.at);
    return gain;
  }

  #play(
    { buffer, at: from, secs }: Serving,
    how: { at: number; db: number; pan: number; rate: number; key: string; weight: number },
    out: AudioNode,
  ): void {
    const { context } = this.#rig;
    const { at, db, pan, rate, key, weight } = how;
    const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate });
    const gain = new GainNode(context, { gain: gainOf(db) });
    const place = new StereoPannerNode(context, { pan: clamp(pan, -1, 1) });
    source.connect(gain).connect(place).connect(out);
    source.start(at, from, secs);
    source.addEventListener("ended", () => {
      place.disconnect();
    });
    this.#served.push({ source, gain, key, weight, until: at + secs / rate });
  }
}
