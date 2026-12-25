import { Brain } from "#/brains/index.ts";
import { gap } from "#/math.ts";
import { AKA, CREW, diceOf, doneOf, idle, TICKS, ticks } from "#/rules/index.ts";
import type { Done, HeroId, Side, Spice } from "#/rules/index.ts";
import { Bout } from "#/sim/index.ts";
import type { World } from "#/sim/index.ts";
import type { Card, Wits } from "./deal.ts";
import { GaitMeter } from "./gait.ts";
import type { Gait } from "./gait.ts";
import { Muster } from "./muster.ts";
import type { Turnout } from "./muster.ts";
import { Novice } from "./novice.ts";

export interface SeatRecord extends Gait {
  hero: HeroId;
  side: Side;
  wits: Wits;
  won: number;
  kills: number;
  deaths: number;
  assists: number;
  level: number;
  dealt: number;
  taken: number;
  healed: number;
  toPosts: number;
  painted: number;
  snared: number;
  stewed: number;
  primes: number;
  ults: number;
  landed: number;
  hunted: number;
  caught: number;
  hits: number;
  far: number;
  spices: Spice[];
}

export interface MatchRecord {
  seed: number;
  crew: Side;
  winner: World["flow"]["winner"];
  secs: number;
  timeUp: boolean;
  shime: boolean;
  kills: [number, number];
  picks: number;
  bags: number;
  flips: number;
  ladles: number;
  swings: number;
  turned: boolean;
  share: number;
  firstFall: number;
  cooked: Record<Done, number>;
  turnout: Turnout;
  seats: SeatRecord[];
}

const WEIGHT = { core: 1.4, bag: 1, naruto: 0.25 } as const;

function edgeOf(world: World): number {
  let edge = (world.flow.share - 0.5) * 2;
  for (const post of world.posts)
    edge += (post.side === AKA ? 1 : -1) * (post.hp / post.hpMax) * WEIGHT[post.post];
  for (const hero of world.heroes)
    edge += ((hero.side === AKA ? 1 : -1) * hero.level * 0.18) / CREW;
  return edge;
}

interface Deeds {
  primes: number;
  ults: number;
  landed: number;
  open: number;
  hunted: number;
  caught: number;
  hits: number;
  far: number;
  spices: Spice[];
}

class Watch {
  readonly deeds: Deeds[];
  readonly cooked: Record<Done, number> = { raw: 0, warm: 0, prime: 0, over: 0 };
  readonly edges: number[] = [];
  picks = 0;
  bags = 0;
  flips = 0;
  ladles = 0;
  swings = 0;
  firstFall = -1;
  #last = 0;

  constructor(size: number) {
    this.deeds = Array.from({ length: size }, () => ({
      primes: 0,
      ults: 0,
      landed: 0,
      open: 0,
      hunted: 0,
      caught: 0,
      hits: 0,
      far: 0,
      spices: [],
    }));
  }

  see(world: World): void {
    for (const cue of world.cues) this.#hear(world, cue);
    if (world.tick % TICKS !== 0) return;
    for (const hero of world.heroes) if (hero.out === 0) this.cooked[doneOf(hero.done)] += 1;
    const edge = edgeOf(world);
    this.edges.push(edge);
    if (Math.abs(edge) <= 0.25) return;
    if (this.#last !== 0 && Math.sign(edge) !== this.#last) this.swings += 1;
    this.#last = Math.sign(edge);
  }

  #hear(world: World, cue: World["cues"][number]): void {
    if (cue.kind === "hashi" && cue.stage === "seek") this.deeds[cue.prey]!.hunted += 1;
    if (cue.kind === "hashi" && cue.stage === "snap" && cue.prey < world.heroes.length) {
      this.picks += 1;
      for (const hero of world.heroes) if (hero.grabbed) this.deeds[hero.id]!.caught += 1;
    }
    if (cue.kind === "release" && cue.act === "ult") {
      this.deeds[cue.by]!.ults += 1;
      this.deeds[cue.by]!.open = world.tick + ticks(4);
    }
    if (cue.kind === "done" && cue.done === "prime") this.deeds[cue.to]!.primes += 1;
    if (cue.kind === "spice") this.deeds[cue.to]!.spices.push(cue.spice);
    if (cue.kind === "break") this.bags += 1;
    if (cue.kind === "flip") this.flips += 1;
    if (cue.kind === "ladle" && cue.stage === "pour") this.ladles += 1;
    if (cue.kind === "fall" && this.firstFall < 0) this.firstFall = world.flow.clock;
    if (cue.kind === "heal" && world.heroes[cue.to])
      for (const mate of world.heroes)
        if (mate.side === world.heroes[cue.to]!.side && mate.id !== cue.to)
          this.#land(world, mate.id);
    if (cue.kind !== "hit" || cue.to >= world.heroes.length) return;
    const by = world.heroes[cue.by];
    if (!by) return;
    const deed = this.deeds[by.id]!;
    deed.hits += 1;
    deed.far += gap(by.x, by.z, cue.x, cue.z);
    this.#land(world, by.id);
  }

