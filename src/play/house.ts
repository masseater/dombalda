import type { Ear, Link, Parcel } from "#/net/index.ts";
import { Table } from "#/table/index.ts";
import type { Plan } from "#/table/index.ts";
import { Guest } from "./guest.ts";
import type { Host } from "./host.ts";

const OWNER = "owner";

function looped(seat: (link: Link) => Ear, guest: Guest): Guest {
  const hear = (parcel: Parcel) => {
    guest.hear(parcel);
  };
  const ear = seat({
    send: hear,
    toss: hear,
    close: () => {},
  });
  guest.join({
    send: ear.hear,
    toss: ear.hear,
    close: () => {
      ear.leave();
    },
  });
  return guest;
}

export class House {
  readonly host: Host;
  readonly #table: Table;
  readonly #timer: number;

  constructor(plan: Plan) {
    this.#table = new Table(plan, () => performance.now());
    const guest = looped((link) => this.#table.sit(OWNER, link), new Guest());
    this.host = guest;
    this.#timer = window.setInterval(() => {
      this.#table.beat(performance.now());
    }, 8);
  }

  sit(token: string, link: Link): Ear {
    return this.#table.sit(token, link);
  }

  close(): void {
    window.clearInterval(this.#timer);
    this.#table.close();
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
