import { actionOf, kitOf } from "#/heroes/index.ts";
import { atan2, clamp, cos, gap, sin } from "#/math.ts";
import {
  BODY,
  diceOf,
  EDGE,
  idle,
  KEY,
  LOTS,
  lotsNear,
  MARK,
  MASS,
  mightOf,
  nearestIn,
  NOBODY,
  POST_BODY,
  sizeOf,
  ticks,
} from "#/rules/index.ts";
import type {
  Dice,
  HeroState,
  Intent,
  Lot,
  OwnState,
  PostState,
  Slot,
  Snapshot,
  TemperId,
} from "#/rules/index.ts";
import { TEMPER } from "./temper.ts";
import type { Temper } from "./temper.ts";

type Self = HeroState & OwnState;
type Errand = "eat" | "push" | "fight" | "flee" | "scrap";

const COOL = {
  attack: "coolAttack",
  a: "coolA",
  b: "coolB",
  ult: "coolUlt",
  leap: "coolLeap",
} as const;

const BENDS = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4] as const;

const wideOf = (hero: HeroState) => BODY.radius * sizeOf(hero.mass);
const powerOf = (hero: HeroState) => hero.mass * mightOf(hero.mass);
const between = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  gap(a.x, a.z, b.x, b.z);

export class Brain {
  readonly #dice: Dice;
  readonly #temper: Temper;
  #errand: Errand = "eat";
  #next = 0;
  #meal: Lot | undefined;
  #foe = NOBODY;
  #turn = 0;
  #react = 0;
  #bold = false;
  #look = 0;
  #bend = 0;
  #best = 0;

  constructor(seed: number, temper: TemperId) {
    this.#dice = diceOf(seed);
    this.#temper = TEMPER[temper];
    this.#turn = this.#dice.next() < 0.5 ? -1 : 1;
  }