  #land(world: World, id: number): void {
    const deed = this.deeds[id]!;
    if (deed.open <= world.tick) return;
    deed.open = 0;
    deed.landed += 1;
  }
}

export function playOut(card: Card): MatchRecord {
  const bout = new Bout({
    seed: card.seed,
    seats: card.seats.map(({ side, hero, human }) => ({ side, hero, human })),
  });
  const world = bout.world;
  const players = card.seats.map(({ wits }, at): Brain | Novice => {
    const seed = card.seed * 31 + at * 7919;
    return wits === "novice" ? new Novice(seed) : new Brain(wits, seed);
  });
  const dice = diceOf(card.seed ^ 0x5f3759df);
  const watch = new Watch(card.seats.length);
  const gaits = new GaitMeter(card.seats.length);
  const muster = new Muster();
  let shime = false;
  while (world.flow.phase !== "over") {
    const ready = world.flow.phase === "ready";
    const intents = world.heroes.map((hero, at) =>
      ready ? idle() : players[at]!.decide(world, hero),
    );
    if (card.blind)
      for (const intent of intents)
        if (intent.pick > 0) intent.pick = 1 + Math.floor(dice.next() * 3);
    bout.step(intents);
    shime ||= world.flow.phase === "shime";
    watch.see(world);
    muster.see(world);
    gaits.see(world, intents);
  }
  const { flow } = world;
  const halfway = watch.edges[Math.floor(watch.edges.length / 2)] ?? 0;
  const won = flow.winner === "aka" ? 1 : flow.winner === "shiro" ? -1 : 0;
  return {
    seed: card.seed,
    crew: card.crew,
    winner: flow.winner,
    secs: Math.round(flow.clock),
    timeUp: world.posts.every((post) => post.post !== "core" || post.hp > 0),
    shime,
    kills: [flow.killsAka, flow.killsShiro],
    picks: watch.picks,
    bags: watch.bags,
    flips: watch.flips,
    ladles: watch.ladles,
    swings: watch.swings,
    turned: won !== 0 && Math.abs(halfway) > 0.25 && Math.sign(halfway) !== won,
    share: Number(flow.share.toFixed(3)),
    firstFall: Math.round(watch.firstFall),
    cooked: watch.cooked,
    turnout: muster.turnout,
    seats: world.heroes.map((hero, at) => {
      const { open: _, ...deeds } = watch.deeds[at]!;
      return {
        hero: hero.hero,
        side: hero.side,
        wits: card.seats[at]!.wits,
        won: won === 0 ? 0.5 : won > 0 === (hero.side === AKA) ? 1 : 0,
        kills: hero.kills,
        deaths: hero.deaths,
        assists: hero.assists,
        level: hero.level,
        dealt: Math.round(hero.dealt),
        taken: Math.round(hero.taken),
        healed: Math.round(hero.healed),
        toPosts: Math.round(hero.toPosts),
        painted: Math.round(hero.painted),
        snared: Math.round(hero.snared * 10) / 10,
        stewed: Math.round(hero.stewed),
        ...deeds,
        far: Math.round(deeds.far),
        ...gaits.of(at),
      };
    }),
  };
}
