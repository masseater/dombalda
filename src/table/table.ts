import { Brain, mateOf } from "#/brains/index.ts";
import type { Mind, Wit } from "#/brains/index.ts";
import {
  ASK,
  EDITION,
  Feed,
  goneFor,
  OPCODE,
  parcelOf,
  readOrder,
  ROOM,
  saveIn,
} from "#/net/index.ts";
import type { Ask, Ear, Link, Order, Parcel, RoomCard, SeatCard, Stage } from "#/net/index.ts";
import { AKA, CREW, diceOf, HEROES, idle, rival, SHIRO, SIDES, TICKS } from "#/rules/index.ts";
import type { HeroId, Intent, TemperId } from "#/rules/index.ts";
import { Bout, stored } from "#/sim/index.ts";
import type { StoredWorld } from "#/sim/index.ts";
import { readable, reread, written } from "#/wire/index.ts";
import type { Reader } from "#/wire/index.ts";
import { Tray } from "./tray.ts";

interface Line {
  readonly link: Link;
  since: number;
  acked: number;
  stamp: number;
  stampAt: number;
  budget: number;
  counted: number;
}

interface Chair {
  readonly card: SeatCard;
  readonly tray: Tray;
  token: string;
  line: Line | undefined;
  heard: number;
  away: number;
}

export interface Plan {
  seed: number;
  temper: TemperId;
  cast?: readonly HeroId[];
}

interface Kept {
  edition: number;
  temper: TemperId;
  roll: number;
  stage: Stage;
  round: number;
  host: number;
  chairs: { card: SeatCard; token: string }[];
  brains: { wit: Wit; mind: Mind }[];
  world: StoredWorld | undefined;
}

const STEP = 1000 / TICKS;
const GRACE = 1500;
const RESERVED = 25_000;
const SAVED = 8000;
const BEHIND = 15;
const LARGEST = 1200;
const BUDGET = { most: 90, perMs: 0.075, ask: 5 } as const;
const UNHEARD = 20;

export class Table {
  readonly #clock: () => number;
  #dice;
  readonly #cast: readonly HeroId[] | undefined;
  readonly #chairs: Chair[];
  #temper: TemperId;
  #stage: Stage = "gather";
  #bout: Bout | undefined;
  #brains: readonly Brain[] = [];
  #feeds = [new Feed(AKA), new Feed(SHIRO)] as const;
  #round = 0;
  #host = 0;
  #now = 0;
  #began = 0;
  #ticked = 0;
  #held = false;
  #reminded = 0;

