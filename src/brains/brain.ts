import { actionOf, kitOf } from "#/heroes/index.ts";
import { gap, wrapTurn } from "#/math.ts";
import { AKA, diceOf, DONENESS, idle, inside, KEY, MOB_BODY, POT, trailOf } from "#/rules/index.ts";
import type {
  Dice,
  HeroState,
  Intent,
  Move,
  OwnState,
  Slot,
  Snapshot,
  Spice,
  TemperId,
} from "#/rules/index.ts";
import {
  foesOf,
  friendsOf,
  ownSoup,
  rivalPosts,
  standing,
  strength,
  threatsTo,
  underFire,
} from "./sense.ts";

interface Temper {
  react: number;
  noise: number;
  dodge: number;
  timing: boolean;
}

const TEMPER: Record<TemperId, Temper> = {
  easy: { react: 14, noise: 0.22, dodge: 0.25, timing: false },
  plain: { react: 9, noise: 0.1, dodge: 0.6, timing: true },
  keen: { react: 5, noise: 0.045, dodge: 0.88, timing: true },
};

type Goal = "home" | "farm" | "siege" | "fight" | "wait" | "shun" | "hunt";
export type Self = HeroState & OwnState;

interface Near {
  foe: HeroState;
  far: number;
}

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
const STRIDE = 12;

export class Brain {
  readonly #temper: Temper;
  readonly #dice: Dice;
  readonly #arena = POT;
  #goal: Goal = "farm";
  #lane = -1;
  #laneSince = 0;
  #foe = -1;
  #think = 0;
  #x = 0;
  #z = 0;
  #off = 0;
  #sway = 1;
  #swayLeft = 0;
  #dodged = -1;
  #dodging = false;
  #resting = false;
  #seq = 0;

  constructor(temper: TemperId, seed: number) {
    this.#temper = TEMPER[temper];
    this.#dice = diceOf(seed);
  }

