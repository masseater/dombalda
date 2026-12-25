import { gap } from "#/math.ts";
import { AKA, TICKS, ticks } from "#/rules/index.ts";
import type { World } from "#/sim/index.ts";

export const CAUSES = ["aku", "hashi", "ladle", "shime", "bag", "naruto", "none"] as const;
export type Cause = (typeof CAUSES)[number];

export interface Turnout {
  secs: number;
  crowd: number[];
  melee: number;
  brawls: Cause[];
  finale: boolean;
  opening: number;
  routs: number;
  poured: number[];
  broken: number[];
}

type Hero = World["heroes"][number];

const NEAR = 10;
const WIDE = 12;
const CALM = 8;
const FRESH = ticks(3);
const FINALE = 40;

function around(world: World, x: number, z: number, reach: number): [number, number] {
  const count: [number, number] = [0, 0];
  for (const hero of world.heroes)
    if (hero.out === 0 && gap(hero.x, hero.z, x, z) <= reach) count[hero.side] += 1;
  return count;
}

function causeOf(world: World, at: Hero): Cause {
  const { flow } = world;
  const beast = world.mobs.some((mob) => mob.mob === "aku");
  if ((beast || flow.akuIn <= 12) && gap(at.x, at.z, 0, 0) < 24) return "aku";
  if (flow.hashi !== "away") return "hashi";
  if (flow.ladle !== "away" && gap(at.x, at.z, flow.ladleX, flow.ladleZ) < 22) return "ladle";
  if (flow.phase === "shime") return "shime";
  const post = world.posts.find((each) => each.hp > 0 && gap(at.x, at.z, each.x, each.z) < 16);
  return post ? (post.post === "naruto" ? "naruto" : "bag") : "none";
}

export class Muster {
  readonly turnout: Turnout = {
    secs: 0,
    crowd: [0, 0, 0, 0, 0, 0],
    melee: 0,
    brawls: [],
    finale: false,
    opening: 0,
    routs: 0,
    poured: [],
    broken: [],
  };
  #hits: { tick: number; side: number }[] = [];
  #falls: number[] = [];
  #quiet = CALM;
  #shimeAt = -1;

  see(world: World): void {
    const { turnout } = this;
    for (const cue of world.cues) {
      if (cue.kind === "hit" && cue.to < world.heroes.length && cue.by < world.heroes.length)
        this.#hits.push({ tick: world.tick, side: world.heroes[cue.by]!.side });
      if (cue.kind === "fall") {
        this.#falls = [...this.#falls.filter((tick) => world.tick - tick < ticks(6)), world.tick];
        if (this.#falls.length === 3) turnout.routs += 1;
      }
      if (cue.kind === "ladle" && cue.stage === "pour")
        turnout.poured.push(around(world, cue.x, cue.z, NEAR).reduce((a, b) => a + b, 0));
      if (cue.kind === "break") {
        const post = world.posts.find((each) => each.id === cue.to)!;
        turnout.broken.push(around(world, post.x, post.z, NEAR).reduce((a, b) => a + b, 0));
      }
      if (cue.kind === "phase" && cue.phase === "shime") {
        this.#shimeAt = world.flow.clock;
        turnout.opening = around(world, 0, 0, NEAR).reduce((a, b) => a + b, 0);
      }
    }
    if (world.tick % TICKS === 0 && world.flow.phase !== "ready") this.#count(world);
  }

  #count(world: World): void {
    const { turnout } = this;
    turnout.secs += 1;
    let most = 0;
    let facing = false;
    let brawl: Hero | undefined;
    for (const hero of world.heroes) {
      if (hero.out > 0) continue;
      const [red, white] = around(world, hero.x, hero.z, NEAR);
      most = Math.max(most, red + white);
      facing ||= Math.min(red, white) >= 2;
      const [reds, whites] = around(world, hero.x, hero.z, WIDE);
      if (reds + whites >= 5) brawl ??= hero;
    }
    if (most > 0) turnout.crowd[most - 1]! += 1;
    if (facing) turnout.melee += 1;
    this.#hits = this.#hits.filter((hit) => world.tick - hit.tick < FRESH);
    const traded =
      this.#hits.length >= 6 &&
      this.#hits.some((hit) => hit.side === AKA) &&
      this.#hits.some((hit) => hit.side !== AKA);
    if (!brawl || !traded) {
      this.#quiet += 1;
      return;
    }
    if (this.#quiet >= CALM) turnout.brawls.push(causeOf(world, brawl));
    this.#quiet = 0;
    if (
      this.#shimeAt >= 0 &&
      world.flow.clock - this.#shimeAt < FINALE &&
      gap(brawl.x, brawl.z, 0, 0) < 20
    )
      turnout.finale = true;
  }
}
