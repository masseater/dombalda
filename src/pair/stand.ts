import type { WebSocketRoute } from "playwright-core";
import { serve, servePublished } from "#/darkroom/index.ts";
import { chrome, safari } from "./booth.ts";
import type { Browser } from "./booth.ts";
import { relay } from "./relay.ts";
import { Seat } from "./seat.ts";

type Served = Awaited<ReturnType<typeof serve>>;
type Call = (socket: WebSocketRoute) => void;

interface Wish {
  kept?: string | undefined;
  on?: Browser;
  flags?: readonly string[];
  call?: Call;
}

export class Stand {
  readonly #began = performance.now();
  readonly #seats: Seat[] = [];
  readonly #faults = new Map<string, number>();
  readonly #served: Served;
  readonly #call: Call | undefined;

  private constructor(served: Served, call: Call | undefined) {
    this.#served = served;
    this.#call = call;
  }

  static async open({ near, built }: { near: boolean; built: boolean }): Promise<Stand> {
    return new Stand(await (built ? servePublished() : serve()), near ? relay() : undefined);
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
    const wiring = await seat.wiring();
    if (!wiring) return;
    const { made, found, joined } = wiring;
    const [calling, seen, linked] = [made, found, joined].map((at) => (at / 1000).toFixed(1));
    this.log("ページを開いてから、呼び始め", calling!, "見つかる", seen!, "つながる", linked!);
  }

  async seat(name: string, { kept, on = "chrome", flags = [], call }: Wish = {}): Promise<Seat> {
    const luggage: Record<string, string> = kept
      ? { "dombalda.token": name, "dombalda.kept": kept }
      : {};
    const onFault = (message: string) => {
      this.#faults.set(message, (this.#faults.get(message) ?? 0) + 1);
    };
    const booth =
      on === "chrome"
        ? await chrome({ call: call ?? this.#call, flags, luggage, onFault })
        : await safari(on === "iphone");
    const seat = new Seat(name, booth, this.#served.url);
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
    for (const each of this.#seats) await each.shot(`out/pair-${each.name}.png`).catch(() => {});
  }

  async close(): Promise<void> {
    await Promise.all(this.#seats.map((each) => each.close().catch(() => {})));
    await this.#served.close();
    for (const [message, count] of this.#faults) this.log(`画面の誤り ${count}回`, message);
  }
}
