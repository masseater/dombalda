import { actionOf, kitOf } from "#/heroes/index.ts";
import { atan2, clamp, cos, gap, sin, wrapTurn } from "#/math.ts";
import {
  doneOf,
  DONENESS,
  HERO_BODY,
  inside,
  KEY,
  MARK,
  MOB_BODY,
  POST_BODY,
  powerOf,
  ticks,
} from "#/rules/index.ts";
import type { Intent, Move } from "#/rules/index.ts";
import { craftOf } from "./craft.ts";
import type { Craft } from "./craft.ts";
import { hunterOf } from "./mates.ts";
import { between, roll } from "./mind.ts";
import type { Mind } from "./mind.ts";
import { beastIn, far, hostile } from "./sense.ts";
import type { Look, Seen, Self } from "./sense.ts";
import type { Temper } from "./temper.ts";

type Skill = "a" | "b" | "ult";

interface Spot {
  x: number;
  z: number;
}

interface Cast {
  slot: Skill;
  aim: number;
  reach: number;
  worth: number;
}

const SKILLS: readonly Skill[] = ["ult", "a", "b"];
const SPREE = ticks(1.5);
const SPREE_ENDS = ticks(0.6);
const BOUND = MARK.stun | MARK.root | MARK.held;

function ready(me: Self, slot: Skill): boolean {
  return slot === "ult" ? me.done >= DONENESS.prime : (slot === "a" ? me.coolA : me.coolB) === 0;
}

function craftNow(me: Self, slot: Skill): Craft {
  return craftOf(me.hero, slot, doneOf(me.done) === "prime");
}

function leadOf(foe: Seen, secs: number): Spot {
  if (foe.marks & BOUND) return { x: foe.x, z: foe.z };
  return { x: foe.x + (foe.vx ?? 0) * secs, z: foe.z + (foe.vz ?? 0) * secs };
}

function chanceOf(me: Self, foe: Seen, craft: Craft, temper: Temper): number {
  const away = far(foe, me);
  const nimble =
    foe.marks & BOUND ? 0.15 : (foe.marks & MARK.slow ? 0.65 : 1) * (foe.act === "none" ? 1 : 0.6);
  const delay = craft.delay + (craft.speed > 0 ? away / craft.speed : 0);
  const drift = kitOf(foe.hero).body.pace * 0.55 * delay * nimble;
  return clamp((craft.wide + HERO_BODY.radius) / (drift + temper.stray * away + 0.6), 0, 1);
}

function harmWorth({ me, mates }: Look, foe: Seen, craft: Craft): number {
  const whole = foe.hp + foe.guard;
  const might = powerOf(me.level) * DONENESS.might[doneOf(me.done)];
  const harm = Math.min(
    craft.harm * might * (foe.done >= DONENESS.over ? DONENESS.frail : 1),
    whole,
  );
  const helpers = mates.filter((mate) => far(mate, foe) < 9).length;
  let worth = (harm / foe.hpMax) * (1.8 - (0.8 * foe.hp) / foe.hpMax);
  if (harm >= whole) worth += 0.3;
  if (!(foe.marks & BOUND)) worth += craft.hold * (0.09 + 0.07 * helpers);
  if (!(foe.marks & MARK.slow)) worth += craft.slow * 0.07;
  if (craft.chill < 0 && foe.done > 45)
    worth += foe.done >= DONENESS.prime && foe.done + craft.chill < DONENESS.prime ? 0.24 : 0.04;
  if (craft.carry) worth += 0.07 + 0.06 * helpers;
  return worth;
}

function helpWorth({ me, foes, view }: Look, friend: Seen, craft: Craft): number {
  const pressed = foes.some((foe) => far(foe, friend) < 11);
  const power = powerOf(me.level);
  let worth =
    (Math.min(craft.heal * power, friend.hpMax - friend.hp) / friend.hpMax) *
    (pressed ? 1.25 : 0.7);
  if (pressed) worth += Math.min(0.5, ((craft.guard * power) / friend.hpMax) * 0.75);
  if (friend.id === me.id) return worth;
  if (craft.ward && pressed) worth += 0.05 + 0.12 * (1 - friend.hp / friend.hpMax);
  if (craft.stew > 0 && friend.done < DONENESS.prime) {
    const busy = pressed || beastIn(view) !== undefined;
    worth += (Math.min(craft.stew, DONENESS.prime - friend.done) / 100) * (busy ? 0.75 : 0.3);
  }
  return worth;
}