  decide(view: Snapshot, me: Self): Intent {
    const intent = idle(++this.#seq & 0xffff);
    if (me.offer1 !== "none") {
      const offers = [me.offer1, me.offer2, me.offer3];
      intent.pick =
        1 +
        offers.reduce((best, spice, at) => (LIKES[spice] > LIKES[offers[best]!] ? at : best), 0);
    }
    if (!standing(me)) {
      this.#resting = false;
      this.#lane = -1;
      return intent;
    }
    if (this.#think <= 0) {
      this.#plan(view, me);
      this.#think = this.#temper.react + Math.floor(this.#dice.next() * 3);
      this.#off = this.#dice.between(-1, 1) * this.#temper.noise;
    }
    this.#think -= 1;
    if (this.#swayLeft-- <= 0) {
      this.#sway = this.#dice.next() < 0.5 ? -1 : 1;
      this.#swayLeft = 12 + Math.floor(this.#dice.next() * 22);
    }
    this.#walk(me, intent);
    if (!this.#support(view, me, intent)) this.#act(view, me, intent);
    this.#avoid(view, me, intent);
    return intent;
  }

  #laneOf(at: { x: number; z: number }): number {
    let best = 0;
    let near = Infinity;
    for (let lane = 0; lane < this.#arena.lanes.length; lane++) {
      const { off } = trailOf(this.#arena, lane, AKA).near(at.x, at.z);
      if (off < near) {
        near = off;
        best = lane;
      }
    }
    return best;
  }

  #choose(view: Snapshot, me: Self): void {
    const lanes = this.#arena.lanes.length;
    if (lanes === 1) {
      this.#lane = 0;
      return;
    }
    if (this.#lane >= 0 && view.tick - this.#laneSince < 420) return;
    this.#laneSince = view.tick;
    const crew = view.heroes.filter((hero) => hero.side === me.side);
    const order = crew.findIndex((hero) => hero.id === me.id);
    if (order < lanes) {
      this.#lane = me.side === AKA ? order : lanes - 1 - order;
      return;
    }
    const need = Array.from({ length: lanes }, (_, lane) => {
      const trail = trailOf(this.#arena, lane, me.side);
      const foes = foesOf(view, me).filter((foe) => this.#laneOf(foe) === lane).length;
      const front = view.mobs
        .filter((mob) => mob.side !== me.side && mob.mob !== "aku" && this.#laneOf(mob) === lane)
        .reduce((low, mob) => Math.min(low, trail.near(mob.x, mob.z).along), trail.size);
      return foes * 0.5 + (1 - front / trail.size) + (lane === this.#lane ? 0.2 : 0);
    });
    this.#lane = need.indexOf(Math.max(...need));
  }

  #along(me: Self, goal: number, side: number): void {
    const trail = trailOf(this.#arena, this.#lane, me.side);
    const here = trail.near(me.x, me.z).along;
    const step =
      Math.abs(goal - here) > STRIDE * 1.2 ? here + Math.sign(goal - here) * STRIDE : goal;
    const spot = trail.at(step);
    this.#x = spot.x - Math.sin(spot.face) * side;
    this.#z = spot.z + Math.cos(spot.face) * side;
  }

  #plan(view: Snapshot, me: Self): void {
    this.#choose(view, me);
    const kit = kitOf(me.hero);
    const home = this.#arena.posts.find((post) => post.side === me.side && post.post === "core")!;
    const health = me.hp / me.hpMax;
    const near: Near[] = foesOf(view, me)
      .map((foe) => ({ foe, far: gap(foe.x, foe.z, me.x, me.z) }))
      .sort((a, b) => a.far - b.far);
    const closest = near[0];
    this.#foe = closest?.foe.id ?? -1;
    if (this.#resting && health > 0.92) this.#resting = false;
    if (health < 0.24) this.#resting = true;
    if (this.#resting) {
      const finish = closest && closest.far < kit.brain.range + 1 && closest.foe.hp < me.hp * 0.6;
      if (!finish) {
        this.#goal = "home";
        if (gap(home.x, home.z, me.x, me.z) < 16) {
          this.#x = home.x;
          this.#z = home.z + 3;
        } else this.#along(me, 0, 0);
        return;
      }
    }
    const flow = view.flow;
    if (flow.hashi === "seek" && flow.hashiPrey === me.id && this.#temper.timing) {
      const bait = closest && closest.far < 24 && health > 0.45 ? closest.foe : undefined;
      this.#goal = "shun";
      this.#x = bait ? bait.x : me.x + (me.x - flow.hashiX) * 4;
      this.#z = bait ? bait.z : me.z + (me.z - flow.hashiZ) * 4;
      return;
    }
    if (closest && this.#meet(view, me, near)) return;
    if (this.#hunt(view, me)) return;
    if (this.#siege(view, me)) return;
    this.#farm(view, me, closest);
  }

  #meet(view: Snapshot, me: Self, near: readonly Near[]): boolean {
    const kit = kitOf(me.hero);
    const closest = near[0]!;
    if (closest.far >= 17) return false;
    const friends = friendsOf(view, me).filter(
      (friend) => gap(friend.x, friend.z, me.x, me.z) < 14,
    );
    const crowd = (own: boolean) =>
      view.mobs.filter(
        (mob) =>
          (mob.side === me.side) === own && mob.mob !== "aku" && gap(mob.x, mob.z, me.x, me.z) < 8,
      ).length * 45;
    const ours =
      strength(me) + friends.reduce((sum, each) => sum + strength(each) * 0.8, 0) + crowd(true);
    const others =
      near
        .filter((each) => each.far < 18)
        .reduce((sum, each) => sum + strength(each.foe) * (each === closest ? 1 : 0.8), 0) +
      crowd(false);
    let edge = (ours / Math.max(others, 1)) * kit.brain.courage;
    if (this.#temper.timing) {
      if (me.done >= DONENESS.prime) edge *= 1.3;
      if (closest.foe.done >= DONENESS.prime && closest.foe.done < DONENESS.over) edge *= 0.74;
      if (closest.foe.done >= DONENESS.over) edge *= 1.18;
    }
    if (underFire(view, me, closest.foe.x, closest.foe.z)) edge *= 0.5;
    if (edge > 1.02 || (closest.foe.hp < 260 && edge > 0.7)) {
      this.#goal = "fight";
      return true;
    }
    if (edge >= 0.62 || closest.far >= 13) return false;
    this.#goal = "wait";
    this.#x = me.x - (closest.foe.x - me.x);
    this.#z = me.z - (closest.foe.z - me.z);
    return true;
  }

  #hunt(view: Snapshot, me: Self): boolean {
    const beast = view.mobs.find((mob) => mob.mob === "aku");
    if (!beast || !this.#temper.timing || me.hp / me.hpMax < 0.55) return false;
    const crew = [me, ...friendsOf(view, me)].filter((hero) => hero.hp / hero.hpMax > 0.5);
    const foes = foesOf(view, me);
    if (crew.length < 2 || crew.length < foes.length) return false;
    const order = crew
      .map((hero) => ({ id: hero.id, far: gap(hero.x, hero.z, beast.x, beast.z) }))
      .sort((a, b) => a.far - b.far)
      .findIndex((each) => each.id === me.id);
    if (order > 1) return false;
    const stand = Math.max(2.2, kitOf(me.hero).brain.range * 0.8) + MOB_BODY.aku.radius;
    const face = Math.atan2(me.z - beast.z, me.x - beast.x) + this.#sway * 0.3;
    this.#goal = "hunt";
    this.#x = beast.x + Math.cos(face) * stand;
    this.#z = beast.z + Math.sin(face) * stand;
    return true;
  }

  #siege(view: Snapshot, me: Self): boolean {
    const post = rivalPosts(view, me).sort(
      (a, b) => gap(a.x, a.z, me.x, me.z) - gap(b.x, b.z, me.x, me.z),
    )[0];
    if (!post) return false;
    const around = (own: boolean, far: number) =>
      view.mobs.filter(
        (mob) =>
          mob.mob !== "aku" &&
          (mob.side === me.side) === own &&
          gap(mob.x, mob.z, post.x, post.z) < far,
      ).length;
    const far = gap(post.x, post.z, me.x, me.z);
    const open = post.post === "naruto" ? far < 18 : around(true, 10) >= 2 && far < 30;
    if (!open || around(false, 9) >= 3) return false;
    const stand = Math.min(kitOf(me.hero).brain.range, 9) + 1.4;
    const side = Math.atan2(me.z - post.z, me.x - post.x);
    this.#goal = "siege";
    this.#x = post.x + Math.cos(side) * stand;
    this.#z = post.z + Math.sin(side) * stand;
    return true;
  }

  #farm(view: Snapshot, me: Self, closest: Near | undefined): void {
    this.#goal = "farm";
    const trail = trailOf(this.#arena, this.#lane, me.side);
    const spots = view.mobs
      .filter((mob) => mob.mob !== "aku")
      .map((mob) => ({ mob, ...trail.near(mob.x, mob.z) }))
      .filter((each) => each.off < 9);
    const target = spots
      .filter((each) => each.mob.side !== me.side)
      .reduce((low, each) => Math.min(low, each.along), Infinity);
    const front = spots
      .filter((each) => each.mob.side === me.side)
      .reduce((high, each) => Math.max(high, each.along), -1);
    const own = view.posts.find(
      (post) =>
        post.side === me.side &&
        post.hp > 0 &&
        post.post === "bag" &&
        trail.near(post.x, post.z).off < 6,
    );
    const anchor = own ? trail.near(own.x, own.z).along : 4;
    let goal =
      target < Infinity
        ? target - kitOf(me.hero).brain.range * 0.92
        : front >= 0
          ? front - 3
          : anchor + 5;
    if (this.#temper.timing && me.done >= DONENESS.over - 6 && !closest) goal += 5;
    const soupAt = (along: number) => {
      const spot = trail.at(along);
      return ownSoup(view, me, spot.x, spot.z, this.#arena.radius);
    };
    if (this.#temper.timing && me.done < DONENESS.prime && closest && closest.far < 20)
      for (let back = 0; back < 5 && soupAt(goal) <= 0.2; back++) goal -= 2;
    for (let back = 0; back < 8; back++) {
      const spot = trail.at(goal);
      if (!underFire(view, me, spot.x, spot.z)) break;
      goal -= 2;
    }
    this.#along(me, Math.max(0, goal), this.#sway * 1.6);
  }

  #walk(me: Self, intent: Intent): void {
    let dx = this.#x - me.x;
    let dz = this.#z - me.z;
    if (Math.sqrt(dx * dx + dz * dz) < 0.7) return;
    for (const rock of this.#arena.rocks) {
      const far = gap(me.x, me.z, rock.x, rock.z);
      const need = rock.r + 2.4;
      if (far > need) continue;
      const nx = (me.x - rock.x) / far;
      const nz = (me.z - rock.z) / far;
      const into = -(dx * nx + dz * nz);
      if (into <= 0) continue;
      const side = dx * -nz + dz * nx >= 0 ? 1 : -1;
      dx += nx * into + -nz * side * into;
      dz += nz * into + nx * side * into;
    }
    const size = Math.sqrt(dx * dx + dz * dz);
    if (size < 0.01) return;
    intent.moveX = dx / size;
    intent.moveZ = dz / size;
  }

  #aimAt(
    me: Self,
    foe: { x: number; z: number; vx?: number; vz?: number },
    delay: number,
  ): { aim: number; far: number } {
    const x = foe.x + (foe.vx ?? 0) * delay;
    const z = foe.z + (foe.vz ?? 0) * delay;
    return {
      aim: wrapTurn(Math.atan2(z - me.z, x - me.x) + this.#off),
      far: gap(x, z, me.x, me.z),
    };
  }

  #ready(me: Self, slot: Slot): boolean {
    if (slot === "ult") return me.done >= DONENESS.prime;
    return (slot === "a" ? me.coolA : slot === "b" ? me.coolB : me.coolDive) === 0;
  }

  #support(view: Snapshot, me: Self, intent: Intent): boolean {
    const kit = kitOf(me.hero);
    const foes = foesOf(view, me);
    for (const slot of ["ult", "a", "b"] as const) {
      const move = kit[slot];
      if (!move.uses.includes("help") || !this.#ready(me, slot)) continue;
      const crew = [me, ...friendsOf(view, me)].filter(
        (each) => gap(each.x, each.z, me.x, me.z) <= move.reach,
      );
      const pressed = crew.filter((each) =>
        foes.some((foe) => gap(foe.x, foe.z, each.x, each.z) < 13),
      );
      if (pressed.length === 0) continue;
      const weakest = crew.reduce((a, b) => (a.hp / a.hpMax < b.hp / b.hpMax ? a : b));
      const need = weakest.hp / weakest.hpMax;
      const fit = slot === "ult" ? need < 0.5 || (pressed.length > 1 && need < 0.85) : need < 0.74;
      if (!fit) continue;
      intent.aim = Math.atan2(weakest.z - me.z, weakest.x - me.x);
      intent.reach = gap(weakest.x, weakest.z, me.x, me.z);
      intent.keys |= KEY[slot];
      return true;
    }
    return false;
  }

  #act(view: Snapshot, me: Self, intent: Intent): void {
    const kit = kitOf(me.hero);
    const foe = view.heroes[this.#foe] as (HeroState & Partial<OwnState>) | undefined;
    const foeFar = foe && standing(foe) ? gap(foe.x, foe.z, me.x, me.z) : Infinity;
    if (this.#goal === "fight" && foe) {
      const stand = kit.brain.range;
      const face = Math.atan2(me.z - foe.z, me.x - foe.x) + this.#sway * 0.5;
      const goalX = foe.x + Math.cos(face) * stand * 0.86;
      const goalZ = foe.z + Math.sin(face) * stand * 0.86;
      const far = gap(goalX, goalZ, me.x, me.z);
      if (far > 0.5) {
        intent.moveX = (goalX - me.x) / far;
        intent.moveZ = (goalZ - me.z) / far;
      }
    }
    const fighting = this.#goal === "fight" || this.#goal === "siege";
    const use = (slot: Exclude<Slot, "attack" | "dive">, move: Move): boolean => {
      if (!foe || !this.#ready(me, slot) || foeFar > move.reach + 0.4) return false;
      const delay =
        move.windup + (move.hold && move.aim === "spot" ? move.hold : 0) + foeFar * 0.012;
      const { aim, far } = this.#aimAt(me, foe, delay);
      intent.aim = aim;
      intent.reach = far;
      intent.keys |= KEY[slot];
      return true;
    };
    if (foe && foeFar < 24) {
      const hurt = me.hp / me.hpMax;
      const fleeing = this.#goal === "home" || this.#goal === "wait" || this.#goal === "shun";
      if (fleeing) {
        if (foeFar < 7)
          for (const slot of ["a", "b"] as const) {
            const move = kit[slot];
            if (!move.uses.includes("escape")) continue;
            if (move.aim !== "move" && foeFar > move.reach) continue;
            if (use(slot, move)) return;
          }
        if (foeFar < 5 && hurt < 0.35 && me.coolDive === 0) intent.keys |= KEY.dive;
        if (this.#goal === "home") return;
      }
      const ultFit =
        this.#goal === "fight" &&
        (foe.hp > foe.hpMax * 0.18 || foeFar > 5) &&
        foeFar < kit.ult.reach * 0.8;
      if (ultFit && use("ult", kit.ult)) return;
      for (const slot of ["b", "a"] as const)
        if (fighting && kit[slot].uses.includes("engage") && foeFar > 3.4 && use(slot, kit[slot]))
          return;
      for (const slot of ["a", "b"] as const)
        if (
          kit[slot].uses.includes("poke") &&
          (fighting || !this.#temper.timing || this.#dice.next() < 0.06) &&
          use(slot, kit[slot])
        )
          return;
      for (const slot of ["b", "a"] as const) {
        const { uses } = kit[slot];
        if (fighting && (uses.includes("burst") || uses.includes("area")) && use(slot, kit[slot]))
          return;
      }
    }
    this.#swing(view, me, intent, foe, foeFar);
  }

  #swing(
    view: Snapshot,
    me: Self,
    intent: Intent,
    foe: (HeroState & Partial<OwnState>) | undefined,
    foeFar: number,
  ): void {
    const strike = actionOf(me.hero, "attack", me.act === "attack" ? me.step + 1 : 0);
    if (foe && foeFar <= strike.reach + 0.7 && this.#goal !== "home") {
      const { aim } = this.#aimAt(me, foe, strike.windup + (strike.area ? 0 : foeFar / 27));
      intent.aim = aim;
      intent.reach = foeFar;
      intent.keys |= KEY.attack;
      return;
    }
    if (this.#goal === "home" || this.#goal === "shun") return;
    const post = rivalPosts(view, me).find(
      (each) => gap(each.x, each.z, me.x, me.z) < strike.reach + 1.7,
    );
    const mob = view.mobs
      .filter(
        (each) =>
          each.side !== me.side &&
          gap(each.x, each.z, me.x, me.z) - MOB_BODY[each.mob].radius < strike.reach - 0.1 &&
          (each.mob !== "aku" || this.#goal === "hunt"),
      )
      .sort((a, b) => a.hp - b.hp)[0];
    const target = this.#goal === "siege" ? (post ?? mob) : (mob ?? post);
    if (!target) return;
    intent.aim = Math.atan2(target.z - me.z, target.x - me.x);
    intent.reach = gap(target.x, target.z, me.x, me.z);
    intent.keys |= KEY.attack;
  }

  #avoid(view: Snapshot, me: Self, intent: Intent): void {
    const threats = threatsTo(view, me);
    if (threats.length === 0) {
      this.#dodged = -1;
      return;
    }
    if (this.#dodged < 0) {
      this.#dodged = view.tick;
      this.#dodging = this.#dice.next() < this.#temper.dodge;
    }
    if (!this.#dodging || view.tick - this.#dodged < this.#temper.react * 0.5) return;
    const worst = threats.reduce((a, b) => (a.left < b.left ? a : b));
    const pace = kitOf(me.hero).body.pace * me.pace;
    let best = { x: 0, z: 0, cost: Infinity };
    for (let at = 0; at < 12; at++) {
      const face = (at / 12) * Math.PI * 2;
      const dx = Math.cos(face);
      const dz = Math.sin(face);
      for (let far = 1; far <= 8; far += 1) {
        const x = me.x + dx * far;
        const z = me.z + dz * far;
        if (inside(worst.area, worst, x, z, 1.15)) continue;
        if (Math.sqrt(x * x + z * z) > this.#arena.radius - 1.2) break;
        const cost =
          far +
          (underFire(view, me, x, z) ? 5 : 0) +
          0.6 * (1 - (dx * intent.moveX + dz * intent.moveZ));
        if (cost < best.cost) best = { x: dx, z: dz, cost };
        break;
      }
    }
    if (best.cost === Infinity) return;
    intent.moveX = best.x;
    intent.moveZ = best.z;
    if (best.cost / Math.max(pace, 1) > worst.left + 0.05 && me.coolDive === 0 && worst.left < 0.4)
      intent.keys = (intent.keys & ~(KEY.a | KEY.b | KEY.ult)) | KEY.dive;
  }
}
