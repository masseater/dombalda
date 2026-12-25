import { kitOf } from "#/heroes/index.ts";
import { clamp, gap } from "#/math.ts";
import {
  CALL_EVERY,
  doneOf,
  DONENESS,
  FLOW_RULE,
  heatAt,
  HERO_BODY,
  MARK,
  NOBODY,
  SOUP,
  SPICES,
  TICK,
  ticks,
  tint,
} from "#/rules/index.ts";
import type { Call, Intent, Spice } from "#/rules/index.ts";
import { stepBody } from "./body.ts";
import type { BodyVerbs } from "./body.ts";
import { has, hurtHero, marksOf } from "./combat.ts";
import { alive, cue } from "./world.ts";
import type { Hero, World } from "./world.ts";

const PICKS = SPICES.filter((spice) => spice !== "none");
const SPICE_SLOTS = ["spice1", "spice2", "spice3"] as const;

function cook(world: World, hero: Hero): void {
  const before = doneOf(hero.done);
  const curve = kitOf(hero.hero).cook;
  const own = world.field.at(hero.x, hero.z) * tint(hero.side);
  const heat =
    heatAt(world.arena, hero.x, hero.z) * (world.flow.phase === "shime" ? FLOW_RULE.shimeHeat : 1);
  if (own > 0.1) {
    const rate = (100 / curve.secs) * heat * Math.min(1, own * 1.4);
    const pace =
      hero.done >= DONENESS.over ? curve.over : hero.done >= DONENESS.prime ? DONENESS.linger : 1;
    hero.done += rate * TICK * pace;
  } else hero.done -= curve.keep * TICK;
  hero.done = clamp(hero.done, 0, DONENESS.most);
  const after = doneOf(hero.done);
  if (after !== before) cue(world, { kind: "done", ago: 0, to: hero.id, done: after });
}

function mend(world: World, hero: Hero): void {
  hero.calm += 1;
  let share = hero.calm > ticks(HERO_BODY.calm) ? HERO_BODY.regen : 0;
  if (has(hero, "oroshi") && world.field.at(hero.x, hero.z) * tint(hero.side) > 0.2) share += 0.012;
  for (const post of world.posts) {
    if (post.side !== hero.side || post.hp <= 0) continue;
    const far = gap(post.x, post.z, hero.x, hero.z);
    if (post.post === "core" && far < 9) share += HERO_BODY.coreRegen;
    else if (post.post === "bag" && far < 7) share += HERO_BODY.bagRegen;
  }
  if (share > 0 && hero.hp < hero.hpMax)
    hero.hp = Math.min(hero.hpMax, hero.hp + hero.hpMax * share * TICK);
  if (has(hero, "tamago")) {
    if (hero.shell > 0) hero.shell -= 1;
    else if (hero.calm > ticks(3) && hero.guard === 0) {
      hero.guard = Math.round(hero.hpMax * 0.15);
      hero.guardLeft = ticks(600);
      hero.shell = ticks(13);
    }
  }
}

function wear(world: World, hero: Hero): void {
  for (const left of [
    "slowLeft",
    "hasteLeft",
    "steelLeft",
    "dive",
    "held",
    "rooted",
    "guardLeft",
    "provoked",
    "wardLeft",
    "offerLeft",
  ] as const)
    if (hero[left] > 0) hero[left] -= 1;
  if (hero.guardLeft === 0) hero.guard = 0;
  if (hero.burnLeft > 0) {
    hero.burnLeft -= 1;
    if (hero.burnLeft % 15 === 0) {
      const calm = hero.calm;
      hurtHero(
        world,
        hero,
        hero.burn * 15,
        world.heroes[hero.burnBy],
        hero.burnBy,
        false,
        hero.burnAct,
      );
      hero.calm = Math.max(hero.calm, calm);
    }
  }
  const slow = hero.slowLeft > 0 && hero.steelLeft === 0 ? 1 - hero.slow : 1;
  const haste = hero.hasteLeft > 0 ? 1 + hero.haste : 1;
  const prime = doneOf(hero.done) === "prime" ? 1 + DONENESS.haste : 1;
  hero.pace = slow * haste * prime;
  hero.tempo = has(hero, "shichimi") ? 1.18 : 1;
}