  think(world: Snapshot, self: Self, seq: number): Intent {
    const intent = idle(seq);
    if (self.out > 0) return intent;
    const foes = world.heroes.filter((each) => each.side !== self.side && each.out === 0);
    const mates = world.heroes.filter((each) => each.side === self.side && each.out === 0);
    if (world.tick >= this.#next) {
      this.#next = world.tick + ticks(this.#dice.between(0.35, 0.8));
      this.#decide(world, self, foes, mates);
      if (this.#dice.next() < 0.2) this.#turn = -this.#turn;
    }
    if (this.#errand === "fight" || this.#errand === "flee") this.#clash(self, foes, intent);
    else if (this.#errand === "scrap") this.#glean(world, self, intent);
    else if (this.#errand === "push") this.#push(world, self, intent);
    else this.#eat(world, self, intent);
    if (this.#errand !== "eat") this.#round(world, self, intent);
    this.#unstick(world, self, intent);
    return intent;
  }

  #unstick(world: Snapshot, self: Self, intent: Intent): void {
    const going = Math.abs(intent.moveX) + Math.abs(intent.moveZ) > 0.1;
    const pace = Math.abs(self.vx) + Math.abs(self.vz);
    if (!going || self.act !== "none" || pace > 14) return;
    const reach = wideOf(self) + 5;
    const lot = lotsNear(self.x + intent.moveX * reach, self.z + intent.moveZ * reach, 5).find(
      ({ id, kind }) => world.town[id] !== 0 && kind !== "gas",
    );
    if (!lot) return;
    const at = nearestIn(lot, self.x, self.z);
    this.#press(self, "attack", intent, at.x + 0.01, at.z);
  }

  #decide(world: Snapshot, self: Self, foes: HeroState[], mates: HeroState[]): void {
    const close = foes
      .map((foe) => ({ foe, far: between(foe, self) }))
      .filter(({ far }) => far < 105)
      .sort((a, b) => a.far - b.far);
    const ours = mates
      .filter((mate) => between(mate, self) < 100)
      .reduce((sum, mate) => sum + powerOf(mate), 0);
    const theirs = close.reduce((sum, { foe }) => sum + powerOf(foe), 0);
    const full = self.mass / self.cap;
    const { courage } = kitOf(self.hero).brain;
    if (close.length && close[0]!.far < 95) {
      this.#foe = this.#pick(close);
      if (full < 0.22 || ours * (0.7 + courage * 0.6) < theirs * 0.62) this.#errand = "flee";
      else if (ours * (0.75 + courage * 0.5) > theirs * 0.8 || full >= MASS.ult)
        this.#errand = "fight";
      else this.#errand = full < 0.6 ? "eat" : "fight";
      if (this.#errand !== "eat") return;
    }
    const heap = world.scraps.some((scrap) => scrap.scrap !== "town" && between(scrap, self) < 60);
    const chance = mates.length > foes.length && full > 0.4;
    if (heap && full < (chance ? 0.6 : 0.95)) this.#errand = "scrap";
    else this.#errand = full < 0.78 && !chance ? "eat" : "push";
    this.#bold = chance || full > 0.85;
  }

  #pick(close: { foe: HeroState; far: number }[]): number {
    let best = close[0]!;
    let least = Infinity;
    for (const each of close) {
      const fallen = each.foe.marks & (MARK.stun | MARK.down) ? 20 : 0;
      const cost = each.far + each.foe.mass * 0.03 - fallen;
      if (cost < least) {
        least = cost;
        best = each;
      }
    }
    return best.foe.id;
  }

  #go(self: Self, x: number, z: number, intent: Intent, near = 2): void {
    const face = atan2(z - self.z, x - self.x);
    intent.aim = face;
    if (gap(x, z, self.x, self.z) < near) return;
    intent.moveX = cos(face);
    intent.moveZ = sin(face);
  }

  #round(world: Snapshot, self: Self, intent: Intent): void {
    if (Math.abs(intent.moveX) + Math.abs(intent.moveZ) < 0.1) return;
    const face = atan2(intent.moveZ, intent.moveX);
    if (world.tick >= this.#look) {
      this.#look = world.tick + 5;
      let least = Infinity;
      for (const bend of BENDS) {
        const cost = Math.abs(bend) * 0.9 + Math.abs(bend - this.#bend) * 0.25;
        const total = cost + this.#thick(world, self, face + bend);
        if (total >= least) continue;
        least = total;
        this.#best = bend;
      }
      this.#bend = this.#best;
    }
    intent.moveX = cos(face + this.#bend);
    intent.moveZ = sin(face + this.#bend);
  }

  #thick(world: Snapshot, self: Self, face: number): number {
    const wide = wideOf(self);
    const [c, s] = [cos(face), sin(face)];
    let cost = 0;
    for (const far of [0.6, 1.7, 2.8]) {
      const x = self.x + c * (wide + far * 12);
      const z = self.z + s * (wide + far * 12);
      if (Math.abs(x) > EDGE.x || Math.abs(z) > EDGE.z) cost += 2;
      for (const lot of lotsNear(x, z, wide))
        if (world.town[lot.id] !== 0 && nearestIn(lot, x, z).far < wide * 0.8)
          cost += (lot.kind === "gas" ? 3 : lot.kind === "rail" ? 0.1 : lot.hp / 220) / far;
    }
    return cost;
  }

  #press(self: Self, slot: Slot, intent: Intent, x: number, z: number): boolean {
    if (self[COOL[slot]] > 0 || self.held > 0) return false;
    if (slot === "ult" && self.mass < self.cap * MASS.ult) return false;
    intent.keys |= KEY[slot];
    intent.aim = atan2(z - self.z, x - self.x);
    intent.reach = gap(x, z, self.x, self.z);
    return true;
  }

  #clash(self: Self, foes: HeroState[], intent: Intent): void {
    const foe = foes.find((each) => each.id === this.#foe) ?? foes[0];
    if (!foe) {
      this.#next = 0;
      return;
    }
    const far = between(foe, self);
    const out = far - wideOf(foe) - wideOf(self);
    if (this.#errand === "flee") {
      const home = self.side === 0 ? -EDGE.x : EDGE.x;
      const x = self.x + (home - self.x) * 0.4 + (self.x - foe.x);
      this.#go(self, x, self.z + (self.z - foe.z) * 0.6, intent);
      if (out < 26 && this.#dice.next() < 0.05)
        this.#press(self, "leap", intent, self.x * 2 - foe.x, self.z * 2 - foe.z);
      return;
    }
    const blur = (1 - this.#temper.lead) * 14;
    const x = foe.x + this.#dice.between(-1, 1) * blur;
    const z = foe.z + this.#dice.between(-1, 1) * blur;
    this.#go(self, foe.x, foe.z, intent, wideOf(foe) + wideOf(self) + 3);
    if (self.act !== "none" || this.#react > 0) {
      this.#react -= 1;
      if (self.act === "attack" && out < 26) intent.keys |= KEY.attack;
      return;
    }
    const kit = kitOf(self.hero);
    const chance = this.#temper.keen;
    const fallen = (foe.marks & (MARK.stun | MARK.down)) > 0;
    const fits = (slot: Slot): boolean => {
      const move = actionOf(self.hero, slot, 0, sizeOf(self.mass));
      const reach = move.aim === "self" ? (move.area?.size ?? 0) : move.reach + (move.lunge ?? 0);
      return far < reach + wideOf(foe) * 0.6;
    };
    const ripe = foe.mass < foe.cap * 0.6 || fallen || this.#dice.next() < 0.25;
    if (fits("ult") && ripe && this.#dice.next() < chance)
      if (this.#press(self, "ult", intent, x, z)) return;
    if (fits("b") && out < 20 && this.#dice.next() < chance * 0.5)
      if (this.#press(self, "b", intent, x, z)) return;
    const eager = kit.a.uses.includes("engage") ? out > 14 : true;
    if (fits("a") && eager && this.#dice.next() < chance * 0.35)
      if (this.#press(self, "a", intent, x, z)) return;
    if (out < 24) {
      this.#press(self, "attack", intent, x, z);
      this.#react = Math.round(this.#temper.slow * 30 * this.#dice.next());
      return;
    }
    if (out > 44 && this.#dice.next() < 0.02 * chance) this.#press(self, "leap", intent, x, z);
    const side = atan2(foe.z - self.z, foe.x - self.x) + 0.3 * this.#turn;
    intent.moveX = cos(side);
    intent.moveZ = sin(side);
  }

  #glean(world: Snapshot, self: Self, intent: Intent): void {
    let best: { x: number; z: number } | undefined;
    let least = 70;
    for (const scrap of world.scraps) {
      const far = between(scrap, self) - scrap.mass * 0.15;
      if (far < least) {
        least = far;
        best = scrap;
      }
    }
    if (best) this.#go(self, best.x, best.z, intent);
    else this.#next = 0;
  }

  #eat(world: Snapshot, self: Self, intent: Intent): void {
    const near = world.scraps.find((scrap) => between(scrap, self) < 34);
    if (near && self.act === "none") {
      this.#go(self, near.x, near.z, intent);
      return;
    }
    if (!this.#meal || world.town[this.#meal.id] === 0) this.#meal = this.#hunger(world, self);
    const meal = this.#meal;
    if (!meal) {
      this.#push(world, self, intent);
      return;
    }
    const at = nearestIn(meal, self.x, self.z);
    this.#go(self, meal.x, meal.z, intent);
    if (at.far - wideOf(self) < 9) this.#press(self, "attack", intent, at.x + 0.01, at.z);
  }

  #hunger(world: Snapshot, self: Self): Lot | undefined {
    const home = self.side === 0 ? -1 : 1;
    let best: Lot | undefined;
    let most = -Infinity;
    for (const lot of lotsNear(self.x, self.z, 120)) {
      if (world.town[lot.id] === 0 || lot.kind === "rail" || lot.kind === "gas") continue;
      const { far } = nearestIn(lot, self.x, self.z);
      const own = lot.x * home > -40 ? 0.35 : 0;
      const worth = lot.mass / (far + 18 + lot.hp * 0.12) + own + this.#dice.next() * 0.3;
      if (worth > most) {
        most = worth;
        best = lot;
      }
    }
    return (
      best ?? LOTS.find((lot) => world.town[lot.id]! > 0 && lot.kind !== "gas" && lot.x * home > 0)
    );
  }

  #push(world: Snapshot, self: Self, intent: Intent): void {
    const goal = world.posts
      .filter((post) => post.side !== self.side && post.hp > 0 && !post.shut)
      .sort((a, b) => between(a, self) - between(b, self))[0];
    if (!goal) return;
    const own = world.mobs.filter((mob) => mob.side === self.side);
    const escorted = own.some((mob) => between(mob, goal) < POST_BODY[goal.post].reach);
    const reach = POST_BODY[goal.post].radius + wideOf(self);
    const far = between(goal, self);
    if (!escorted && !this.#bold && far > POST_BODY[goal.post].reach + 10) {
      const front = own.sort((a, b) => Math.abs(b.x) - Math.abs(a.x))[0];
      const wait = front ?? { x: self.side === 0 ? -80 : 80, z: 0 };
      this.#go(self, clamp(wait.x, -200, 200), 0, intent, 14);
      return;
    }
    this.#storm(self, goal, intent, far - reach);
  }

  #storm(self: Self, goal: PostState, intent: Intent, out: number): void {
    this.#go(self, goal.x, goal.z, intent, POST_BODY[goal.post].radius + wideOf(self) + 3);
    if (out < 12) this.#press(self, "attack", intent, goal.x, goal.z);
    else if (out < 60 && this.#dice.next() < 0.03) this.#press(self, "a", intent, goal.x, goal.z);
  }
}
