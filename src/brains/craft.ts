import { actionOf } from "#/heroes/index.ts";
import { clamp, cos } from "#/math.ts";
import { HEROES, TICK, ticks } from "#/rules/index.ts";
import type { Area, Blow, Fighter, Help, HeroId, Slot, Verbs } from "#/rules/index.ts";

export interface Craft {
  harm: number;
  hold: number;
  slow: number;
  chill: number;
  heal: number;
  guard: number;
  stew: number;
  ward: boolean;
  carry: boolean;
  siege: number;
  reach: number;
  span: number;
  wide: number;
  delay: number;
  speed: number;
  dash: number;
  pierce: boolean;
}

const LINGERS = 0.55;

function blank(): Craft {
  return {
    harm: 0,
    hold: 0,
    slow: 0,
    chill: 0,
    heal: 0,
    guard: 0,
    stew: 0,
    ward: false,
    carry: false,
    siege: 1,
    reach: 0,
    span: 0,
    wide: 0,
    delay: 0,
    speed: 0,
    dash: 0,
    pierce: true,
  };
}

function traced(hero: HeroId, slot: Slot, step: number, prime: boolean): Craft {
  const move = actionOf(hero, slot, step);
  const craft = blank();
  const by: Fighter = {
    id: 0,
    side: 0,
    x: 0,
    z: 0,
    face: 0,
    aimX: move.reach,
    aimZ: 0,
    level: 1,
    hpMax: 1000,
    prime,
  };
  let now = move.windup;
  let whole = 1;
  const cover = (area: Area, x: number, blow: Blow | undefined, help: Help | undefined) => {
    if (help) craft.span = Math.max(craft.span, area.size);
    if (!blow) return;
    craft.reach = Math.max(craft.reach, x + area.size);
    craft.wide = Math.max(
      craft.wide,
      area.form === "lane" ? area.wide : area.form === "disc" ? area.size : area.size * 0.6,
    );
  };
  const land = (blow: Blow | undefined, share: number) => {
    if (!blow) return;
    craft.harm += (blow.harm + (blow.burn?.harm ?? 0)) * share * whole;
    craft.hold = Math.max(craft.hold, blow.stun ?? 0, blow.root ?? 0);
    craft.slow = Math.max(
      craft.slow,
      (blow.slow?.share ?? 0) * (blow.slow?.secs ?? 0) * clamp(share, 1, 3),
    );
    craft.chill = Math.min(craft.chill, blow.cook ?? 0);
    craft.siege = Math.max(craft.siege, blow.siege ?? 1);
    craft.delay ||= now;
  };
  const mend = (help: Help | undefined, share: number) => {
    if (!help) return;
    craft.heal += (help.heal ?? 0) * share;
    craft.guard = Math.max(craft.guard, help.guard?.amount ?? 0);
    craft.stew += (help.cook ?? 0) * share;
    craft.ward ||= help.ward !== undefined;
  };
  const verbs: Verbs = {
    strike: (_, area, blow, at) => {
      cover(area, at?.x ?? 0, blow, undefined);
      land(blow, 1);
      return 0;
    },
    aid: (_, area, help) => {
      cover(area, 0, undefined, help);
      mend(help, 1);
      return 0;
    },
    shoot: (_, spec) => {
      craft.reach = Math.max(craft.reach, spec.reach);
      craft.wide = Math.max(craft.wide, spec.radius);
      craft.speed = spec.speed;
      craft.pierce = spec.pierce ?? false;
      land(spec.blow, 1);
    },
    lay: (_, spec) => {
      cover(
        spec.area,
        spec.at?.x ?? 0,
        spec.blow ?? spec.every?.blow,
        spec.help ?? spec.every?.help,
      );
      const began = now;
      now += spec.arm;
      land(spec.blow, 1);
      mend(spec.help, 1);
      if (spec.cage) craft.hold += ((spec.last ?? spec.arm) - spec.arm) * 0.35;
      if (spec.every) {
        const times = Math.floor(((spec.last ?? spec.arm) - spec.arm) / spec.every.secs);
        land(spec.every.blow, times * LINGERS);
        mend(spec.every.help, times * LINGERS);
      }
      now = began;
    },
    rush: (_, face, far) => {
      craft.dash += cos(face) * far;
    },
    hop: (_, x) => {
      craft.dash += x;
    },
    carry: () => {
      craft.carry = true;
    },
    vanish: () => {},
    steel: () => {},
    haste: () => {},
    heal: () => {},
    guard: () => {},
    splash: () => {},
    refund: () => {},
  };
  move.release(verbs, by);
  whole = LINGERS;
  for (let since = 1; move.during && since < ticks(move.hold ?? 0); since++) {
    now = move.windup + since * TICK;
    move.during(verbs, by, since);
  }
  return craft;
}

const CRAFTS = Object.fromEntries(
  HEROES.map((hero) => [
    hero,
    {
      a: [traced(hero, "a", 0, false), traced(hero, "a", 0, true)],
      b: [traced(hero, "b", 0, false), traced(hero, "b", 0, true)],
      ult: [traced(hero, "ult", 0, true), traced(hero, "ult", 0, true)],
    },
  ]),
) as unknown as Record<HeroId, Record<"a" | "b" | "ult", readonly [Craft, Craft]>>;

export function craftOf(hero: HeroId, slot: "a" | "b" | "ult", prime: boolean): Craft {
  return CRAFTS[hero][slot][prime ? 1 : 0];
}
