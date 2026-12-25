import { Brain } from "#/brains/index.ts";
import { AKA, CREW, doneOf, idle, TICKS } from "#/rules/index.ts";
import type { Done, HeroId, Side, TemperId } from "#/rules/index.ts";
import { Bout } from "#/sim/index.ts";
import type { World } from "#/sim/index.ts";

export interface Card {
  seed: number;
  seats: readonly { side: Side; hero: HeroId; temper: TemperId }[];
}

export interface MatchRecord {
  seed: number;
  winner: World["flow"]["winner"];
  secs: number;
  timeUp: boolean;
  kills: [number, number];
  picks: number;
  posts: number;
  flips: number;
  ladles: number;
  ults: number;
  swings: number;
  turned: boolean;
  share: number;
  firstFall: number;
  cooked: Record<Done, number>;
  heroes: {
    hero: HeroId;
    side: Side;
    temper: TemperId;
    kills: number;
    deaths: number;
    dealt: number;
    healed: number;
    toPosts: number;
    level: number;
  }[];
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

export function playOut(card: Card): MatchRecord {
  const bout = new Bout({
    seed: card.seed,
    seats: card.seats.map((seat) => ({ side: seat.side, hero: seat.hero, human: false })),
  });
  const world = bout.world;
  const brains = card.seats.map((seat, at) => new Brain(seat.temper, card.seed * 31 + at * 7919));
  const cooked = { raw: 0, warm: 0, prime: 0, over: 0 };
  const edges: number[] = [];
  let picks = 0;
  let ults = 0;
  let posts = 0;
  let flips = 0;
  let ladles = 0;
  let swings = 0;
  let firstFall = -1;
  let last = 0;
  while (world.flow.phase !== "over") {
    bout.step(
      world.flow.phase === "ready"
        ? world.heroes.map(() => idle())
        : world.heroes.map((hero, at) => brains[at]!.decide(world, hero)),
    );
    for (const cue of world.cues) {
      if (cue.kind === "hashi" && cue.stage === "snap" && cue.prey < 16) picks += 1;
      if (cue.kind === "release" && cue.act === "ult") ults += 1;
      if (cue.kind === "break") posts += 1;
      if (cue.kind === "flip") flips += 1;
      if (cue.kind === "ladle" && cue.stage === "pour") ladles += 1;
      if (cue.kind === "fall" && firstFall < 0) firstFall = world.flow.clock;
    }
    if (world.tick % TICKS !== 0) continue;
    for (const hero of world.heroes) if (hero.out === 0) cooked[doneOf(hero.done)] += 1;
    const edge = edgeOf(world);
    edges.push(edge);
    if (Math.abs(edge) > 0.25) {
      if (last !== 0 && Math.sign(edge) !== last) swings += 1;
      last = Math.sign(edge);
    }
  }
  const flow = world.flow;
  const halfway = edges[Math.floor(edges.length / 2)] ?? 0;
  const won = flow.winner === "aka" ? 1 : flow.winner === "shiro" ? -1 : 0;
  return {
    seed: card.seed,
    winner: flow.winner,
    secs: flow.clock,
    timeUp: world.posts.every((post) => post.post !== "core" || post.hp > 0),
    kills: [flow.killsAka, flow.killsShiro],
    picks,
    posts,
    flips,
    ladles,
    ults,
    swings,
    turned: won !== 0 && Math.abs(halfway) > 0.25 && Math.sign(halfway) !== won,
    share: flow.share,
    firstFall,
    cooked,
    heroes: world.heroes.map((hero, at) => ({
      hero: hero.hero,
      side: hero.side,
      temper: card.seats[at]!.temper,
      kills: hero.kills,
      deaths: hero.deaths,
      dealt: Math.round(hero.dealt),
      healed: Math.round(hero.healed),
      toPosts: Math.round(hero.toPosts),
      level: hero.level,
    })),
  };
}
