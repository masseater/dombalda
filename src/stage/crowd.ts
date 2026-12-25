import { Group, Vector3 } from "three/webgpu";
import { Beast } from "#/beasts/index.ts";
import type { SpotName } from "#/beasts/index.ts";
import type { Effects } from "#/effects/index.ts";
import { kitOf } from "#/heroes/index.ts";
import { segmentsOf, sizeOf } from "#/rules/index.ts";
import type { HeroState, Side } from "#/rules/index.ts";
import type { Seen } from "./blend.ts";

const NEARBY = 150;

export const tallOf = ({ hero, mass }: HeroState): number => kitOf(hero).body.high * sizeOf(mass);

export class Crowd {
  readonly object = new Group();
  readonly #beasts = new Map<number, Beast>();
  readonly #fallen = new Map<number, { secs: number; size: number }>();
  readonly #sizes = new Map<number, number>();
  readonly #effects: Effects;
  readonly #own: Side;

  constructor(effects: Effects, own: Side) {
    this.#effects = effects;
    this.#own = own;
  }

  reset(heroes: readonly HeroState[]): void {
    for (const beast of this.#beasts.values()) beast.dispose();
    this.#beasts.clear();
    this.#fallen.clear();
    this.object.clear();
    for (const { id, hero, side } of heroes) {
      const beast = new Beast(hero, side !== this.#own, this.#effects);
      this.#beasts.set(id, beast);
      this.object.add(beast.object);
    }
  }

  felled(id: number): void {
    this.#fallen.set(id, { secs: 0, size: this.#sizes.get(id) ?? 1 });
  }

  flinch(id: number, face: number, power: number, at: Vector3): void {
    this.#beasts.get(id)?.flinch(face, power, at);
  }

  spot(id: number, name: SpotName, into: Vector3): Vector3 | undefined {
    return this.#beasts.get(id)?.spot(name, into);
  }

  part(id: number, at: number, into: Vector3): Vector3 | undefined {
    return this.#beasts.get(id)?.part(at, into);
  }

  pose(all: readonly Seen[], secs: number, eye: Vector3): void {
    for (const hero of all) this.#posed(hero, all, secs, eye);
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
        fallen: hero.out > 0 ? (fallen?.secs ?? 99) : 0,
      },
      secs,
    );
    beast.detail(Math.hypot(hero.x - eye.x, hero.z - eye.z) < NEARBY ? 0 : 1);
  }
}
