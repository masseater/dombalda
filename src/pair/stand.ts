import { serve } from "#/darkroom/index.ts";
import { relay } from "./relay.ts";
import { Seat } from "./seat.ts";

export class Stand {
  readonly #began = performance.now();
  readonly #seats: Seat[] = [];
  readonly #served: { url: string; close: () => Promise<void> };
  readonly #call: ReturnType<typeof relay> | undefined;

  private constructor(served: { url: string; close: () => Promise<void> }, near: boolean) {
    this.#served = served;
    this.#call = near ? relay() : undefined;
  }

  static async open(near: boolean): Promise<Stand> {
    return new Stand(await serve(), near);
  }

  #secs(from: number): string {
    return ((performance.now() - from) / 1000).toFixed(1);
  }

  log(...words: (string | number)[]): void {
    console.log(this.#secs(this.#began).padStart(5), ...words);
  }

  async timed<T>(what: string, deed: Promise<T>): Promise<T> {
    const from = performance.now();
    const done = await deed;
    this.log(what, this.#secs(from) + "秒");
    return done;
  }

  async marks(seat: Seat): Promise<void> {
    const { made, found, joined } = await seat.wiring();
    const [calling, seen, linked] = [made, found, joined].map((at) => (at / 1000).toFixed(1));
    this.log("ページを開いてから、呼び始め", calling!, "見つかる", seen!, "つながる", linked!);
  }

  async seat(name: string, kept?: string): Promise<Seat> {
    const seat = await Seat.open({ name, url: this.#served.url, call: this.#call, kept });
    this.#seats.push(seat);
    return seat;
  }

  async ticking(...players: Seat[]): Promise<void> {
    const before = await Promise.all(players.map(async (each) => (await each.kept())?.tick ?? 0));
    for (const [at, player] of players.entries())
      await player.until(
        "試合が進まない",
        10,
        ({ stage, tick }) => stage === "over" || tick > before[at]! + 45,
      );
  }

  async shoot(): Promise<void> {
    for (const each of this.#seats)
      await each.page.screenshot({ path: `out/pair-${each.name}.png` }).catch(() => {});
  }

  async close(): Promise<void> {
    await Promise.all(this.#seats.map((each) => each.close().catch(() => {})));
    await this.#served.close();
  }
}
