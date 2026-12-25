import { Brain } from "#/brains/index.ts";
import { blankOwn, OPCODE, packFrame, SideFeed } from "#/net/index.ts";
import type { Ask, Ear, Link, Parcel, RoomCard, SeatCard, Stage, Told } from "#/net/index.ts";
import {
  AKA,
  CREW,
  diceOf,
  HEROES,
  idle,
  INTENT,
  OWN,
  rival,
  SHIRO,
  SIDES,
  TEMPERS,
  TICKS,
} from "#/rules/index.ts";
import type { HeroId, Intent, OwnState, Side, Tally, TemperId } from "#/rules/index.ts";
import { Bout } from "#/sim/index.ts";
import { Reader, Writer } from "#/wire/index.ts";

interface Chair {
  card: SeatCard;
  token: string;
  link: Link | undefined;
  brain: Brain;
  queue: Intent[];
  last: Intent;
  base: OwnState;
  fresh: boolean;
  away: number;
}

export interface Plan {
  seed: number;
  temper: TemperId;
  cast?: readonly HeroId[];
}

const GRACE = 1500;
const STEP = 1000 / TICKS;

function rounded(own: OwnState): OwnState {
  const out = new Writer(96);
  OWN.write(out, own);
  return OWN.read(new Reader(out.done()));
}

function framed(code: number, body: Uint8Array): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(body.length + 1);
  bytes[0] = code;
  bytes.set(body, 1);
  return bytes;
}

function askOf(text: string): Ask | undefined {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof body !== "object" || body === null || !("kind" in body)) return undefined;
  if (body.kind === "ready" || body.kind === "side" || body.kind === "again")
    return { kind: body.kind };
  if (body.kind === "hero" && "hero" in body) {
    const hero = HEROES.find((each) => each === body.hero);
    return hero ? { kind: "hero", hero } : undefined;
  }
  if (body.kind === "temper" && "temper" in body) {
    const temper = TEMPERS.find((each) => each === body.temper);
    return temper ? { kind: "temper", temper } : undefined;
  }
  if (body.kind === "hold" && "on" in body) return { kind: "hold", on: body.on === true };
  if (body.kind === "name" && "name" in body && typeof body.name === "string")
    return { kind: "name", name: Array.from(body.name.trim()).slice(0, 12).join("") };
  return undefined;
}

export class Table {
  readonly #dice;
  readonly #cast: readonly HeroId[] | undefined;
  readonly #chairs: Chair[];
  #temper: TemperId;
  #stage: Stage = "gather";
  #bout: Bout | undefined;
  #feeds = [new SideFeed(AKA), new SideFeed(SHIRO)] as const;
  #host = 0;
  #now = 0;
  #began = 0;
  #ticked = 0;
  #held = false;