function covers(craft: Craft, move: Move, me: Self, at: Spot, foe: Seen): boolean {
  if (move.aim === "spot") return gap(at.x, at.z, foe.x, foe.z) < craft.wide + 0.8;
  if (move.aim === "self") return far(foe, me) < craft.reach + 0.4;
  const face = atan2(at.z - me.z, at.x - me.x);
  const area = { form: "lane", size: craft.reach, wide: craft.wide } as const;
  return inside(area, { x: me.x, z: me.z, face }, foe.x, foe.z, HERO_BODY.radius);
}

function screened({ view, me }: Look, foe: Seen, craft: Craft): boolean {
  if (craft.speed === 0 || craft.pierce) return false;
  const face = atan2(foe.z - me.z, foe.x - me.x);
  const lane = { form: "lane", size: far(foe, me), wide: craft.wide } as const;
  const spot = { x: me.x, z: me.z, face };
  return view.mobs.some(
    (mob) =>
      mob.side !== me.side && inside(lane, spot, mob.x, mob.z, MOB_BODY[mob.mob].radius * 0.8),
  );
}

function rangeOf(slot: Skill, move: Move, craft: Craft): number {
  if (move.aim === "self") return craft.reach * 0.85;
  if (move.aim === "spot") return move.reach + craft.wide * 0.6;
  return slot === "ult" ? move.reach * 0.6 : craft.reach + 0.3;
}

function bestCast(look: Look, mind: Mind, temper: Temper, slot: Skill): Cast | undefined {
  const { me, foes, mates } = look;
  const move = kitOf(me.hero)[slot];
  if (move.aim === "move") return undefined;
  const craft = craftNow(me, slot);
  const range = rangeOf(slot, move, craft);
  const hurts = craft.harm > 0 || craft.hold > 0;
  const helps = craft.span > 0;
  const spots: Spot[] = [];
  if (hurts)
    for (const foe of foes) {
      const delay = craft.delay + (craft.speed > 0 ? far(foe, me) / craft.speed : 0);
      const at = leadOf(foe, delay * temper.lead);
      if (gap(at.x, at.z, me.x, me.z) <= range) spots.push(at);
    }
  if (helps && move.aim === "spot")
    for (const friend of [me, ...mates]) if (far(friend, me) <= move.reach) spots.push(friend);
  if (helps && move.aim === "self") spots.push(me);
  let best: Cast | undefined;
  for (const at of spots) {
    let worth = 0;
    if (hurts)
      for (const foe of foes) {
        const ahead = leadOf(foe, craft.delay * temper.lead);
        if (!covers(craft, move, me, at, { ...foe, x: ahead.x, z: ahead.z })) continue;
        if (hunterOf(look, mind, foe)) continue;
        const gain = harmWorth(look, foe, craft) * chanceOf(me, foe, craft, temper);
        worth += screened(look, foe, craft) ? gain * 0.2 : gain;
      }
    if (helps)
      for (const friend of [me, ...mates]) {
        const centre = move.aim === "self" ? me : at;
        if (gap(friend.x, friend.z, centre.x, centre.z) < craft.span + 0.5)
          worth += helpWorth(look, friend, craft);
      }
    if (best && worth <= best.worth) continue;
    best = {
      slot,
      aim: atan2(at.z - me.z, at.x - me.x),
      reach: gap(at.x, at.z, me.x, me.z),
      worth,
    };
  }
  return best;
}

function barOf(look: Look, mind: Mind, temper: Temper, slot: Skill): number {
  const { me, mates, foes, health } = look;
  if (slot !== "ult") return mind.aim === "fight" ? 0.045 : 0.075;
  const heat = me.done > DONENESS.over - 3 ? 0.35 : me.done > DONENESS.over - 10 ? 0.7 : 1;
  const crowd =
    foes.filter((foe) => far(foe, me) < 14).length > 1 && mates.some((mate) => far(mate, me) < 14);
  return temper.patience * 0.62 * heat * (health < 0.35 ? 0.6 : 1) * (crowd ? 0.85 : 1);
}

function press(intent: Intent, cast: Cast): void {
  intent.aim = wrapTurn(cast.aim);
  intent.reach = cast.reach;
  intent.keys |= KEY[cast.slot];
}

