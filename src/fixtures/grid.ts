import { Vector3 } from "three/webgpu";
import type { Object3D } from "three/webgpu";
import { Fleet, loadModel } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { diceOf, NOBODY, POST_IDS, POSTS_AT } from "#/rules/index.ts";
import type { PostState, Side } from "#/rules/index.ts";
import { Beams } from "./beams.ts";
import type { Way } from "./collapse.ts";
import type { Foot } from "./convoy.ts";
import type { Shot } from "./finale.ts";
import { Night } from "./floods.ts";
import type { Halos } from "./halos.ts";
import type { Sight } from "./sight.ts";
import { Steelwork } from "./steelwork.ts";
import type { Raze } from "./steelwork.ts";
import { Live } from "./live.ts";
import { Wires } from "./wires.ts";
import type { Span } from "./wires.ts";

interface Hook {
  post: number;
  spot: string | readonly [number, number, number];
}

interface Link {
  row: number;
  a: Hook;
  b: Hook;
}

const LINES = ["arm1.l", "arm0.l", "arm2.l", "arm2.r", "arm0.r", "arm1.r"] as const;
const PHASE: Span = { sag: 5.4, thick: 0.075 };
const GUARD: Span = { sag: 3.4, thick: 0.045 };
const DROP: Span = { sag: 0, thick: 0.06 };
const HAZY = 46;
const SNAPS = { least: 1.018, each: 0.006 } as const;

const postsOn = (side: 1 | -1) =>
  POSTS_AT.map(({ x }, post) => ({ post, out: x * side }))
    .filter(({ out }) => out > 0)
    .toSorted((a, b) => b.out - a.out)
    .map(({ post }) => post) as [tower: number, back: number, front: number];

export class Grid {
  readonly objects: readonly Object3D[];
  readonly #fleets: readonly Fleet[];
  readonly #works: readonly Steelwork[];
  readonly #live: Live;
  readonly #night: Night;
  readonly #halos: Halos;
  readonly #beams = new Beams(32);
  readonly #links: Link[] = [];
  readonly #dice = diceOf(4177);
  readonly #at = new Vector3();

  private constructor(
    [towers, pylons]: readonly [Fleet, Fleet],
    [night, halos]: readonly [Night, Halos],
    effects: Effects,
    own: Side,
  ) {
    this.#night = night;
    this.#halos = halos;
    this.#live = new Live(new Wires(48), effects, this.#dice);
    this.#fleets = [towers, pylons];
    const rows = { tower: 0, pylon: 0 };
    this.#works = POSTS_AT.map((spot) => {
      const fleet = spot.post === "tower" ? towers : pylons;
      const plot = { spot, foe: spot.side !== own };
      return new Steelwork(fleet, rows[spot.post]++, plot, effects, this.#dice);
    });
    for (const work of this.#works) work.step(0);
    for (const side of [1, -1] as const) this.#strung(side);
    this.objects = [towers.object, pylons.object, this.#live.wires.mesh, this.#beams.batch.mesh];
  }

  static async open(effects: Effects, own: Side, halos: Halos): Promise<Grid> {
    const [tower, pylon] = await Promise.all([loadModel("tower"), loadModel("pylon")]);
    const night = new Night();
    const looks = { fat: 0.0004, veil: true } as const;
    const fleets = [
      new Fleet(tower, { ...looks, most: 2, near: 300, wiring: night.wiring("tower") }),
      new Fleet(pylon, { ...looks, most: 4, near: 220, wiring: night.wiring("pylon") }),
    ] as const;
    return new Grid(fleets, [night, halos], effects, own);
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

  #link(a: Hook, b: Hook, span: Span): void {
    const row = this.#live.wires.hang(
      this.#spot(a, new Vector3()),
      this.#spot(b, new Vector3()),
      span,
    );
    this.#links.push({ row, a, b });
  }

  #spot({ post, spot }: Hook, into: Vector3): Vector3 {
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
          if (a.post === post || b.post === post) this.#live.wires.lay(row);
      } else if (was && !work.fallen)
        for (const { row, a, b } of this.#links)
          if (!this.#works[a.post]!.fallen && !this.#works[b.post]!.fallen)
            this.#live.wires.mend(row);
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
    this.#live.tear(x, z, radius, tall);
  }

  stir(x: number, z: number, radius: number): void {
    POSTS_AT.forEach((spot, n) => {
      if (Math.hypot(spot.x - x, spot.z - z) < HAZY) this.#works[n]!.stir(radius * 0.012);
    });
  }

  razed(): Raze[] {
    return this.#works.flatMap((work) => work.razed());
  }

  trod(): Foot[] {
    return this.#works.flatMap((work) => work.trod());
  }

  shot(feet: readonly Way[]): Shot | null {
    return this.#works.map((work) => work.shot(feet)).find((shot) => shot !== null) ?? null;
  }

  step(secs: number, eye: Vector3, sight: Sight): void {
    this.#night.step(secs);
    this.#beams.batch.begin();
    for (const work of this.#works) {
      work.step(secs);
      work.veil(sight, secs);
      work.draw(this.#halos, this.#beams, this.#night.flash);
    }
    this.#beams.batch.end();
    for (const { row, a, b } of this.#links) {
      const ends = [a, b].map(({ post, spot }) =>
        typeof spot === "string" ? this.#works[post]!.goneAt(spot) : 0,
      );
      this.#live.wires.fade(row, Math.max(...ends), sight, secs);
      for (const [end, { post, spot }] of [["a", a] as const, ["b", b] as const]) {
        const work = this.#works[post]!;
        if (!work.moving) continue;
        const at = this.#spot({ post, spot }, this.#at);
        this.#live.wires.move(row, end, at);
        const taut = this.#live.wires.strain(row) > SNAPS.least + (row % 5) * SNAPS.each;
        if (work.fallen && (taut || work.torn(row))) this.#live.cut(row, end, at.clone());
      }
    }
    this.#live.step(secs);
    for (const fleet of this.#fleets) fleet.view(eye);
  }
}
