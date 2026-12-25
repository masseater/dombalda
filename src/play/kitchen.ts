import type { Ear, Parcel } from "#/net/index.ts";
import { Table } from "#/table/index.ts";
import type { Plan } from "#/table/index.ts";
import { deflated, inflated } from "#/wire/index.ts";

export type Start = { kind: "cook"; plan: Plan } | { kind: "warm"; save: string; held: boolean };

export type Order =
  | Start
  | { kind: "sit"; line: number; token: string }
  | { kind: "hear"; line: number; parcel: Parcel }
  | { kind: "leave"; line: number }
  | { kind: "last" };

export type Dish =
  | { kind: "send"; line: number; parcel: Parcel }
  | { kind: "toss"; line: number; parcel: Parcel }
  | { kind: "close"; line: number }
  | { kind: "done" };

const SAVE_EVERY = 1000;

export async function warmed(pressed: Parcel, held: boolean): Promise<Start | undefined> {
  try {
    const save = await inflated(pressed);
    return Table.resume(save, () => 0) && { kind: "warm", save, held };
  } catch {
    return undefined;
  }
}

export class Kitchen {
  readonly #serve: (dish: Dish) => void;
  readonly #clock: () => number;
  readonly #ears = new Map<number, Ear>();
  #table: Table | undefined;
  #saved = -SAVE_EVERY;
  #last = "";
  #owed = false;
  #pressing = false;

  constructor(serve: (dish: Dish) => void, clock: () => number) {
    this.#serve = serve;
    this.#clock = clock;
  }

  take(order: Order): void {
    if (order.kind === "cook") this.#table = new Table(order.plan, this.#clock);
    else if (order.kind === "warm") this.#table = Table.resume(order.save, this.#clock, order.held);
    else if (order.kind === "sit") this.#sit(order.line, order.token);
    else if (order.kind === "hear") this.#ears.get(order.line)?.hear(order.parcel);
    else if (order.kind === "last") void this.#finish();
    else {
      this.#ears.get(order.line)?.leave();
      this.#ears.delete(order.line);
    }
  }

  #sit(line: number, token: string): void {
    this.#owed = true;
    const ear = this.#table?.sit(token, {
      send: (parcel) => {
        this.#serve({ kind: "send", line, parcel });
      },
      toss: (parcel) => {
        this.#serve({ kind: "toss", line, parcel });
      },
      close: () => {
        this.#ears.delete(line);
        this.#serve({ kind: "close", line });
      },
    });
    if (ear) this.#ears.set(line, ear);
  }

  beat(): void {
    const table = this.#table;
    if (!table) return;
    const now = this.#clock();
    const { stage } = table;
    table.beat(now);
    if (table.stage !== stage) this.#owed = true;
    if (this.#pressing || (!this.#owed && now - this.#saved < SAVE_EVERY)) return;
    this.#saved = now;
    void this.#save(table);
  }

  async #finish(): Promise<void> {
    if (this.#table) await this.#save(this.#table);
    this.#serve({ kind: "done" });
  }

  async #save(table: Table): Promise<void> {
    const text = table.save();
    if (text === this.#last && !this.#owed) return;
    this.#last = text;
    this.#owed = false;
    this.#pressing = true;
    table.hand(await deflated(text));
    this.#pressing = false;
  }
}
