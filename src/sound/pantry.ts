import pressed from "./pressed.json" with { type: "json" };

type DiscId = keyof typeof pressed.discs;
export type DishId = keyof typeof pressed.menus.foley;
export type AirId = keyof typeof pressed.menus.air;
export type TapId = keyof typeof pressed.menus.board;

interface Disc {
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

const DISHES: Record<DishId, Spot> = pressed.menus.foley;
const AIRS: Record<AirId, Spot> = pressed.menus.air;
const TAPS: Record<TapId, Spot> = pressed.menus.board;
const MARK = 0.05;
const MARK_WITHIN = 0.14;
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

  stock(disc: DiscId): Promise<void> {
    if (this.#open.has(disc)) return Promise.resolve();
    const going = this.#opening.get(disc) ?? this.#opened(disc);
    this.#opening.set(disc, going);
    return going;
  }

  async settled(): Promise<void> {
    while (this.#opening.size > 0) await Promise.all(this.#opening.values());
  }

  dish(id: DishId): Serving | undefined {
    return this.#serving("foley", DISHES[id]);
  }

  air(id: AirId): Serving | undefined {
    return this.#serving("air", AIRS[id]);
  }

  tap(id: TapId): Serving | undefined {
    return this.#serving("board", TAPS[id]);
  }

  #serving(menu: DiscId, { at, secs }: Spot): Serving | undefined {
    const disc = this.#open.get(menu);
    return disc && { buffer: disc.buffer, at: at + disc.slip, secs };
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
    } catch {
      await new Promise((done) => setTimeout(done, RETRY));
    } finally {
      this.#opening.delete(disc);
    }
  }
}