function drawn(look: Look, mind: Mind, temper: Temper, intent: Intent): boolean {
  const { view, me } = look;
  if (mind.poise === "none") return false;
  if (view.tick < mind.poiseTo) {
    intent.moveX = cos(mind.face) * 0.08;
    intent.moveZ = sin(mind.face) * 0.08;
    return true;
  }
  const slot = mind.poise as Skill;
  mind.poise = "none";
  if (!ready(me, slot)) return false;
  press(intent, { slot, aim: mind.face, reach: mind.reach, worth: 0 });
  mind.castAt = view.tick + temper.rest;
  return true;
}

function cast(look: Look, mind: Mind, temper: Temper, intent: Intent): boolean {
  const { view, me, foes } = look;
  if (view.tick < mind.castAt || me.marks & (MARK.stun | MARK.held)) return false;
  const eager = mind.aim === "fight" || mind.aim === "guard" || mind.aim === "hunt";
  let best: Cast | undefined;
  for (const slot of SKILLS) {
    if (!ready(me, slot) || (foes.length === 0 && slot !== "ult" && craftNow(me, slot).span === 0))
      continue;
    const craft = craftNow(me, slot);
    if (craft.dash > 2 && !eager) continue;
    const found = bestCast(look, mind, temper, slot);
    if (!found || found.worth < barOf(look, mind, temper, slot)) continue;
    const weight = slot === "ult" ? 0.8 : 1;
    if (!best || found.worth * weight > best.worth)
      best = { ...found, worth: found.worth * weight };
  }
  if (!best) return false;
  best.aim += between(mind, -temper.stray, temper.stray);
  best.reach *= 1 + between(mind, -temper.stray, temper.stray);
  if (temper.poise > 0) {
    mind.poise = best.slot;
    mind.poiseTo = view.tick + temper.poise;
    mind.face = best.aim;
    mind.reach = best.reach;
    return true;
  }
  press(intent, best);
  mind.castAt = view.tick + temper.rest;
  return true;
}

function batter(look: Look, mind: Mind, intent: Intent): boolean {
  const { view, me } = look;
  if (mind.aim !== "siege" || look.far < 14) return false;
  const post = view.posts.find((each) => each.id === mind.post);
  if (!post || !hostile(post, me.side)) return false;
  for (const slot of SKILLS) {
    const move = kitOf(me.hero)[slot];
    const craft = craftNow(me, slot);
    if (!ready(me, slot) || craft.harm < 60 || move.aim === "move") continue;
    if (slot === "ult" && craft.siege < 1.5 && me.done < DONENESS.over - 3) continue;
    if (craft.dash > 3 && craft.siege < 1.5) continue;
    if (far(post, me) > rangeOf(slot, move, craft) + POST_BODY[post.post].radius) continue;
    press(intent, {
      slot,
      aim: atan2(post.z - me.z, post.x - me.x),
      reach: far(post, me),
      worth: 0,
    });
    mind.castAt = view.tick + 20;
    return true;
  }
  return false;
}

function sweep(look: Look, mind: Mind, intent: Intent): boolean {
  const { view, me } = look;
  if (mind.aim !== "lane" && mind.aim !== "siege" && mind.aim !== "guard" && mind.aim !== "hunt")
    return false;
  if (look.far < 15 || view.tick < mind.castAt || (view.flow.akuIn < 9 && !beastIn(view)))
    return false;
  for (const slot of ["a", "b"] as const) {
    const move = kitOf(me.hero)[slot];
    const craft = craftNow(me, slot);
    if (!ready(me, slot) || craft.harm < 60 || craft.dash > 3 || move.aim === "move") continue;
    const range = rangeOf(slot, move, craft);
    let most = 2;
    let at: Spot | undefined;
    for (const mob of view.mobs) {
      if (mob.side === me.side || far(mob, me) > range) continue;
      if (mob.mob === "aku" && mind.aim !== "hunt") continue;
      const seen = { ...me, x: mob.x, z: mob.z } as Seen;
      const count =
        (mob.mob === "aku" ? 3 : 0) +
        view.mobs.filter(
          (each) =>
            each.side !== me.side &&
            each.mob !== "aku" &&
            covers(craft, move, me, seen, { ...seen, x: each.x, z: each.z }),
        ).length;
      if (count <= most) continue;
      most = count;
      at = mob;
    }
    if (!at) continue;
    press(intent, {
      slot,
      aim: atan2(at.z - me.z, at.x - me.x),
      reach: far(at, me),
      worth: 0,
    });
    mind.castAt = view.tick + 20;
    return true;
  }
  return false;
}