  constructor(plan: Plan) {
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
      token: "",
      link: undefined,
      brain: this.#brain(id),
      queue: [],
      last: idle(),
      base: blankOwn(),
      fresh: true,
      away: 0,
    }));
  }

  #drawn(): readonly HeroId[] {
    return this.#cast ?? SIDES.flatMap(() => this.#dice.draw(HEROES, CREW));
  }

  #brain(id: number): Brain {
    return new Brain(this.#temper, Math.floor(this.#dice.next() * 1e9) + id);
  }

  sit(token: string, link: Link): Ear {
    const chair =
      this.#chairs.find((each) => each.token === token) ??
      this.#chairs.find((each) => each.token === "" && each.card.id < CREW);
    if (!chair || (this.#stage === "over" && chair.token === "")) {
      const told: Told = { kind: "gone", why: chair ? "終わった試合" : "満席" };
      link.send(JSON.stringify(told));
      link.close();
      return { hear: () => {}, leave: () => {} };
    }
    if (chair.token === "" && this.#chairs.every((each) => !each.card.human))
      this.#host = chair.card.id;
    chair.token = token;
    chair.card.human = true;
    return this.#linked(chair, link);
  }

  watch(id: number, link: Link): Ear {
    return this.#linked(this.#chairs[id]!, link);
  }

  #linked(chair: Chair, link: Link): Ear {
    chair.link?.close();
    chair.link = link;
    chair.card.linked = true;
    chair.fresh = true;
    chair.queue = [];
    if (this.#company() > 1) this.#held = false;
    this.#tellAll();
    return {
      hear: (parcel) => {
        if (chair.link === link) this.#hear(chair, link, parcel);
      },
      leave: () => {
        if (chair.link === link) this.#leave(chair);
      },
    };
  }

  #leave(chair: Chair): void {
    chair.link = undefined;
    chair.card.linked = false;
    chair.away = this.#now;
    if (this.#stage === "gather") this.#clear(chair);
    this.#tellAll();
  }

  #clear(chair: Chair): void {
    chair.token = "";
    chair.card.human = false;
    chair.card.ready = false;
    chair.card.name = "";
  }

  #company(): number {
    return this.#chairs.filter((each) => each.card.human && each.link).length;
  }

  #tellAll(): void {
    for (const chair of this.#chairs) {
      if (!chair.link) continue;
      const card: RoomCard = {
        kind: "room",
        stage: this.#stage,
        temper: this.#temper,
        you: chair.card.id,
        host: this.#host,
        seats: this.#chairs.map((each) => each.card),
        held: this.#held,
        bill: this.#stage === "over" ? this.#bill() : [],
      };
      chair.link.send(JSON.stringify(card));
    }
  }

  #bill(): Tally[] {
    return this.#bout!.world.heroes.map((hero) => ({
      dealt: Math.round(hero.dealt),
      taken: Math.round(hero.taken),
      healed: Math.round(hero.healed),
      toPosts: Math.round(hero.toPosts),
      painted: Math.round(hero.painted),
      snared: Math.round(hero.snared),
      stewed: Math.round(hero.stewed),
    }));
  }

  #hear(chair: Chair, link: Link, parcel: Parcel): void {
    if (typeof parcel === "string") {
      const ask = parcel.length < 400 ? askOf(parcel) : undefined;
      if (ask) this.#grant(chair, ask);
      return;
    }
    if (parcel.length === 0 || parcel.length > 64) return;
    if (parcel[0] === OPCODE.ping) {
      const reply = parcel.slice();
      reply[0] = OPCODE.pong;
      link.send(reply);
      return;
    }
    if (parcel[0] !== OPCODE.intent || this.#stage !== "play") return;
    try {
      chair.queue.push(INTENT.read(new Reader(parcel.subarray(1))));
    } catch {
      return;
    }
    while (chair.queue.length > 5) {
      const dropped = chair.queue.shift()!;
      chair.queue[0]!.keys |= dropped.keys;
      chair.queue[0]!.pick ||= dropped.pick;
    }
  }

  #crewOf(side: Side): Chair[] {
    return this.#chairs.filter((each) => each.card.side === side);
  }

  #claim(chair: Chair, hero: HeroId): void {
    const holder = this.#crewOf(chair.card.side).find((each) => each.card.hero === hero);
    if (holder?.card.human) return;
    if (holder) holder.card.hero = chair.card.hero;
    chair.card.hero = hero;
  }

  #grant(chair: Chair, ask: Ask): void {
    if (ask.kind === "name") chair.card.name = ask.name;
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
    this.#feeds = [new SideFeed(AKA), new SideFeed(SHIRO)];
    const drawn = this.#drawn();
    for (const chair of this.#chairs) {
      if (chair.card.human && !chair.link) this.#clear(chair);
      if (chair.card.id >= CREW) chair.card.hero = drawn[chair.card.id]!;
      chair.card.ready = false;
      chair.fresh = true;
    }
  }

  start(now: number): void {
    this.#stage = "play";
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
    for (const chair of this.#chairs) {
      chair.brain = this.#brain(chair.card.id);
      chair.queue = [];
      chair.last = idle();
    }
    this.#tellAll();
  }

  beat(now: number): void {
    this.#now = now;
    if (this.#stage === "gather") {
      const guests = this.#chairs.filter((chair) => chair.card.human);
      if (guests.length > 0 && guests.every((chair) => chair.card.ready)) this.start(now);
      return;
    }
    if (this.#held) {
      this.#began = now - this.#ticked * STEP;
      return;
    }
    const due = Math.floor((now - this.#began) / STEP + 1e-6);
    if (due - this.#ticked > 15) {
      this.#began += (due - this.#ticked - 1) * STEP;
      this.#step();
      return;
    }
    while (this.#ticked < due && this.#stage === "play") this.#step();
  }

  #intentOf(bout: Bout, chair: Chair): Intent {
    const { world } = bout;
    const present = chair.link !== undefined || this.#now - chair.away < GRACE;
    if (!chair.card.human || !present) {
      if (world.flow.phase === "ready") return idle(chair.last.seq);
      const intent = chair.brain.decide(world, world.heroes[chair.card.id]!);
      return { ...intent, seq: chair.last.seq };
    }
    const next = chair.queue.shift();
    if (!next) return { ...chair.last, keys: chair.last.keys & 1, pick: 0 };
    chair.last = next;
    return next;
  }

  #step(): void {
    this.#ticked += 1;
    const bout = this.#bout!;
    bout.step(this.#chairs.map((chair) => this.#intentOf(bout, chair)));
    for (const side of SIDES) {
      const crew = this.#crewOf(side).filter((chair) => chair.link);
      if (crew.length === 0) continue;
      const feed = this.#feeds[side];
      for (const chair of crew) {
        if (!chair.fresh) continue;
        chair.fresh = false;
        chair.base = blankOwn();
        chair.link!.send(framed(OPCODE.whole, packFrame(feed.whole(), chair.base, chair.base)));
      }
      const shared = feed.next(bout.world);
      for (const chair of crew) {
        const own = bout.world.heroes[chair.card.id]!;
        chair.link!.send(framed(OPCODE.frame, packFrame(shared, own, chair.base)));
        chair.base = rounded(own);
      }
    }
    if (bout.world.flow.phase !== "over") return;
    this.#stage = "over";
    this.#tellAll();
  }

  close(): void {
    for (const chair of this.#chairs) chair.link?.close();
  }
}
