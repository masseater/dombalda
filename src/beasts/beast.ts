import type { Object3D, Vector3 } from "three/webgpu";
import { LIVERY, loadModel, modelOf, Rig, Spring } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { chase } from "#/math.ts";
import { HEROES } from "#/rules/index.ts";
import type { HeroId } from "#/rules/index.ts";
import { futo } from "./futo.ts";
import { kaitai } from "./kaitai.ts";
import { kanjo } from "./kanjo.ts";
import type { Motion, Mover } from "./motion.ts";
import type { SpotName, Stance } from "./stance.ts";

const MOVERS: Record<HeroId, Mover> = { futo, kanjo, kaitai };
const LIES = 3.2;
const VEILS = 9;
const SWELLS = { stiff: 70, damp: 0.5, burst: 1.3 } as const;
const FLASH = { least: 0.25, per: 160, fades: 9 } as const;

export class Beast {
  readonly object: Object3D;
  readonly #rig: Rig;
  readonly #motion: Motion;
  readonly #grown: Spring[];
  readonly #size = new Spring(SWELLS.stiff, SWELLS.damp, 1);
  #fresh = true;

  constructor(hero: HeroId, foe: boolean, effects: Effects) {
    this.#rig = new Rig(modelOf(hero), LIVERY[foe ? "foe" : "friend"]);
    this.object = this.#rig.object;
    this.#motion = MOVERS[hero](this.#rig, effects);
    this.#grown = this.#rig.stages.map(() => new Spring(130, 0.45, 1));
  }

  pose(stance: Stance, secs: number, glows = secs): void {
    const { object } = this;
    object.visible = stance.out === 0 || stance.fallen < LIES;
    if (!object.visible) {
      this.#fresh = true;
      return;
    }
    if (this.#fresh) this.#settle(stance.size);
    const size = this.#size.to(stance.size, secs);
    object.position.set(stance.x, stance.lift, stance.z);
    object.rotation.y = -stance.face;
    object.scale.setScalar(size);
    this.#rig.rest();
    this.#motion.pose({ ...stance, size }, secs);
    this.#grown.forEach((spring, at) => {
      this.#rig.grow(at, spring.to(at < stance.parts ? 1 : 0, secs));
    });
    const { flash, damage } = this.#rig.coat;
    flash.value = chase(flash.value, 0, FLASH.fades, glows);
    damage.value = chase(damage.value, 1 - stance.full, 3, secs);
  }

  flinch(face: number, power: number, at?: Vector3): void {
    const { flash, wound } = this.#rig.coat;
    flash.value = Math.min(1, flash.value + FLASH.least + power / FLASH.per);
    if (at) wound.value.copy(at);
    this.#motion.flinch(face, power, at);
  }

  gulp(mass: number): void {
    this.#motion.gulp?.(mass);
  }

  swell(by: number): void {
    this.#size.kick(by * SWELLS.burst);
    this.#motion.swell?.(by);
  }

  veil(share: number, secs: number): void {
    const { veil } = this.#rig;
    veil.value = chase(veil.value, share, VEILS, secs);
  }

  spot(name: SpotName, into: Vector3): Vector3 {
    return this.#rig.spot(name, into);
  }

  detail(level: number): void {
    this.#rig.detail(level);
  }

  #settle(size: number): void {
    this.#fresh = false;
    this.#size.value = size;
    this.#size.speed = 0;
    this.#motion.reset();
  }

  reset(): void {
    this.#fresh = true;
  }

  dispose(): void {
    this.#rig.dispose();
  }
}

export async function loadBeasts(): Promise<void> {
  await Promise.all(HEROES.map(loadModel));
}
