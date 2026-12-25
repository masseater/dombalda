import type { Ear, Link, Parcel } from "#/net/index.ts";
import { Table } from "#/table/index.ts";
import type { Plan } from "#/table/index.ts";
import { Guest } from "./guest.ts";
import type { Host } from "./host.ts";
import type { Dish, Order, Start } from "./kitchen.ts";

const LAST = 500;

export interface Stove {
  take(order: Order): void;
  onDish(serve: (dish: Dish) => void): void;
  stop(): void;
}

export function apart(): Stove {
  const worker = new Worker(new URL("./kitchen.worker.ts", import.meta.url), { type: "module" });
  return {
    take: (order) => {
      worker.postMessage(order);
    },
    onDish: (serve) => {
      worker.addEventListener("message", ({ data }: MessageEvent<Dish>) => {
        serve(data);
      });
    },
    stop: () => {
      worker.terminate();
    },
  };
}

function looped(seat: (link: Link) => Ear, guest: Guest): Guest {
  const hear = (parcel: Parcel) => {
    guest.hear(parcel);
  };
  const ear = seat({ send: hear, toss: hear, close: () => {} });
  guest.join({ send: ear.hear, toss: ear.hear, close: ear.leave });
  return guest;
}

export class House {
  readonly #stove: Stove;
  readonly #links = new Map<number, Link>();
  #lines = 0;
  #done: () => void = () => {};

  constructor(start: Start, token: string, guest: Guest, stove: Stove) {
    this.#stove = stove;
    stove.onDish((dish) => {
      if (dish.kind === "done") {
        this.#done();
        return;
      }
      const link = this.#links.get(dish.line);
      if (dish.kind === "close") {
        this.#links.delete(dish.line);
        link?.close();
      } else link?.[dish.kind](dish.parcel);
    });
    stove.take(start);
    looped((link) => this.sit(token, link), guest);
  }

  sit(token: string, link: Link): Ear {
    const line = this.#lines++;
    this.#links.set(line, link);
    this.#stove.take({ kind: "sit", line, token });
    return {
      hear: (parcel) => {
        this.#stove.take({ kind: "hear", line, parcel });
      },
      leave: () => {
        this.#links.delete(line);
        this.#stove.take({ kind: "leave", line });
      },
    };
  }

  async finish(): Promise<void> {
    await new Promise<void>((resolve) => {
      this.#done = resolve;
      setTimeout(resolve, LAST);
      this.#stove.take({ kind: "last" });
    });
  }

  close(): void {
    this.#stove.stop();
  }
}

export class Screening {
  readonly host: Host;
  readonly #table: Table;
  #now = 0;

  constructor(plan: Plan, seat: number) {
    this.#table = new Table(plan);
    this.host = looped((link) => this.#table.watch(seat, link), new Guest(() => this.#now));
    this.#table.start(0);
  }

  beat(now: number): void {
    this.#now = now;
    this.#table.beat(now);
  }
}
