import { chase, clamp, gap } from "#/math.ts";
import type { Scene } from "#/play/index.ts";
import { AKA, doneOf, MOB_IDS, POST_IDS, SHIRO, TICKS } from "#/rules/index.ts";
import type { Side } from "#/rules/index.ts";
import type { Mood } from "./conductor.ts";

const NEAR = 15;
const HEAR = 19;
const AKU_NEAR = 15;

export function sideOf(scene: Scene): Side {
  return scene.me?.side ?? AKA;
}

export function centre(scene: Scene): { x: number; z: number } {
  if (scene.me) return scene.me;
  const heroes = scene.heroes.filter((hero) => hero.hp > 0);
  const count = Math.max(1, heroes.length);
  return {
    x: heroes.reduce((sum, hero) => sum + hero.x, 0) / count,
    z: heroes.reduce((sum, hero) => sum + hero.z, 0) / count,
  };
}

export class Feeler {
  #heat = 0;
  #blows = 0;
  #tick = -1;

  feel(scene: Scene): Mood {
    const here = centre(scene);
    const side = sideOf(scene);
    const secs = this.#tick < 0 ? 0 : clamp((scene.tick - this.#tick) / TICKS, 0, 1);
    this.#tick = scene.tick;
    let foes = 0;
    let mates = 0;
    for (const hero of scene.heroes) {
      if (hero.hp <= 0 || gap(hero.x, hero.z, here.x, here.z) > NEAR) continue;
      if (hero.side === side) mates += 1;
      else foes += 1;
    }
    for (const cue of scene.cues) {
      if (cue.kind === "fall" && gap(cue.x, cue.z, here.x, here.z) < HEAR) this.#blows += 3;
      if (cue.kind !== "hit" || cue.to >= POST_IDS || cue.by >= MOB_IDS) continue;
      if (gap(cue.x, cue.z, here.x, here.z) < HEAR) this.#blows += cue.heavy ? 1.6 : 0.8;
    }
    this.#blows = chase(this.#blows, 0, 0.9, secs);
    const crowd = foes === 0 ? 0 : 0.1 * foes + 0.06 * mates;
    const wish = clamp(crowd + this.#blows * 0.09, 0, 1);
    this.#heat = chase(this.#heat, wish, wish > this.#heat ? 2.2 : 0.45, secs);
    const { phase, share } = scene.flow;
    return {
      share: side === SHIRO ? 1 - share : share,
      heat: this.#heat,
      done: scene.me ? doneOf(scene.me.done) : "raw",
      aku: scene.mobs.some(
        (mob) => mob.mob === "aku" && mob.hp > 0 && gap(mob.x, mob.z, here.x, here.z) < AKU_NEAR,
      ),
      hurry: phase === "shime",
    };
  }
}
