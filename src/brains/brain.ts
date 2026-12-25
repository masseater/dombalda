import { actionOf, kitOf } from "#/heroes/index.ts";
import { gap, wrapTurn } from "#/math.ts";
import { arenaOf, diceOf, DONENESS, idle, inside, KEY } from "#/rules/index.ts";
import type {
  Arena,
  ArenaId,
  Dice,
  HeroState,
  Intent,
  Move,
  OwnState,
  Slot,
  Snapshot,
  Spice,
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

export interface Temper {
  react: number;
  noise: number;
  dodge: number;
  timing: boolean;
}

export const TEMPERS = {
  easy: { react: 14, noise: 0.22, dodge: 0.25, timing: false },
  plain: { react: 9, noise: 0.1, dodge: 0.6, timing: true },
  keen: { react: 5, noise: 0.045, dodge: 0.88, timing: true },
} as const satisfies Record<string, Temper>;
export type TemperId = keyof typeof TEMPERS;

type Goal = "home" | "farm" | "siege" | "fight" | "wait" | "shun";
export type Self = HeroState & OwnState;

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

export class Brain {
  readonly #temper: Temper;
  readonly #dice: Dice;
  readonly #arena: Arena;
  #goal: Goal = "farm";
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

  constructor(temper: Temper, arena: ArenaId, seed: number) {
    this.#temper = temper;
    this.#dice = diceOf(seed);
    this.#arena = arenaOf(arena);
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
    this.#act(view, me, intent);
    this.#avoid(view, me, intent);
    return intent;
  }

  #home(me: HeroState) {
    return this.#arena.posts.find((post) => post.side === me.side && post.post === "core")!;
  }

  #plan(view: Snapshot, me: Self): void {
    const kit = kitOf(me.hero);
    const home = this.#home(me);
    const foes = foesOf(view, me);
    const health = me.hp / me.hpMax;
    const near = foes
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
        this.#x = home.x;
        this.#z = home.z + 3;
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
    const toward = home.x < 0 ? 1 : -1;
    const mine = view.mobs.filter((mob) => mob.side === me.side);
    const theirs = view.mobs.filter((mob) => mob.side !== me.side);
    if (closest && closest.far < 17) {
      const friends = friendsOf(view, me).filter(
        (friend) => gap(friend.x, friend.z, me.x, me.z) < 14,
      );
      const rivals = near.filter((each) => each.far < 18);
      const ours =
        strength(me) +
        friends.reduce((sum, friend) => sum + strength(friend) * 0.8, 0) +
        mine.filter((mob) => gap(mob.x, mob.z, me.x, me.z) < 8).length * 45;
      const others =
        rivals.reduce((sum, each) => sum + strength(each.foe) * (each === closest ? 1 : 0.8), 0) +
        theirs.filter((mob) => gap(mob.x, mob.z, me.x, me.z) < 8).length * 45;
      let edge = (ours / Math.max(others, 1)) * kit.brain.courage;
      if (this.#temper.timing) {
        if (me.done >= DONENESS.prime) edge *= 1.3;
        if (closest.foe.done >= DONENESS.prime && closest.foe.done < DONENESS.over) edge *= 0.74;
        if (closest.foe.done >= DONENESS.over) edge *= 1.18;
      }
      if (underFire(view, me, closest.foe.x, closest.foe.z)) edge *= 0.5;
      if (edge > 1.02 || (closest.foe.hp < 260 && edge > 0.7)) {
        this.#goal = "fight";
        return;
      }
      if (edge < 0.62 && closest.far < 13) {
        this.#goal = "wait";
        this.#x = me.x - (closest.foe.x - me.x);
        this.#z = me.z - (closest.foe.z - me.z) * 0.4;
        return;
      }
    }
    const post = rivalPosts(view, me)
      .filter((each) => !each.shut)
      .sort((a, b) => gap(a.x, a.z, me.x, me.z) - gap(b.x, b.z, me.x, me.z))[0];
    if (post) {
      const escort = mine.filter((mob) => gap(mob.x, mob.z, post.x, post.z) < 10).length;
      const facing = theirs.filter((mob) => gap(mob.x, mob.z, post.x, post.z) < 9).length;
      if (escort >= 2 && facing < 3 && gap(post.x, post.z, me.x, me.z) < 30) {
        const stand = Math.min(kit.brain.range, 9) + 1.4;
        const side = Math.atan2(me.z - post.z, me.x - post.x);
        this.#goal = "siege";
        this.#x = post.x + Math.cos(side) * stand;
        this.#z = post.z + Math.sin(side) * stand;
        return;
      }
    }
    this.#goal = "farm";
    const target = theirs
      .map((mob) => ({ mob, far: gap(mob.x, mob.z, home.x, home.z) }))
      .sort((a, b) => a.far - b.far)[0]?.mob;
    const front = mine
      .map((mob) => ({ mob, far: gap(mob.x, mob.z, home.x, home.z) }))
      .sort((a, b) => b.far - a.far)[0]?.mob;
    const own = view.posts.find(
      (each) => each.side === me.side && each.hp > 0 && each.post === "bag",
    );
    const anchor = own ?? home;
    if (target) {
      const stand = kit.brain.range * 0.92;
      this.#x = target.x - toward * stand;
      this.#z = target.z + this.#sway * 1.4;
    } else {
      this.#x = front ? front.x - toward * 3 : anchor.x + toward * 5;
      this.#z = (front?.z ?? anchor.z) + this.#sway * 2;
    }
    if (this.#temper.timing && me.done >= DONENESS.over - 6 && !closest) this.#x += toward * 5;
    if (this.#temper.timing && me.done < DONENESS.prime && closest && closest.far < 20)
      for (let back = 0; back < 5; back++) {
        if (ownSoup(view, me, this.#x, this.#z, this.#arena.radius) > 0.2) break;
        this.#x -= toward * 2;
      }
    for (let back = 0; back < 8 && underFire(view, me, this.#x, this.#z); back++)
      this.#x -= toward * 2;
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
      if (!foe) return false;
      const ready =
        slot === "ult" ? me.done >= DONENESS.prime : slot === "a" ? me.coolA === 0 : me.coolB === 0;
      if (!ready || foeFar > move.reach + 0.4) return false;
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
      if (fighting && kit.b.uses.includes("engage") && foeFar > 3.4 && use("b", kit.b)) return;
      if (
        kit.a.uses.includes("poke") &&
        (fighting || !this.#temper.timing || this.#dice.next() < 0.06)
      )
        if (use("a", kit.a)) return;
      if (fighting && kit.b.uses.includes("burst") && use("b", kit.b)) return;
    }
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
      (each) => !each.shut && gap(each.x, each.z, me.x, me.z) < strike.reach + 1.7,
    );
    const mob = view.mobs
      .filter(
        (each) => each.side !== me.side && gap(each.x, each.z, me.x, me.z) < strike.reach + 0.6,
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
