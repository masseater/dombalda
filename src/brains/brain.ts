import { idle, KEY } from "#/rules/index.ts";
import type { Intent, Snapshot, Spice } from "#/rules/index.ts";
import { targetOf, useFeet } from "./feet.ts";
import { useHands } from "./hands.ts";
import { hear, speak } from "./mates.ts";
import { between, freshMind, roll } from "./mind.ts";
import type { Mind } from "./mind.ts";
import { plan } from "./plan.ts";
import { lookAt } from "./sense.ts";
import type { Self } from "./sense.ts";
import { TEMPER } from "./temper.ts";
import type { Temper, Wit } from "./temper.ts";

const LIKES: Record<Spice, number> = {
  none: 0,
  ponzu: 3,
  goma: 4,
  rayu: 3,
  oroshi: 2,
  shichimi: 3,
  yuzu: 4,
  tamago: 4,
  momiji: 2,
};

function favourite(me: Self): number {
  const offers = [me.offer1, me.offer2, me.offer3];
  let best = 0;
  for (const [at, spice] of offers.entries()) if (LIKES[spice] > LIKES[offers[best]!]) best = at;
  return best + 1;
}

export class Brain {
  readonly wit: Wit;
  readonly mind: Mind;
  readonly #temper: Temper;

  constructor(wit: Wit, seed: number, mind?: Mind) {
    this.wit = wit;
    this.#temper = TEMPER[wit];
    this.mind = { ...freshMind(seed), ...mind };
  }

  decide(view: Snapshot, me: Self): Intent {
    const { mind } = this;
    const temper = this.#temper;
    mind.seq = (mind.seq + 1) & 0xffff;
    const intent = idle(mind.seq);
    hear(view, me, mind);
    if (me.offer1 !== "none") intent.pick = favourite(me);
    if (me.out > 0) {
      mind.aim = "lane";
      mind.lane = -1;
      mind.poise = "none";
      mind.beat = 0;
      mind.keys = 0;
      return intent;
    }
    speak(view, mind, intent);
    if (mind.beat > 0) {
      mind.beat -= 1;
      intent.moveX = mind.moveX;
      intent.moveZ = mind.moveZ;
      intent.aim = mind.turn;
      intent.reach = mind.span;
      intent.keys = mind.keys;
      return intent;
    }
    mind.beat = temper.beat - 1;
    const look = lookAt(view, me);
    if (view.tick >= mind.turnAt) {
      mind.sway = roll(mind) < 0.5 ? -1 : 1;
      mind.turnAt = view.tick + Math.round(between(mind, 14, 44));
      mind.mood = 1 + between(mind, -temper.nerve, temper.nerve);
    }
    if (view.tick >= mind.think) {
      mind.foe = targetOf(look, mind, temper)?.id ?? -1;
      plan(look, mind, temper);
      mind.think = view.tick + temper.think;
    }
    useFeet(look, mind, temper, intent);
    if (!(intent.keys & KEY.dive)) useHands(look, mind, temper, intent);
    mind.moveX = intent.moveX;
    mind.moveZ = intent.moveZ;
    mind.turn = intent.aim;
    mind.span = intent.reach;
    mind.keys = intent.keys & KEY.attack;
    return intent;
  }
}
