import { kitOf } from "#/heroes/index.ts";
import { gap } from "#/math.ts";
import { AKA, BODY, LOTS, NOBODY, SIDES, sizeOf, TICKS } from "#/rules/index.ts";
import type { Act, Cue, HeroId, HeroState, Side, Snapshot } from "#/rules/index.ts";
import type { Deal, Wits } from "./deal.ts";

export const HOURS = [60, 120, 180, 240, 300] as const;
export const STRIKES = ["attack", "heavy", "a", "b", "ult", "leap", "eat"] as const;
export type Strike = (typeof STRIKES)[number];
export const FOODS = ["bite", "rubble", "parts"] as const;
export type Food = (typeof FOODS)[number];

const BEAT = 5 * TICKS;
const QUIET = 4 * TICKS;
const HOUSES = LOTS.filter(({ kind }) => kind !== "rail");

interface Used {
  used: number;
  landed: number;
  struck: number;
  harm: number;
}

export interface Life {
  hero: HeroId;
  side: Side;
  wits: Wits;
  kills: number;
  deaths: number;
  acts: Record<Strike, Used>;
}

export interface Game {
  deal: Deal;
  winner: Side | undefined;
  secs: number;
  edges: number[][];
  falls: { secs: number; side: Side; post: string }[];
  town: number[];
  tall: [least: number, most: number][];
  calm: number;
  clinches: number;
  clinched: number;
  eaten: Record<Food, number>;
  lives: Life[];
}

const unused = (): Used => ({ used: 0, landed: 0, struck: 0, harm: 0 });
const total = (all: readonly number[]) => all.reduce((sum, each) => sum + each, 0);

function edgeOf({ posts, heroes }: Snapshot): number[] {
  const stands = (side: Side) =>
    total(
      posts
        .filter((post) => post.side === side)
        .map(({ post, hp, hpMax }) => ((post === "tower" ? 2 : 1) * hp) / hpMax),
    );
  const crew = (side: Side) => heroes.filter((hero) => hero.side === side);
  const caps = SIDES.map((side) => total(crew(side).map(({ cap }) => cap)));
  const mass = SIDES.map((side) => total(crew(side).map((hero) => hero.mass)));
  const up = SIDES.map((side) => crew(side).filter(({ out }) => out === 0).length);
  const all = caps[0]! + caps[1]!;
  return [
    (stands(SIDES[0]) - stands(SIDES[1])) / 4,
    (caps[0]! - caps[1]!) / all,
    (mass[0]! - mass[1]!) / all,
    (up[0]! - up[1]!) / 3,
  ];
}

export class Witness {
  readonly #deal: Deal;
  readonly #lives: Life[];
  readonly #edges: number[][] = [];
  readonly #falls: Game["falls"] = [];
  readonly #town: number[] = [];
  readonly #tall: Game["tall"] = [];
  readonly #eaten: Record<Food, number> = { bite: 0, rubble: 0, parts: 0 };
  readonly #open = new Map<string, Set<number>>();
  readonly #near = new Set<string>();
  readonly #steps: number[] = [];
  #fought = -QUIET;
  #calm = 0;
  #clinches = 0;
  #clinched = 0;
  #meals = new Map<number, Food>();

  constructor(deal: Deal, world: Snapshot) {
    this.#deal = deal;
    this.#lives = world.heroes.map(({ id, hero, side }) => ({
      hero,
      side,
      wits: deal.wits[id]!,
      kills: 0,
      deaths: 0,
      acts: Object.fromEntries(STRIKES.map((strike) => [strike, unused()])) as Life["acts"],
    }));
  }

  #strike(by: number, act: Act): Strike | undefined {
    if (act === "none") return undefined;
    return act === "attack" && this.#steps[by] === 2 ? "heavy" : act;
  }

  #heard(cue: Cue, world: Snapshot): void {
    if (cue.kind === "release") {
      this.#steps[cue.by] = cue.step;
      const strike = this.#strike(cue.by, cue.act)!;
      this.#lives[cue.by]!.acts[strike].used += 1;
      this.#open.set(`${cue.by} ${strike}`, new Set());
    } else if (cue.kind === "hit" && cue.by < world.heroes.length && cue.to < world.heroes.length) {
      this.#fought = world.tick;
      const strike = this.#strike(cue.by, cue.act);
      if (!strike) return;
      const used = this.#lives[cue.by]!.acts[strike];
      const struck = this.#open.get(`${cue.by} ${strike}`);
      used.harm += cue.harm;
      if (!struck || struck.has(cue.to)) return;
      if (struck.size === 0) used.landed += 1;
      struck.add(cue.to);
      used.struck += 1;
    } else if (cue.kind === "break")
      this.#falls.push({ secs: world.flow.clock, ...world.posts.find(({ id }) => id === cue.to)! });
    else if (cue.kind === "eat")
      this.#eaten[cue.lot === NOBODY ? this.#dish(cue) : "bite"] += cue.mass;
  }

  #dish({ x, z }: { x: number; z: number }): Food {
    return this.#meals.get(Math.round(x * 64) * 100_000 + Math.round(z * 64)) ?? "rubble";
  }

  #clinch(heroes: readonly HeroState[]): void {
    let together = false;
    for (const one of heroes)
      for (const two of heroes) {
        if (one.side !== AKA || two.side === AKA) continue;
        const pair = `${one.id} ${two.id}`;
        const size = sizeOf(one.mass) + sizeOf(two.mass);
        const out = gap(one.x, one.z, two.x, two.z) - BODY.radius * size * BODY.apart;
        const near = one.out === 0 && two.out === 0 && out < (this.#near.has(pair) ? 9 : 4) * size;
        together ||= near;
        if (near && !this.#near.has(pair)) this.#clinches += 1;
        if (near) this.#near.add(pair);
        else this.#near.delete(pair);
      }
    this.#clinched += together ? 1 : 0;
  }

  see(world: Snapshot): void {
    for (const cue of world.cues) this.#heard(cue, world);
    this.#meals = new Map(
      world.scraps.map(({ x, z, scrap }) => [
        Math.round(x * 64) * 100_000 + Math.round(z * 64),
        scrap === "town" ? "rubble" : "parts",
      ]),
    );
    if (world.flow.phase === "ready") return;
    const { clock } = world.flow;
    this.#clinch(world.heroes);
    if (world.tick - this.#fought > QUIET) this.#calm += 1;
    if (world.tick % BEAT === 0) this.#edges.push(edgeOf(world));
    if (HOURS[this.#town.length]! <= clock) {
      const up = HOUSES.filter(({ id }) => world.town[id] !== 0);
      const high = world.heroes.map(({ hero, cap }) => kitOf(hero).body.high * sizeOf(cap));
      this.#town.push(up.length / HOUSES.length);
      this.#tall.push([Math.min(...high), Math.max(...high)]);
    }
  }

  told(world: Snapshot): Game {
    const { clock, winner } = world.flow;
    const spent = Math.max(1, clock * TICKS);
    return {
      deal: this.#deal,
      winner: winner === "aka" ? 0 : winner === "ao" ? 1 : undefined,
      secs: clock,
      edges: this.#edges,
      falls: this.#falls.map(({ secs, side, post }) => ({ secs, side, post })),
      town: this.#town,
      tall: this.#tall,
      calm: this.#calm / spent,
      clinches: this.#clinches,
      clinched: this.#clinched / TICKS,
      eaten: this.#eaten,
      lives: this.#lives.map((life, id) => ({
        ...life,
        kills: world.heroes[id]!.kills,
        deaths: world.heroes[id]!.deaths,
      })),
    };
  }
}
