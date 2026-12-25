import { Group, Vector3 } from "three/webgpu";
import { Beast } from "#/beasts/index.ts";
import type { SpotName } from "#/beasts/index.ts";
import type { Effects } from "#/effects/index.ts";
import { kitOf } from "#/heroes/index.ts";
import { mix, mixTurn } from "#/math.ts";
import { segmentsOf, sizeOf } from "#/rules/index.ts";
import type { HeroState, Side } from "#/rules/index.ts";
import type { Seen } from "./blend.ts";

const NEARBY = 150;
const CATCH_UP = 0.14;

export type Role = Pick<HeroState, "id" | "hero" | "side">;

interface Frozen {
  seen: Seen;
  left: number;
  back: number;
}

export const tallOf = ({ hero, mass }: HeroState): number => kitOf(hero).body.high * sizeOf(mass);
export const wideOf = ({ hero, mass }: HeroState): number => kitOf(hero).body.wide * sizeOf(mass);

export class Crowd {
  readonly object = new Group();
  readonly #beasts = new Map<number, Beast>();
  readonly #roles = new Map<number, Role>();
  readonly #fallen = new Map<number, { secs: number; size: number }>();
  readonly #sizes = new Map<number, number>();
  readonly #frozen = new Map<number, Frozen>();
  readonly #last = new Map<number, Seen>();
  readonly #effects: Effects;
  readonly #own: Side;

  constructor(effects: Effects, own: Side) {
    this.#effects = effects;
    this.#own = own;
  }

  cast(roles: readonly Role[]): void {
    for (const { id, hero, side } of roles) {
      const played = this.#roles.get(id);
      if (played?.hero === hero && played.side === side) continue;
      const left = this.#beasts.get(id);
      left?.object.removeFromParent();
      left?.dispose();
      const beast = new Beast(hero, side !== this.#own, this.#effects);
      this.#beasts.set(id, beast);
      this.#roles.set(id, { id, hero, side });
      this.object.add(beast.object);
    }
  }

  reset(heroes: readonly HeroState[]): void {
    this.cast(heroes);
    for (const beast of this.#beasts.values()) beast.reset();
    this.#fallen.clear();
    this.#frozen.clear();
    this.#last.clear();
  }

  felled(id: number): void {
    this.#fallen.set(id, { secs: 0, size: this.#sizes.get(id) ?? 1 });
  }

  freeze(id: number, secs: number): void {
    const seen = this.#last.get(id);
    const held = this.#frozen.get(id);
    if (held && held.left > 0) held.left = Math.max(held.left, secs);
    else if (seen) this.#frozen.set(id, { seen, left: secs, back: CATCH_UP });
  }

  flinch(id: number, face: number, power: number, at: Vector3): void {
    this.#beasts.get(id)?.flinch(face, power, at);
  }

  spot(id: number, name: SpotName, into: Vector3): Vector3 | undefined {
    return this.#beasts.get(id)?.spot(name, into);
  }

  shown(live: Seen, secs: number): Seen {
    const held = this.#frozen.get(live.id);
    if (!held || live.out > 0) {
      this.#frozen.delete(live.id);
      return live;
    }
    if (held.left > 0) {
      held.left -= secs;
      return held.seen;
    }
    held.back -= secs;
    if (held.back <= 0) this.#frozen.delete(live.id);
    const share = 1 - Math.max(0, held.back) / CATCH_UP;
    return {
      ...live,
      x: mix(held.seen.x, live.x, share),
      z: mix(held.seen.z, live.z, share),
      lift: mix(held.seen.lift, live.lift, share),
      face: mixTurn(held.seen.face, live.face, share),
    };
  }

  above(id: number, into: Vector3): Vector3 | undefined {
    const seen = this.#last.get(id);
    if (!seen || seen.out > 0) return undefined;
    return into.set(seen.x, seen.lift + tallOf(seen) * 1.12, seen.z);
  }

  pose(all: readonly Seen[], secs: number, eye: Vector3): void {
    for (const hero of all) {
      this.#last.set(hero.id, hero);
      const still = (this.#frozen.get(hero.id)?.left ?? 0) > 0;
      this.#posed(hero, all, still ? 0 : secs, eye);
    }
  }

  #posed(hero: Seen, all: readonly Seen[], secs: number, eye: Vector3): void {
    const beast = this.#beasts.get(hero.id)!;
    const prey = all.find((each) => each.id === hero.prey && each.out === 0);
    const fallen = this.#fallen.get(hero.id);
    if (hero.out === 0) {
      this.#fallen.delete(hero.id);
      this.#sizes.set(hero.id, sizeOf(hero.mass));
    } else if (fallen) fallen.secs += secs;
    beast.pose(
      {
        ...hero,
        size: hero.out > 0 ? (fallen?.size ?? 1) : sizeOf(hero.mass),
        full: Math.min(1, hero.mass / Math.max(1, hero.cap)),
        parts: segmentsOf(hero.mass, hero.cap),
        prey: prey ? new Vector3(prey.x, prey.lift + tallOf(prey) * 0.65, prey.z) : null,
        eye,
        fallen: hero.out > 0 ? (fallen?.secs ?? 99) : 0,
      },
      secs,
    );
    beast.detail(Math.hypot(hero.x - eye.x, hero.z - eye.z) < NEARBY ? 0 : 1);
  }
}
