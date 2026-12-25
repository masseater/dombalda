import { Group, Vector3 } from "three/webgpu";
import { Beast } from "#/beasts/index.ts";
import type { SpotName } from "#/beasts/index.ts";
import type { Effects } from "#/effects/index.ts";
import { kitOf } from "#/heroes/index.ts";
import { clamp, mix, wrapTurn } from "#/math.ts";
import { segmentsOf, sizeOf } from "#/rules/index.ts";
import type { HeroState, Side } from "#/rules/index.ts";
import type { Seen } from "./blend.ts";
import { hides } from "./veil.ts";
import type { Solid } from "./veil.ts";

const NEARBY = 150;
const CATCH_UP = 0.14;
const TURNS = { most: 7.5, eases: 16 } as const;
const SHAKES = 95;
const VEIL = { friend: 0.95, foe: 0.7 } as const;

export type Role = Pick<HeroState, "id" | "hero" | "side">;

export interface Jolt {
  face: number;
  shake: number;
  snap: number;
}

const STEADY: Jolt = { face: 0, shake: 0, snap: 0 };

interface Frozen extends Jolt {
  seen: Seen;
  left: number;
  span: number;
  back: number;
}

export const tallOf = ({ hero, mass }: HeroState): number => kitOf(hero).body.high * sizeOf(mass);
export const wideOf = ({ hero, mass }: HeroState): number => kitOf(hero).body.wide * sizeOf(mass);

const solidOf = (hero: Seen): Solid => ({
  x: hero.x,
  y: hero.lift,
  z: hero.z,
  high: tallOf(hero),
  wide: wideOf(hero),
});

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
    const spare: { role: Role; beast: Beast }[] = [];
    const wanting = roles.filter(({ id, hero, side }) => {
      const role = this.#roles.get(id);
      if (role?.hero === hero && role.side === side) return false;
      if (role) spare.push({ role, beast: this.#beasts.get(id)! });
      return true;
    });
    for (const { id, hero, side } of wanting) {
      const at = spare.findIndex(({ role }) => role.hero === hero && role.side === side);
      const beast =
        at < 0 ? new Beast(hero, side !== this.#own, this.#effects) : spare.splice(at, 1)[0]!.beast;
      this.#beasts.set(id, beast);
      this.#roles.set(id, { id, hero, side });
      this.object.add(beast.object);
    }
    for (const { beast } of spare) {
      beast.object.removeFromParent();
      beast.dispose();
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

  freeze(id: number, secs: number, jolt = STEADY): void {
    const held = this.#frozen.get(id);
    const still = held !== undefined && held.left > 0;
    const seen = still ? held.seen : this.#last.get(id);
    if (!seen) return;
    const left = still ? Math.max(held.left, secs) : secs;
    this.#frozen.set(id, { ...jolt, seen, left, span: left, back: CATCH_UP });
  }

  fed(id: number, mass: number): void {
    this.#beasts.get(id)?.gulp(mass);
  }

  swell(id: number): void {
    this.#beasts.get(id)?.swell(1);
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
      return this.#turned(live, secs);
    }
    const { seen, span, face, shake } = held;
    if (held.left > 0) {
      held.left -= secs;
      const sway = (Math.sin(held.left * SHAKES) * shake * Math.max(0, held.left)) / span;
      return { ...seen, x: seen.x + Math.cos(face) * sway, z: seen.z + Math.sin(face) * sway };
    }
    held.back -= secs;
    if (held.back <= 0) this.#frozen.delete(live.id);
    const share = 1 - Math.max(0, held.back) / CATCH_UP;
    const [x, z] = [mix(seen.x, live.x, share), mix(seen.z, live.z, share)];
    return this.#turned({ ...live, x, z, lift: mix(seen.lift, live.lift, share) }, secs);
  }

  #turned(live: Seen, secs: number): Seen {
    const old = this.#last.get(live.id);
    if (!old || live.out > 0 || old.out > 0) return live;
    const most = (TURNS.most * secs) / Math.sqrt(sizeOf(live.mass));
    const gap = wrapTurn(live.face - old.face) * (1 - Math.exp(-TURNS.eases * secs));
    return { ...live, face: wrapTurn(old.face + clamp(gap, -most, most)) };
  }

  veil(all: readonly Seen[], eye: Vector3, own: number, prey: number | null, secs: number): void {
    const kept = new Set([own, prey]);
    for (const hero of all) {
      const friend = hero.side === this.#own;
      const behind = friend && prey !== null ? [own, prey] : [own];
      const over = behind
        .filter((id) => id !== hero.id && !kept.has(hero.id) && all[id]!.out + hero.out === 0)
        .map((id) => hides(eye, solidOf(hero), solidOf(all[id]!)));
      this.#beasts
        .get(hero.id)!
        .veil(Math.max(0, ...over) * (friend ? VEIL.friend : VEIL.foe), secs);
    }
  }

  above(id: number, into: Vector3): Vector3 | undefined {
    const seen = this.#last.get(id);
    if (!seen || seen.out > 0) return undefined;
    return into.set(seen.x, seen.lift + tallOf(seen) * 1.12, seen.z);
  }

  pose(all: readonly Seen[], secs: number, eye: Vector3): void {
    for (const hero of all) {
      this.#last.set(hero.id, hero);
      this.#posed(hero, all, secs, eye);
    }
  }

  #spent(id: number, secs: number): readonly [moves: number, glows: number] {
    const held = this.#frozen.get(id);
    if (!held || held.left <= 0) return [secs, secs];
    const { snap } = held;
    held.snap = 0;
    return [snap, secs];
  }

  #posed(hero: Seen, all: readonly Seen[], beat: number, eye: Vector3): void {
    const beast = this.#beasts.get(hero.id)!;
    const [secs, glows] = this.#spent(hero.id, beat);
    const prey = all.find((each) => each.id === hero.prey && each.out === 0);
    const fallen = this.#fallen.get(hero.id);
    if (hero.out === 0) {
      this.#fallen.delete(hero.id);
      this.#sizes.set(hero.id, sizeOf(hero.mass));
    } else if (fallen) fallen.secs += secs;
    beast.pose(
      {
        ...hero,
        out: hero.whole < 1 ? 0 : hero.out,
        size: hero.out > 0 && hero.whole === 1 ? (fallen?.size ?? 1) : sizeOf(hero.mass),
        full: Math.min(1, hero.mass / Math.max(1, hero.cap)),
        parts: segmentsOf(hero.mass, hero.cap),
        prey: prey ? new Vector3(prey.x, prey.lift + tallOf(prey) * 0.65, prey.z) : null,
        eye,
        fallen: hero.out > 0 && hero.whole === 1 ? (fallen?.secs ?? 99) : 0,
      },
      secs,
      glows,
    );
    beast.detail(Math.hypot(hero.x - eye.x, hero.z - eye.z) < NEARBY ? 0 : 1);
  }
}
