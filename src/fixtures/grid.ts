import { Vector3 } from "three/webgpu";
import type { Object3D } from "three/webgpu";
import { Fleet, loadModel } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { diceOf, NOBODY, POST_IDS, POSTS_AT } from "#/rules/index.ts";
import type { PostState, Side } from "#/rules/index.ts";
import { Steelwork } from "./steelwork.ts";
import { Wires } from "./wires.ts";
import type { Span } from "./wires.ts";

interface End {
  post: number;
  spot: string | readonly [number, number, number];
}

interface Link {
  row: number;
  a: End;
  b: End;
}

interface Spit {
  row: number;
  end: "a" | "b";
  left: number;
}

const LINES = ["arm1.l", "arm0.l", "arm2.l", "arm2.r", "arm0.r", "arm1.r"] as const;
const PHASE: Span = { sag: 5.4, thick: 0.075 };
const GUARD: Span = { sag: 3.4, thick: 0.045 };
const DROP: Span = { sag: 0, thick: 0.06 };

const postsOn = (side: 1 | -1) =>
  POSTS_AT.map(({ x }, post) => ({ post, out: x * side }))
    .filter(({ out }) => out > 0)
    .toSorted((a, b) => b.out - a.out)
    .map(({ post }) => post) as [tower: number, back: number, front: number];

export class Grid {
  readonly objects: readonly Object3D[];
  readonly #fleets: readonly Fleet[];
  readonly #works: readonly Steelwork[];
  readonly #wires = new Wires(48);
  readonly #links: Link[] = [];
  readonly #effects: Effects;
  readonly #dice = diceOf(4177);
  readonly #at = new Vector3();
  #spits: Spit[] = [];

  private constructor(towers: Fleet, pylons: Fleet, effects: Effects, own: Side) {
    this.#effects = effects;
    this.#fleets = [towers, pylons];
    const rows = { tower: 0, pylon: 0 };
    this.#works = POSTS_AT.map((spot) => {
      const fleet = spot.post === "tower" ? towers : pylons;
      const plot = { spot, foe: spot.side !== own };
      return new Steelwork(fleet, rows[spot.post]++, plot, effects, this.#dice);
    });
    for (const work of this.#works) work.step(0);
    for (const side of [1, -1] as const) this.#strung(side);
    this.objects = [towers.object, pylons.object, this.#wires.mesh];
  }

  static async open(effects: Effects, own: Side): Promise<Grid> {
    const [tower, pylon] = await Promise.all([loadModel("tower"), loadModel("pylon")]);
    const towers = new Fleet(tower, { most: 2, near: 300, fat: 0.0004, veil: true });
    const pylons = new Fleet(pylon, { most: 4, near: 220, fat: 0.0004, veil: true });
    return new Grid(towers, pylons, effects, own);
  }

  #strung(side: 1 | -1): void {
    const [tower, back, front] = postsOn(side);
    const [inward, outward] = side > 0 ? ["w", "e"] : ["e", "w"];
    LINES.forEach((line, n) => {
      const near = { post: back, spot: line + outward };
      this.#link({ post: tower, spot: `horn.${inward}${n}` }, near, PHASE);
      const far = { post: front, spot: line + outward };
      this.#link({ post: back, spot: line + inward }, far, PHASE);
      const foot = [-side * (2.2 + (n % 3) * 0.9), 3.4, (n - 2.5) * 0.7] as const;
      this.#link({ post: front, spot: line + inward }, { post: front, spot: foot }, DROP);
    });
    const guard = { post: front, spot: `peak${outward}` };
    this.#link({ post: back, spot: `peak${inward}` }, guard, GUARD);
  }

  #link(a: End, b: End, span: Span): void {
    const row = this.#wires.hang(this.#spot(a, new Vector3()), this.#spot(b, new Vector3()), span);
    this.#links.push({ row, a, b });
  }

  #spot({ post, spot }: End, into: Vector3): Vector3 {
    if (typeof spot === "string") return this.#works[post]!.place(spot, into);
    const { x, z } = POSTS_AT[post]!;
    return into.set(x + spot[0], spot[1], z + spot[2]);
  }

  posts(states: readonly PostState[]): void {
    for (const { id, hp, hpMax, prey } of states) {
      const post = id - POST_IDS;
      const work = this.#works[post]!;
      const was = work.fallen;
      work.hurt(1 - hp / hpMax, prey !== NOBODY && hp > 0);
      if (hp <= 0 && !work.fallen) {
        work.settle();
        for (const { row, a, b } of this.#links)
          if (a.post === post || b.post === post) this.#wires.lay(row);
      } else if (was && !work.fallen)
        for (const { row, a, b } of this.#links)
          if (!this.#works[a.post]!.fallen && !this.#works[b.post]!.fallen) this.#wires.mend(row);
    }
  }

  topple(post: number, face: number): void {
    this.#works[post - POST_IDS]!.topple(face);
  }

  top(post: number, into: Vector3): Vector3 {
    const { x, post: kind } = POSTS_AT[post - POST_IDS]!;
    const pick = Math.floor(this.#dice.next() * 6);
    const name =
      kind === "tower"
        ? `horn.${x > 0 ? "w" : "e"}${pick}`
        : `horn.${pick >> 1}${pick % 2 ? "r" : "l"}`;
    return this.#works[post - POST_IDS]!.place(name, into);
  }

  tear(x: number, z: number, radius: number, tall: number): void {
    for (const [row, at] of this.#wires.near(x, z, radius, tall)) {
      const { a } = this.#links[row]!;
      const from = this.#spot(a, new Vector3());
      const near = from.distanceTo(at) < this.#wires.tip(row, "b", this.#at).distanceTo(at);
      this.#cut(row, near ? "a" : "b", at);
    }
  }

  #cut(row: number, end: "a" | "b", at: Vector3): void {
    if (!this.#wires.cut(row, end)) return;
    const { x, y, z } = at;
    this.#effects.sparks({ x, y, z, dirY: 0.2, spread: 1.2, speed: 40, count: 26, size: 1.4 });
    this.#effects.flash(x, y, z, 10);
    this.#spits.push({ row, end, left: 2.6 });
  }

  step(secs: number, eye: Vector3): void {
    for (const work of this.#works) work.step(secs);
    for (const { row, a, b } of this.#links)
      for (const [end, { post, spot }] of [["a", a] as const, ["b", b] as const]) {
        const work = this.#works[post]!;
        if (!work.moving) continue;
        const at = this.#spot({ post, spot }, this.#at);
        this.#wires.move(row, end, at);
        if (work.torn(row)) this.#cut(row, end, at.clone());
      }
    this.#wires.step(secs);
    this.#spat(secs);
    for (const fleet of this.#fleets) fleet.view(eye);
  }

  #spat(secs: number): void {
    this.#spits = this.#spits.filter((spit) => (spit.left -= secs) > 0);
    for (const { row, end } of this.#spits) {
      if (this.#dice.next() > secs * 7) continue;
      const { x, y, z } = this.#wires.tip(row, end, this.#at);
      if (y < -1) continue;
      this.#effects.sparks({ x, y, z, dirY: 0.5, spread: 1, speed: 26, count: 14, size: 1.1 });
      if (this.#dice.next() < 0.4) this.#effects.flash(x, y, z, 6);
    }
  }
}
