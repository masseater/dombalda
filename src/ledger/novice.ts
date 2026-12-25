import { actionOf } from "#/heroes/index.ts";
import { gap } from "#/math.ts";
import { diceOf, DONENESS, idle, KEY, MARK, POT, trailOf } from "#/rules/index.ts";
import type { Dice, HeroState, Intent, OwnState, Snapshot } from "#/rules/index.ts";

type Hero = HeroState & OwnState;

const LOOK = 14;
const REPLY = [8, 26] as const;
const PRESS = [20, 75] as const;
const NOTICE = [35, 110] as const;
const AIM = 0.16;
const HURT = 0.22;
const DODGE = 0.06;

export class Novice {
  readonly #dice: Dice;
  readonly #lane: number;
  readonly #settle: number;
  #left = 0;
  #keys = { a: 0, b: 0, ult: 0 };
  #x = 0;
  #z = 0;
  #resting = false;
  #pick = 0;
  #slip = 0;

  constructor(seed: number) {
    this.#dice = diceOf(seed);
    this.#lane = this.#dice.next() < 0.5 ? 0 : 1;
    this.#settle = this.#dice.between(45, 130);
  }

  decide(view: Snapshot, me: Hero): Intent {
    const intent = idle(view.tick & 0xffff);
    if (me.offer1 === "none") this.#pick = Math.floor(this.#dice.between(50, 140));
    else if (--this.#pick <= 0) intent.pick = 1 + Math.floor(this.#dice.next() * 3);
    if (me.out > 0) {
      this.#resting = false;
      return intent;
    }
    if (view.tick < this.#settle) return intent;
    const foe = this.#nearest(
      me,
      view.heroes.filter(
        (hero) =>
          hero.side !== me.side && hero.out <= 0 && !(hero.marks & (MARK.dive | MARK.unseen)),
      ),
    );
    if (--this.#left <= 0) {
      this.#left = Math.floor(this.#pause(REPLY));
      this.#head(view, me, foe);
    }
    const dx = this.#x - me.x;
    const dz = this.#z - me.z;
    const far = Math.sqrt(dx * dx + dz * dz);
    if (far > 1) {
      intent.moveX = dx / far;
      intent.moveZ = dz / far;
    }
    this.#press(view, me, foe, intent);
    if (me.marks & MARK.held) return intent;
    this.#flinch(view, me, intent);
    return intent;
  }

  #pause([least, most]: readonly [number, number]): number {
    return this.#dice.between(least, most);
  }

  #nearest<T extends { x: number; z: number }>(me: Hero, each: readonly T[]): T | undefined {
    let best: T | undefined;
    let near = Infinity;
    for (const one of each) {
      const far = gap(one.x, one.z, me.x, me.z);
      if (far >= near) continue;
      near = far;
      best = one;
    }
    return best;
  }

  #head(view: Snapshot, me: Hero, foe: { x: number; z: number } | undefined): void {
    const share = me.hp / me.hpMax;
    if (this.#resting && share > 0.8) this.#resting = false;
    if (share < HURT) this.#resting ||= this.#dice.next() < 0.25;
    const trail = trailOf(POT, this.#lane, me.side);
    const here = trail.near(me.x, me.z).along;
    if (this.#resting) {
      const spot = trail.at(Math.max(0, here - 12));
      this.#x = spot.x;
      this.#z = spot.z;
      return;
    }
    const reach = actionOf(me.hero, "attack", 0).reach;
    if (foe && gap(foe.x, foe.z, me.x, me.z) < LOOK) {
      const face = Math.atan2(me.z - foe.z, me.x - foe.x) + this.#dice.between(-0.5, 0.5);
      this.#x = foe.x + Math.cos(face) * reach * 0.7;
      this.#z = foe.z + Math.sin(face) * reach * 0.7;
      return;
    }
    const prey = this.#nearest(me, [
      ...view.mobs.filter((mob) => mob.side !== me.side && mob.mob !== "aku"),
      ...view.posts.filter((post) => post.side !== me.side && post.hp > 0 && !post.shut),
    ]);
    if (prey && gap(prey.x, prey.z, me.x, me.z) < LOOK + 6) {
      const face = Math.atan2(me.z - prey.z, me.x - prey.x);
      this.#x = prey.x + Math.cos(face) * (reach * 0.8 + 1);
      this.#z = prey.z + Math.sin(face) * (reach * 0.8 + 1);
      return;
    }
    const spot = trail.at(Math.min(trail.size, here + 12));
    this.#x = spot.x + this.#dice.between(-3, 3);
    this.#z = spot.z + this.#dice.between(-3, 3);
  }

  #press(
    view: Snapshot,
    me: Hero,
    foe: { x: number; z: number } | undefined,
    intent: Intent,
  ): void {
    const aimAt = (at: { x: number; z: number }) => {
      intent.aim = Math.atan2(at.z - me.z, at.x - me.x) + this.#dice.between(-AIM, AIM);
      intent.reach = gap(at.x, at.z, me.x, me.z) + this.#dice.between(-1.2, 1.2);
    };
    for (const slot of ["ult", "a", "b"] as const) {
      const ready =
        slot === "ult" ? me.done >= DONENESS.prime : (slot === "a" ? me.coolA : me.coolB) === 0;
      const move = actionOf(me.hero, slot, 0);
      if (!ready || !foe || gap(foe.x, foe.z, me.x, me.z) > move.reach + 1) {
        if (!ready) this.#keys[slot] = this.#pause(slot === "ult" ? NOTICE : PRESS);
        continue;
      }
      this.#keys[slot] -= 1;
      if (this.#keys[slot] > 0) continue;
      aimAt(foe);
      intent.keys |= KEY[slot];
      return;
    }
    const strike = actionOf(me.hero, "attack", 0);
    const target =
      foe && gap(foe.x, foe.z, me.x, me.z) < strike.reach + 1.2
        ? foe
        : this.#nearest(me, [
            ...view.mobs.filter((mob) => mob.side !== me.side),
            ...view.posts.filter((post) => post.side !== me.side && post.hp > 0 && !post.shut),
          ]);
    if (!target || gap(target.x, target.z, me.x, me.z) > strike.reach + 3) return;
    aimAt(target);
    intent.keys |= KEY.attack;
  }

  #flinch(view: Snapshot, me: Hero, intent: Intent): void {
    if (this.#slip > 0) {
      this.#slip -= 1;
      return;
    }
    const near = view.heroes.some(
      (foe) =>
        foe.side !== me.side &&
        foe.act !== "none" &&
        foe.act !== "attack" &&
        gap(foe.x, foe.z, me.x, me.z) < 8,
    );
    if (!near || me.coolDive > 0) return;
    this.#slip = 45;
    if (this.#dice.next() >= DODGE) return;
    intent.keys |= KEY.dive;
  }
}
