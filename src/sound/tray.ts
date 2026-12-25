import { clamp } from "#/math.ts";
import { RANKS } from "./order.ts";
import type { Crowd, Order, Rank } from "./order.ts";
import type { AirId, DishId, Pantry, Serving, TapId } from "./pantry.ts";
import type { Lane, Rig } from "./rig.ts";

export interface Bite {
  dish: DishId;
  rank: Rank;
  at: number;
  db: number;
  rate: number;
}

export interface Seat {
  db: number;
  pan: number;
  far: number;
}

export interface Loop {
  source: AudioBufferSourceNode;
  gain: AudioParam;
  rate: AudioParam;
  pan: AudioParam;
}

interface Served {
  source: AudioBufferSourceNode;
  gain: GainNode;
  key: string;
  weight: number;
  until: number;
}

interface Way {
  at: number;
  db: number;
  pan: number;
  rate: number;
  key: string;
  weight: number;
  skip?: number;
  lid?: number;
  echo?: number;
}

const MOST = 30;
const HEARD = -36;
const CROWDS: Record<Crowd, { most: number; gap: number }> = {
  blow: { most: 4, gap: 0.03 },
  deep: { most: 2, gap: 0.1 },
  break: { most: 3, gap: 0.05 },
  scatter: { most: 2, gap: 0.12 },
  swing: { most: 3, gap: 0.05 },
  step: { most: 5, gap: 0.05 },
  post: { most: 3, gap: 0.05 },
  mob: { most: 3, gap: 0.05 },
  town: { most: 4, gap: 0.06 },
  glass: { most: 2, gap: 0.14 },
  car: { most: 3, gap: 0.07 },
  axle: { most: 6, gap: 0 },
  wagon: { most: 5, gap: 0 },
};
const ALONE = { most: 2, gap: 0.09 } as const;
const VOICE = { most: 1, gap: 0.7 } as const;
const DUCK: Record<Rank, readonly [deep: number, secs: number] | undefined> = {
  star: [0.42, 0.6],
  main: [0.75, 0.16],
  side: undefined,
  garnish: undefined,
};
const JITTER = 0.8;
const TAP_DB = -5;
const CENTRE: Seat = { db: 0, pan: 0, far: 0 };
const LID = { open: 18_000, half: 140, steep: 1.6, from: 40 } as const;
const SOUND = { from: 120, speed: 340 } as const;
const SOFTLY = 0.012;

const gainOf = (db: number) => 10 ** (db / 20);
const weightOf = (rank: Rank, db: number) => RANKS.indexOf(rank) * 100 + db;
const lidOf = (far: number) =>
  far < LID.from ? 0 : LID.open / (1 + (far / LID.half) ** LID.steep);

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

  #room(key: string, { most, gap }: { most: number; gap: number }, weight: number): boolean {
    const now = this.#rig.context.currentTime;
    const since = now - (this.#last.get(key) ?? -9);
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
    served.gain.gain.setTargetAtTime(0, now, 0.008);
    served.source.stop(now + 0.05);
    this.#served = this.#served.filter((each) => each !== served);
  }

  serve(order: Order, seat: Seat = CENTRE): void {
    const { dish, rank, crowd, who, late = 0, until, shift = 0, blow } = order;
    const db = order.db + seat.db;
    if (db < HEARD) return;
    const key = [crowd ?? (who === undefined ? dish : "voice"), who ?? ""].join("");
    const limit = crowd ? CROWDS[crowd] : who === undefined ? ALONE : VOICE;
    const weight = weightOf(rank, db);
    const serving = this.#pantry.dish(dish);
    if (!serving || !this.#room(key, limit, weight)) return;
    const rate = 2 ** ((shift + (crowd ? this.#chance() * JITTER : 0)) / 12);
    const strong = rank === "star" || rank === "main";
    const lane: Lane = blow ? "blow" : strong ? "front" : "back";
    const away = blow ? 0 : Math.max(0, seat.far - SOUND.from) / SOUND.speed;
    const spare = until === undefined ? 0 : until - serving.secs / rate;
    const skip = Math.max(0, -spare) * rate;
    const at = this.#rig.context.currentTime + late + away + Math.max(0, spare);
    const { echo = strong ? 0.4 : 0.15 } = order;
    const lid = lidOf(seat.far);
    this.#play(serving, { at, db, pan: seat.pan, rate, key, weight, skip, lid, echo }, lane);
    this.#trace({ dish, rank, at, db, rate });
    const duck = DUCK[rank];
    if (duck) this.#rig.yield(at, duck[0], Math.min(duck[1], serving.secs * 0.7));
  }

  tap(tap: TapId): void {
    const serving = this.#pantry.tap(tap);
    const weight = weightOf("star", 0);
    if (!serving || !this.#room(tap, ALONE, weight)) return;
    const at = this.#rig.context.currentTime;
    this.#play(serving, { at, db: TAP_DB, pan: 0, rate: 1, key: tap, weight }, "blow");
  }

  loop(air: AirId): Loop | undefined {
    const serving = this.#pantry.air(air);
    if (!serving) return undefined;
    const { context } = this.#rig;
    const source = new AudioBufferSourceNode(context, {
      buffer: serving.buffer,
      loop: true,
      loopStart: serving.at,
      loopEnd: serving.at + serving.secs,
    });
    const gain = new GainNode(context, { gain: 0 });
    const place = new StereoPannerNode(context);
    source.connect(gain).connect(place).connect(this.#rig.lane("back"));
    source.start(0, serving.at);
    return { source, gain: gain.gain, rate: source.playbackRate, pan: place.pan };
  }

  #play({ buffer, at: from, secs }: Serving, way: Way, lane: Lane): void {
    const { context } = this.#rig;
    const { at, db, pan, rate, key, weight, skip = 0, lid = 0, echo = 0 } = way;
    const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate });
    const gain = new GainNode(context, { gain: gainOf(db) });
    const place = new StereoPannerNode(context, { pan: clamp(pan, -1, 1) });
    const heard =
      lid > 0 ? new BiquadFilterNode(context, { type: "lowpass", frequency: lid, Q: 0.4 }) : gain;
    if (heard !== gain) gain.connect(heard);
    source.connect(gain);
    heard.connect(place).connect(this.#rig.lane(lane));
    const send = new GainNode(context, { gain: echo });
    if (echo > 0) heard.connect(send).connect(this.#rig.echo);
    if (skip > 0) {
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(gainOf(db), at + SOFTLY);
    }
    source.start(at, from + skip, secs - skip);
    source.addEventListener("ended", () => {
      place.disconnect();
      send.disconnect();
    });
    this.#served.push({ source, gain, key, weight, until: at + (secs - skip) / rate });
  }
}