function offer(world: World, hero: Hero): void {
  if (hero.offer1 !== "none" || hero.offers.length === 0 || hero.level < hero.offers[0]!) return;
  hero.offers.shift();
  const left = PICKS.filter((spice) => !has(hero, spice));
  const drawn: Spice[] = [];
  while (drawn.length < 3) {
    const spice = world.dice.pick(left);
    if (!drawn.includes(spice)) drawn.push(spice);
  }
  [hero.offer1, hero.offer2, hero.offer3] = drawn as [Spice, Spice, Spice];
  hero.offerLeft = ticks(14);
}

function take(world: World, hero: Hero, pick: number): void {
  if (hero.offer1 === "none") return;
  const chosen = pick >= 1 && pick <= 3 ? pick : hero.offerLeft === 0 ? 1 : 0;
  if (chosen === 0) return;
  const spice = [hero.offer1, hero.offer2, hero.offer3][chosen - 1]!;
  const slot = SPICE_SLOTS.find((name) => hero[name] === "none");
  if (slot) hero[slot] = spice;
  hero.offer1 = "none";
  hero.offer2 = "none";
  hero.offer3 = "none";
  cue(world, { kind: "spice", ago: 0, to: hero.id, spice });
}

function shout(world: World, hero: Hero, call: Call): void {
  if (hero.callLeft > 0) hero.callLeft -= 1;
  if (call === "none" || hero.callLeft > 0) return;
  hero.callLeft = ticks(CALL_EVERY);
  cue(world, { kind: "call", ago: 0, by: hero.id, call, x: hero.x, z: hero.z });
}

function rise(world: World, hero: Hero): void {
  hero.x = hero.homeX;
  hero.z = hero.homeZ;
  hero.vx = 0;
  hero.vz = 0;
  hero.hp = hero.hpMax;
  hero.done = DONENESS.fresh;
  hero.grabbed = false;
  hero.slowLeft = 0;
  hero.steelLeft = 0;
  hero.held = 0;
  hero.rooted = 0;
  hero.burnBy = NOBODY;
  cue(world, { kind: "rise", ago: 0, to: hero.id });
}

export function stepHeroes(world: World, intents: readonly Intent[], verbs: BodyVerbs): void {
  const ground = { arena: world.arena, posts: world.posts };
  const size = world.heroes.length;
  for (let turn = 0; turn < size; turn++) {
    const hero = world.heroes[world.tick % 2 === 0 ? turn : size - 1 - turn]!;
    const intent = intents[hero.id]!;
    hero.seq = intent.seq;
    offer(world, hero);
    take(world, hero, intent.pick);
    shout(world, hero, intent.call);
    if (hero.outLeft > 0) {
      hero.outLeft -= 1;
      if (hero.outLeft === 0) rise(world, hero);
    }
    hero.out = hero.outLeft * TICK;
    if (!alive(hero)) {
      hero.marks = marksOf(hero);
      continue;
    }
    wear(world, hero);
    if (!alive(hero)) continue;
    stepBody(hero, intent, ground, verbs);
    cook(world, hero);
    mend(world, hero);
    hero.marks = marksOf(hero);
  }
  crowd(world);
  hide(world);
}

function hide(world: World): void {
  for (const hero of world.heroes) {
    const leaf = world.arena.leaves.find((each) => gap(each.x, each.z, hero.x, hero.z) < each.r);
    const spotted =
      !leaf ||
      hero.provoked > 0 ||
      (hero.act !== "none" && hero.act !== "dive") ||
      world.heroes.some(
        (other) =>
          other.side !== hero.side && alive(other) && gap(other.x, other.z, hero.x, hero.z) < 4.5,
      );
    if (!spotted) hero.marks |= MARK.unseen;
  }
}

function crowd(world: World): void {
  for (const hero of world.heroes)
    for (const other of world.heroes) {
      if (other.id <= hero.id || !alive(hero) || !alive(other)) continue;
      if (hero.dive > 0 || other.dive > 0 || hero.lift > 0.5 || other.lift > 0.5) continue;
      const far = gap(hero.x, hero.z, other.x, other.z);
      const need = HERO_BODY.radius * 1.7;
      if (far >= need) continue;
      const nx = far > 0.01 ? (hero.x - other.x) / far : 1;
      const nz = far > 0.01 ? (hero.z - other.z) / far : 0;
      const push = (need - far) * 0.25;
      hero.x += nx * push;
      hero.z += nz * push;
      other.x -= nx * push;
      other.z -= nz * push;
    }
}

export function paintHeroes(world: World, secs: number): void {
  for (const hero of world.heroes)
    if (alive(hero))
      hero.painted += world.field.paint(
        hero.side,
        hero.x,
        hero.z,
        SOUP.hero.size,
        SOUP.hero.rate * secs,
      );
}
