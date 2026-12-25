import pressed from "./pressed.json" with { type: "json" };

type DiscId = keyof typeof pressed.discs;
export type GrooveId = keyof typeof pressed.grooves;
export type DishId = keyof typeof pressed.menus.foley;
export type TapId = keyof typeof pressed.menus.counter;
export type LineId = keyof typeof pressed.menus.clerk;

export interface Groove {
  disc: DiscId;
  bars: number;
  bpm: number;
  tail: number;
  lanes: Partial<Record<Lane, number>>;
}
export type Lane = "low" | "top" | "all";

export interface Disc {
  buffer: AudioBuffer;
  slip: number;
}

interface Spot {
  at: number;
  secs: number;
}

export interface Serving extends Spot {
  buffer: AudioBuffer;
}

const GROOVES = pressed.grooves as Record<GrooveId, Groove>;
const DISHES: Record<DishId, Spot> = pressed.menus.foley;
const TAPS: Record<TapId, Spot> = pressed.menus.counter;
const LINES: Record<LineId, Spot> = pressed.menus.clerk;
const MENUS: readonly DiscId[] = ["counter", "foley", "clerk"];
const MARK = 0.05;
const MARK_WITHIN = 0.14;
const KEEP_SECS = 210;
const RATE = 48_000;
const RETRY = 3000;

function slipOf(buffer: AudioBuffer): number {
  const data = buffer.getChannelData(0);
  const reach = Math.round(MARK_WITHIN * buffer.sampleRate);
  let best = 0;
  for (let at = 1; at < reach; at++) if (Math.abs(data[at]!) > Math.abs(data[best]!)) best = at;
  return best / buffer.sampleRate - MARK;
}

export class Pantry {
  readonly #decoder = new OfflineAudioContext(1, 1, RATE);
  readonly #sealed = new Map<DiscId, Promise<ArrayBuffer>>();
  readonly #opening = new Map<DiscId, Promise<void>>();
  readonly #open = new Map<DiscId, Disc>();
  #kept: readonly DiscId[] = [];

  keep(grooves: readonly GrooveId[]): void {
    this.#kept = grooves.map((id) => GROOVES[id].disc);
    for (const id of grooves) void this.want(id);
  }

  fetch(grooves: readonly GrooveId[]): void {
    for (const id of grooves) this.#bytes(GROOVES[id].disc).catch(() => undefined);
  }

  want(id: GrooveId): Promise<void> {
    return this.stock(GROOVES[id].disc);
  }

  stock(disc: DiscId): Promise<void> {
    const known = this.#open.get(disc);
    if (known) {
      this.#open.delete(disc);
      this.#open.set(disc, known);
      return Promise.resolve();
    }
    const going = this.#opening.get(disc) ?? this.#opened(disc);
    this.#opening.set(disc, going);
    return going;
  }

  async settled(): Promise<void> {
    while (this.#opening.size > 0) await Promise.all(this.#opening.values());
  }

  take(id: GrooveId): { groove: Groove; disc: Disc } | undefined {
    const groove = GROOVES[id];
    const disc = this.#open.get(groove.disc);
    return disc && { groove, disc };
  }

  dish(id: DishId): Serving | undefined {
    return this.#serving("foley", DISHES[id]);
  }

  tap(id: TapId): Serving | undefined {
    return this.#serving("counter", TAPS[id]);
  }

  line(id: LineId): Serving | undefined {
    return this.#serving("clerk", LINES[id]);
  }

  #serving(menu: DiscId, { at, secs }: Spot): Serving | undefined {
    const disc = this.#open.get(menu);
    return disc && { buffer: disc.buffer, at: at + disc.slip, secs };
  }

  has(id: GrooveId): boolean {
    return this.#open.has(GROOVES[id].disc);
  }

  #bytes(disc: DiscId): Promise<ArrayBuffer> {
    const known = this.#sealed.get(disc);
    if (known) return known;
    const { seal } = pressed.discs[disc];
    const going = fetch(`${import.meta.env.BASE_URL}sound/${disc}.webm?v=${seal}`).then(
      (answer) => {
        if (!answer.ok) throw new Error(`${disc} を取れない ${answer.status}`);
        return answer.arrayBuffer();
      },
    );
    this.#sealed.set(disc, going);
    going.catch(() => setTimeout(() => this.#sealed.delete(disc), RETRY));
    return going;
  }

  async #opened(disc: DiscId): Promise<void> {
    try {
      const bytes = await this.#bytes(disc);
      const buffer = await this.#decoder.decodeAudioData(bytes.slice(0));
      this.#open.set(disc, { buffer, slip: slipOf(buffer) });
      this.#tidy(disc);
    } catch {
      await new Promise((done) => setTimeout(done, RETRY));
    } finally {
      this.#opening.delete(disc);
    }
  }

  #tidy(fresh: DiscId): void {
    let secs = 0;
    for (const [disc, { buffer }] of this.#open) if (!MENUS.includes(disc)) secs += buffer.duration;
    for (const [disc, { buffer }] of this.#open) {
      if (secs <= KEEP_SECS) return;
      if (disc === fresh || MENUS.includes(disc) || this.#kept.includes(disc)) continue;
      this.#open.delete(disc);
      secs -= buffer.duration;
    }
  }
}
