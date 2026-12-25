import { gap } from "#/math.ts";
import { TICKS } from "#/rules/index.ts";
import type { Intent } from "#/rules/index.ts";
import type { World } from "#/sim/index.ts";

export interface Gait {
  secs: number;
  stuck: number;
  sway: number;
  huddle: number;
  cells: number;
}

const CELL = 4;
const WINDOW = 5;

interface Track {
  spots: { x: number; z: number }[];
  pushed: number;
  bound: boolean;
  seen: Set<number>;
  gait: Gait;
}

function turns(spots: readonly { x: number; z: number }[]): number {
  let count = 0;
  for (let at = 2; at < spots.length; at++) {
    const [a, b, c] = [spots[at - 2]!, spots[at - 1]!, spots[at]!];
    const before = gap(a.x, a.z, b.x, b.z);
    const after = gap(b.x, b.z, c.x, c.z);
    const dot = (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z);
    if (before > 2 && after > 2 && dot < -0.4 * before * after) count += 1;
  }
  return count;
}

export class GaitMeter {
  readonly #tracks: Track[];

  constructor(size: number) {
    this.#tracks = Array.from({ length: size }, () => ({
      spots: [],
      pushed: 0,
      bound: false,
      seen: new Set<number>(),
      gait: { secs: 0, stuck: 0, sway: 0, huddle: 0, cells: 0 },
    }));
  }

  see(world: World, intents: readonly Intent[]): void {
    for (const hero of world.heroes) {
      const track = this.#tracks[hero.id]!;
      const intent = intents[hero.id]!;
      if (Math.abs(intent.moveX) + Math.abs(intent.moveZ) > 0.5) track.pushed += 1;
      if (hero.held > 0 || hero.rooted > 0 || hero.act !== "none" || hero.slowLeft > 0)
        track.bound = true;
    }
    if (world.tick % TICKS === 0) this.#mark(world);
  }

  #mark(world: World): void {
    for (const hero of world.heroes) {
      const track = this.#tracks[hero.id]!;
      const { gait, spots } = track;
      if (hero.out > 0) {
        spots.length = 0;
      } else {
        gait.secs += 1;
        track.seen.add(Math.round(hero.x / CELL) * 64 + Math.round(hero.z / CELL));
        gait.cells = track.seen.size;
        const last = spots.at(-1);
        if (last && !track.bound && track.pushed > TICKS * 0.8)
          if (gap(last.x, last.z, hero.x, hero.z) < 1.6) gait.stuck += 1;
        spots.push({ x: hero.x, z: hero.z });
        if (spots.length > WINDOW + 1) spots.shift();
        const calm = !world.heroes.some(
          (foe) =>
            foe.side !== hero.side && foe.out === 0 && gap(foe.x, foe.z, hero.x, hero.z) < 18,
        );
        if (calm && spots.length > WINDOW && turns(spots) >= 2) gait.sway += 1;
        const crew = world.heroes.filter((mate) => mate.side === hero.side && mate.out === 0);
        const packed = crew.every((mate) => gap(mate.x, mate.z, hero.x, hero.z) < 4.5);
        const away = gap(hero.x, hero.z, hero.homeX, hero.homeZ) > 14;
        if (calm && away && crew.length > 2 && packed) gait.huddle += 1;
      }
      track.pushed = 0;
      track.bound = false;
    }
  }

  of(id: number): Gait {
    return this.#tracks[id]!.gait;
  }
}