  constructor(plan: Plan, clock: () => number = () => this.#now) {
    this.#clock = clock;
    this.#dice = diceOf(plan.seed);
    this.#cast = plan.cast;
    this.#temper = plan.temper;
    const heroes = this.#drawn();
    this.#chairs = heroes.map((hero, id) => ({
      card: {
        id,
        side: id < CREW ? AKA : SHIRO,
        hero,
        name: "",
        human: false,
        ready: false,
        linked: false,
      },
      tray: new Tray(),
      token: "",
      line: undefined,
      heard: 0,
      away: 0,
    }));
  }

  get stage(): Stage {
    return this.#stage;
  }

  static resume(text: string, clock: () => number, held = false): Table | undefined {
    const kept = reread(text) as Kept;
    if (kept.edition !== EDITION) return undefined;
    const table = new Table({ seed: kept.roll, temper: kept.temper }, clock);
    table.#dice = diceOf(kept.roll);
    table.#now = clock();
    table.#stage = kept.stage;
    table.#round = kept.round;
    table.#host = kept.host;
    for (const [at, { card, token }] of kept.chairs.entries()) {
      const chair = table.#chairs[at]!;
      Object.assign(chair.card, card, { linked: false });
      Object.assign(chair, { token, heard: -Infinity, away: table.#now });
    }
    if (kept.world) {
      table.#bout = new Bout(kept.world);
      table.#brains = kept.brains.map(({ wit, mind }) => new Brain(wit, 0, mind));
      table.#ticked = kept.world.tick;
      table.#began = table.#now - table.#ticked * STEP;
      for (const feed of table.#feeds) feed.put(table.#bout.world, table.#now);
      table.#held = held && kept.stage === "play";
    }
    return table;
  }

  save(): string {
    const kept: Kept = {
      edition: EDITION,
      temper: this.#temper,
      roll: this.#dice.state,
      stage: this.#stage,
      round: this.#round,
      host: this.#host,
      chairs: this.#chairs.map(({ card, token }) => ({ card, token })),
      brains: this.#brains.map(({ wit, mind }) => ({ wit, mind })),
      world: this.#bout && stored(this.#bout.world),
    };
    return written(kept);
  }

  #drawn(): readonly HeroId[] {
    return this.#cast ?? SIDES.flatMap(() => this.#dice.draw(HEROES, CREW));
  }

  #manned(): Brain[] {
    const mate = this.#chairs.some(({ card }) => card.human) ? mateOf(this.#temper) : this.#temper;
    return this.#chairs.map(
      ({ card }) =>
        new Brain(card.id < CREW ? mate : this.#temper, Math.floor(this.#dice.next() * 1e9)),
    );
  }

  #seatFor(token: string): Chair | undefined {
    const own = this.#chairs.find((each) => each.token === token);
    if (own) return own;
    const free = this.#chairs.find((each) => each.token === "" && each.card.id < CREW);
    if (free) return free;
    return this.#chairs.find(
      (each) => each.token !== "" && !each.line && this.#now - each.away > RESERVED,
    );
  }

  sit(token: string, link: Link): Ear {
    const chair = this.#seatFor(token);
    if (!chair || (this.#stage === "over" && chair.token !== token)) {
      link.send(goneFor(chair ? "over" : "full"));
      link.close();
      return { hear: () => {}, leave: () => {} };
    }
    if (this.#chairs.every((each) => !each.line)) this.#host = chair.card.id;
    if (chair.token !== token) this.#clear(chair);
    chair.token = token;
    this.#man(chair, true);
    return this.#linked(chair, link);
  }

  #man(chair: Chair, human: boolean): void {
    chair.card.human = human;
    const hero = this.#bout?.world.heroes[chair.card.id];
    if (hero) hero.human = human;
  }

  watch(id: number, link: Link): Ear {
    return this.#linked(this.#chairs[id]!, link);
  }

  #linked(chair: Chair, link: Link): Ear {
    chair.line?.link.close();
    const line: Line = {
      link,
      since: this.#bout?.world.tick ?? 0,
      acked: 0,
      stamp: 0,
      stampAt: -1000,
      budget: BUDGET.most,
      counted: this.#now,
    };
    chair.line = line;
    chair.card.linked = true;
    chair.tray.close();
    if (this.#company() > 1) this.#held = false;
    this.#tellAll();
    return {
      hear: (parcel) => {
        if (chair.line === line) this.#hear(chair, line, parcel);
      },
      leave: () => {
        if (chair.line === line) this.#leave(chair);
      },
    };
  }

  #leave(chair: Chair): void {
    chair.line = undefined;
    chair.card.linked = false;
    chair.card.ready = false;
    chair.away = this.#now;
    this.#tellAll();
  }

  #sweep(): void {
    const gone = this.#chairs.filter(
      (each) => each.token !== "" && !each.line && this.#now - each.away > SAVED,
    );
    if (gone.length === 0) return;
    for (const chair of gone) this.#clear(chair);
    this.#tellAll();
  }

  #clear(chair: Chair): void {
    chair.token = "";
    this.#man(chair, false);
    chair.card.ready = false;
    chair.card.name = "";
  }

  #company(): number {
    return this.#chairs.filter((each) => each.card.human && each.line).length;
  }

  #card(you: number): RoomCard {
    return {
      stage: this.#stage,
      temper: this.#temper,
      you,
      host: this.#host,
      seats: this.#chairs.map((each) => each.card),
      held: this.#held,
      bill: this.#stage === "over" ? this.#bout!.world.heroes : [],
    };
  }

  #tellAll(): void {
    for (const { card, line } of this.#chairs)
      line?.link.send(parcelOf(OPCODE.room, ROOM, this.#card(card.id)));
  }

  #hear(chair: Chair, line: Line, parcel: Parcel): void {
    this.#now = Math.max(this.#now, this.#clock());
    const earned = (this.#now - line.counted) * BUDGET.perMs;
    line.budget = Math.min(BUDGET.most, line.budget + earned);
    line.counted = this.#now;
    if (line.budget < 1 || parcel.length > LARGEST) return;
    line.budget -= 1;
    readable(parcel, (from) => this.#told(chair, line, from))?.();
  }

  #told(chair: Chair, line: Line, from: Reader): (() => void) | undefined {
    const code = from.uint(1);
    if (code === OPCODE.ask) {
      const ask = ASK.read(from);
      return () => {
        line.budget -= BUDGET.ask;
        this.#grant(chair, ask);
      };
    }
    if (code !== OPCODE.order) return undefined;
    const order = readOrder(from);
    return () => {
      this.#take(chair, line, order);
    };
  }

  #take(chair: Chair, line: Line, { round, ack, stamp, intents }: Order): void {
    line.stamp = stamp;
    line.stampAt = this.#now;
    if (round !== this.#round || this.#stage === "gather") return;
    line.acked = ack;
    if (intents.length === 0 || this.#stage !== "play") return;
    chair.heard = this.#now;
    chair.tray.put(intents, this.#now, this.#began + (this.#ticked + 1) * STEP);
  }

  #claim(chair: Chair, hero: HeroId): void {
    const holder = this.#chairs.find(
      (each) => each.card.side === chair.card.side && each.card.hero === hero,
    );
    if (holder?.card.human) return;
    if (holder) holder.card.hero = chair.card.hero;
    chair.card.hero = hero;
  }

  #grant(chair: Chair, ask: Ask): void {
    if (ask.kind === "leave") {
      this.#clear(chair);
      chair.line?.link.close();
      this.#leave(chair);
      return;
    }
    if (ask.kind === "name") chair.card.name = ask.name.trim();
    if (ask.kind === "again" && this.#stage === "over") this.#gather();
    if (ask.kind === "hold" && this.#stage === "play") this.#held = ask.on && this.#company() === 1;
    if (this.#stage === "gather") {
      if (ask.kind === "hero") this.#claim(chair, ask.hero);
      if (ask.kind === "ready") chair.card.ready = true;
      if (chair.card.id === this.#host) {
        if (ask.kind === "temper") this.#temper = ask.temper;
        if (ask.kind === "side")
          for (const each of this.#chairs) each.card.side = rival(each.card.side);
      }
    }
    this.#tellAll();
  }

  #gather(): void {
    this.#stage = "gather";
    this.#bout = undefined;
    const drawn = this.#drawn();
    for (const chair of this.#chairs) {
      if (chair.card.human && !chair.line) this.#clear(chair);
      if (chair.card.id >= CREW) chair.card.hero = drawn[chair.card.id]!;
      chair.card.ready = false;
    }
  }

  start(now: number): void {
    this.#stage = "play";
    this.#round = (this.#round + 1) & 0xff;
    this.#feeds = [new Feed(AKA), new Feed(SHIRO)];
    this.#held = false;
    this.#now = now;
    this.#began = now;
    this.#ticked = 0;
    this.#bout = new Bout({
      seed: Math.floor(this.#dice.next() * 2 ** 32),
      seats: this.#chairs.map(({ card }) => ({
        side: card.side,
        hero: card.hero,
        human: card.human,
      })),
    });
    this.#brains = this.#manned();
    for (const chair of this.#chairs) {
      chair.tray.close();
      chair.heard = now;
      if (chair.line) Object.assign(chair.line, { since: 0, acked: 0 });
    }
    this.#tellAll();
  }

  beat(now: number): void {
    this.#now = now;
    if (this.#stage === "gather") {
      this.#sweep();
      const guests = this.#chairs.filter((chair) => chair.line);
      if (guests.length > 0 && guests.every((chair) => chair.card.ready)) this.start(now);
      return;
    }
    if (this.#stage === "over") {
      this.#remind();
      return;
    }
    if (this.#held && this.#ticked > 0) {
      this.#began = now - this.#ticked * STEP;
      this.#remind();
      return;
    }
    const due = Math.floor((now - this.#began) / STEP + 1e-6);
    if (due - this.#ticked > BEHIND) {
      this.#began += (due - this.#ticked - 1) * STEP;
      this.#step();
      return;
    }
    while (this.#ticked < due && this.#stage === "play") this.#step();
  }

  #intentOf(bout: Bout, chair: Chair, due: number): Intent {
    const { world } = bout;
    const { tray } = chair;
    if (chair.card.human && this.#now - chair.heard < GRACE)
      return tray.open ? tray.take(due) : idle(tray.seq);
    if (tray.open) tray.close();
    if (world.flow.phase === "ready") return idle(tray.seq);
    const { id } = chair.card;
    return { ...this.#brains[id]!.decide(world, world.heroes[id]!), seq: tray.seq };
  }

  #step(): void {
    this.#ticked += 1;
    const bout = this.#bout!;
    const at = this.#began + this.#ticked * STEP;
    bout.step(this.#chairs.map((chair) => this.#intentOf(bout, chair, at)));
    for (const side of SIDES) {
      if (!this.#chairs.some((chair) => chair.line && chair.card.side === side)) continue;
      this.#feeds[side].put(bout.world, at);
    }
    for (const chair of this.#chairs) this.#show(chair, this.#now - at < STEP);
    if (bout.world.flow.phase !== "over") return;
    this.#stage = "over";
    this.#tellAll();
  }

  #show(chair: Chair, punctual: boolean): void {
    const { card, line, tray } = chair;
    if (!line) return;
    const { tick } = this.#bout!.world;
    const unheard = tick - Math.max(line.since, line.acked);
    if (unheard > UNHEARD && tick % 5 !== card.id % 5) return;
    const settled = tray.settled();
    const note = {
      round: this.#round,
      echo: line.stamp,
      kept: this.#now - line.stampAt,
      missed: tray.missed,
      settled: settled && punctual ? (tray.seq - settled.seq) & 0xff : 0xff,
      early: settled?.early ?? 0,
    };
    line.link.toss(this.#feeds[card.side].pack(card.id, note, line.acked, line.since));
  }

  #remind(): void {
    if (this.#now - this.#reminded < 100) return;
    this.#reminded = this.#now;
    const { tick } = this.#bout!.world;
    for (const chair of this.#chairs)
      if (chair.line && chair.line.acked < tick) this.#show(chair, false);
  }

  hand(save: Parcel): void {
    const parcel = saveIn(save);
    for (const { line } of this.#chairs) line?.link.send(parcel);
  }
}