function flee(look: Look, mind: Mind, temper: Temper, intent: Intent): boolean {
  const { me, near, health } = look;
  if (!near || look.far > 8.5 || Math.abs(intent.moveX) + Math.abs(intent.moveZ) < 0.1)
    return false;
  const chasing =
    (near.vx ?? 0) * (me.x - near.x) + (near.vz ?? 0) * (me.z - near.z) > 0 || look.far < 5;
  if (!chasing || (temper.slip < 1 && roll(mind) > temper.slip)) return false;
  for (const slot of ["b", "a"] as const) {
    const move = kitOf(me.hero)[slot];
    if (!ready(me, slot) || !move.uses.includes("escape")) continue;
    const craft = craftNow(me, slot);
    if (move.aim === "move" || craft.dash > 2) {
      const aim = atan2(intent.moveZ, intent.moveX);
      press(intent, { slot, aim, reach: move.reach, worth: 0 });
      return true;
    }
    if (look.far > rangeOf(slot, move, craft) && move.uses.includes("help") === false) continue;
    const at = leadOf(near, craft.delay * temper.lead);
    const aim = atan2(at.z - me.z, at.x - me.x);
    press(intent, { slot, aim, reach: gap(at.x, at.z, me.x, me.z), worth: 0 });
    return true;
  }
  if (health > 0.4 || look.far > 5 || me.coolDive > 0) return false;
  intent.keys |= KEY.dive;
  return true;
}

function winded({ view, me }: Look, mind: Mind, temper: Temper): boolean {
  const { tick } = view;
  if (tick < mind.lullTo) return true;
  if (tick - mind.swungAt > SPREE_ENDS) mind.spree = tick;
  if (me.act === "attack") mind.swungAt = tick;
  if (temper.lull === 0 || tick - mind.spree < SPREE) return false;
  mind.lullTo = tick + Math.round(temper.lull * between(mind, 0.6, 1.4));
  mind.spree = mind.lullTo;
  return true;
}

function swing(look: Look, mind: Mind, temper: Temper, intent: Intent): void {
  const { view, me, foes } = look;
  if (winded(look, mind, temper)) return;
  const strike = actionOf(me.hero, "attack", me.act === "attack" ? me.step + 1 : 0);
  const aimAt = (at: Spot) => {
    intent.aim = wrapTurn(
      atan2(at.z - me.z, at.x - me.x) + (roll(mind) - 0.5) * temper.stray * 1.6,
    );
    intent.reach = gap(at.x, at.z, me.x, me.z);
    intent.keys |= KEY.attack;
  };
  const reach = strike.reach + (strike.area ? 0.8 : 0.2);
  const open = foes.filter((foe) => far(foe, me) <= reach && !hunterOf(look, mind, foe));
  const foe = open.find((each) => each.id === mind.foe) ?? open[0];
  const meek = mind.aim === "rest" || mind.aim === "yield" || mind.aim === "shun";
  if (foe && !(meek && look.far < 4 && me.hp < me.hpMax * 0.5)) {
    const secs = strike.windup + (strike.area ? 0 : far(foe, me) / 27);
    aimAt(leadOf(foe, secs * temper.lead));
    return;
  }
  if (meek || mind.aim === "muster" || mind.aim === "heed") return;
  let target: Spot | undefined;
  if (mind.aim === "siege" || mind.aim === "lane")
    target = view.posts.find(
      (post) =>
        hostile(post, me.side) && far(post, me) < strike.reach + POST_BODY[post.post].radius,
    );
  if (!target || mind.aim !== "siege") {
    let least = Infinity;
    for (const mob of view.mobs) {
      if (mob.side === me.side || (mob.mob === "aku" && mind.aim !== "hunt")) continue;
      if (far(mob, me) - MOB_BODY[mob.mob].radius > strike.reach - 0.15) continue;
      if (mob.hp >= least) continue;
      least = mob.hp;
      target = mob;
    }
  }
  if (target) aimAt(target);
}

export function useHands(look: Look, mind: Mind, temper: Temper, intent: Intent): void {
  if (drawn(look, mind, temper, intent)) return;
  const fleeing =
    mind.aim === "yield" ||
    ((mind.aim === "rest" || mind.aim === "shun" || mind.word === "back") && look.far < 8.5);
  if (fleeing && flee(look, mind, temper, intent)) return;
  if (cast(look, mind, temper, intent)) return;
  if (batter(look, mind, intent) || sweep(look, mind, intent)) return;
  swing(look, mind, temper, intent);
}
