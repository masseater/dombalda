import { Vector3 } from "three/webgpu";
import type { City } from "#/city/index.ts";
import type { Effects } from "#/effects/index.ts";
import type { Fixtures } from "#/fixtures/index.ts";
import { actionOf } from "#/heroes/index.ts";
import { LOTS, NOBODY, POST_BODY, POST_IDS, POSTS_AT, sizeOf } from "#/rules/index.ts";
import type { Cue, HeroState, Snapshot } from "#/rules/index.ts";
import { tallOf } from "./crowd.ts";
import type { Crowd } from "./crowd.ts";
import type { Litter } from "./litter.ts";

type Told<K extends Cue["kind"]> = Extract<Cue, { kind: K }>;

export interface Players {
  crowd: Crowd;
  city: City;
  effects: Effects;
  fixtures: Fixtures;
  litter: Litter;
}

const CREW_IDS = 16;
const STOPS = { least: 34, base: 0.03, per: 2200, most: 0.12 } as const;

export class Reacts {
  readonly #with: Players;
  readonly #at = new Vector3();
  #now: Snapshot | undefined;

  constructor(players: Players) {
    this.#with = players;
  }

  play(cues: readonly Cue[], now: Snapshot): void {
    this.#now = now;
    for (const cue of cues) this.#one(cue);
  }

  #one(cue: Cue): void {
    const { city, crowd, effects, fixtures, litter } = this.#with;
    if (cue.kind === "crack") city.crack(cue.lot, cue.x, cue.z, cue.face, cue.power);
    else if (cue.kind === "crumble") this.#crumbled(cue);
    else if (cue.kind === "hit") this.#hit(cue);
    else if (cue.kind === "crash") this.#crashed(cue);
    else if (cue.kind === "land") this.#landed(cue);
    else if (cue.kind === "release") this.#released(cue);
    else if (cue.kind === "catch") effects.sparks(this.#burst(cue.x, cue.z, 14, 24));
    else if (cue.kind === "eat") {
      const mouth = crowd.spot(cue.by, "jaw", new Vector3());
      if (mouth) litter.eaten(cue.x, cue.z, mouth);
    } else if (cue.kind === "zap") this.#zapped(cue);
    else if (cue.kind === "pop") fixtures.wreck(cue.to, cue.x, cue.z);
    else if (cue.kind === "fall") this.#fell(cue);
    else if (cue.kind === "break") fixtures.topple(cue.to, cue.face);
  }

  #hero(id: number): HeroState | undefined {
    return id < CREW_IDS ? this.#now?.heroes[id] : undefined;
  }

  #burst(x: number, z: number, y: number, count: number) {
    return { x, y, z, dirY: 1, spread: 1.4, speed: 34, count, size: 1 };
  }

  #crumbled({ lot, face, power }: Told<"crumble">): void {
    const { city, effects } = this.#with;
    const { x, z, w, d, h } = LOTS[lot]!;
    city.crumble(lot, face, power);
    effects.thud(x, z, Math.sqrt(w * d * h) / 45);
  }

  #stopped(by: number, to: number, harm: number, heavy: boolean): void {
    if (harm < STOPS.least) return;
    const secs = Math.min(STOPS.most, STOPS.base + harm / STOPS.per) * (heavy ? 1.5 : 1);
    for (const id of [by, to]) if (id < CREW_IDS) this.#with.crowd.freeze(id, secs);
  }

  #hit({ by, to, harm, heavy, x, z, face }: Told<"hit">): void {
    const { crowd, effects } = this.#with;
    this.#stopped(by, to, harm, heavy);
    const hero = this.#hero(to);
    const tall = hero ? tallOf(hero) : 14;
    const back = hero ? 5 * sizeOf(hero.mass) : 4;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const at = this.#at.set(x - c * back, tall * 0.55, z - s * back);
    const power = Math.min(2.5, harm / 70);
    const way = { x: at.x, y: at.y, z: at.z, dirX: c, dirY: 0.5, dirZ: s };
    effects.sparks({ ...way, spread: 0.9, speed: 46, count: 8 + power * 16, size: 1 });
    effects.rubble({ ...way, spread: 1, speed: 26, count: 2 + power * 4, size: 0.7 + power * 0.3 });
    effects.flash(at.x, at.y, at.z, 5 + power * 6);
    effects.puff({ x: at.x, y: at.y, z: at.z, size: 5 + power * 3, driftX: c * 6, driftZ: s * 6 });
    if (heavy) {
      if (hero) effects.shock(at.x, at.y, at.z, 10 + power * 6);
      effects.thud(x, z, 1.5 + power);
    }
    if (hero) crowd.flinch(to, face, harm, at);
  }

  #crashed({ x, z, face, through, lot }: Told<"crash">): void {
    const { effects } = this.#with;
    const high = Math.min(14, LOTS[lot]!.h * 0.4);
    const [dirX, dirZ] = [Math.cos(face), Math.sin(face)];
    const way = { x, y: high, z, dirX, dirZ, dirY: 0.3 };
    effects.rubble({ ...way, spread: 0.8, speed: 48, count: 26, size: 1.5 });
    effects.glass({ ...way, spread: 1, speed: 40, count: 40, size: 1 });
    effects.puff({ x, y: high, z, size: 16, driftX: dirX * 12, driftZ: dirZ * 12 });
    effects.thud(x, z, through ? 3 : 5);
  }

  #landed({ to, x, z, heavy }: Told<"land">): void {
    const { effects, fixtures } = this.#with;
    const hero = this.#hero(to);
    const size = hero ? sizeOf(hero.mass) : 1;
    effects.shock(x, 0, z, (heavy ? 18 : 12) * size);
    effects.scar({ x, z, size: (heavy ? 12 : 9) * size, kind: heavy ? "crater" : "drag" });
    effects.rubble({ ...this.#burst(x, z, 1, heavy ? 22 : 12), size: size * 1.1 });
    effects.thud(x, z, heavy ? 4 : 2.5);
    fixtures.tread(x, z, 13 * size);
  }

  #released({ by, act, step, face }: Told<"release">): void {
    const hero = this.#hero(by);
    if (!hero || act === "none") return;
    const { area } = actionOf(hero.hero, act, step);
    if (act === "attack" && step < 2) return;
    const { effects } = this.#with;
    const far = area?.ahead ?? 0;
    effects.thud(
      hero.x + Math.cos(face) * far,
      hero.z + Math.sin(face) * far,
      act === "ult" ? 5 : 2,
    );
  }

  #zapped({ by, to, x, z }: Told<"zap">): void {
    const { effects, fixtures } = this.#with;
    const from = fixtures.top(by, new Vector3());
    const hero = this.#hero(to);
    const at = new Vector3(x, hero ? tallOf(hero) * 0.7 : 3, z);
    const { post } = POSTS_AT[by - POST_IDS]!;
    effects.arc(from, at, post === "tower" ? 1.6 : 1);
    effects.sparks({
      x: at.x,
      y: at.y,
      z: at.z,
      dirY: 1,
      spread: 1.6,
      speed: 40,
      count: 18,
      size: 1,
    });
    effects.flash(at.x, at.y, at.z, POST_BODY[post].harm / 5);
  }

  #fell({ to, by, x, z, face }: Told<"fall">): void {
    const { crowd, effects } = this.#with;
    crowd.felled(to);
    const [dirX, dirZ] = by === NOBODY ? [0, 0] : [Math.cos(face), Math.sin(face)];
    effects.shock(x, 6, z, 34);
    effects.fire({ x, y: 10, z, size: 14, secs: 1.6 });
    effects.rubble({
      x,
      y: 14,
      z,
      dirX,
      dirY: 0.9,
      dirZ,
      spread: 1.3,
      speed: 52,
      count: 40,
      size: 2,
    });
    effects.sparks({
      x,
      y: 14,
      z,
      dirX,
      dirY: 1,
      dirZ,
      spread: 1.6,
      speed: 70,
      count: 70,
      size: 1.4,
    });
    effects.puff({ x, y: 6, z, size: 30, secs: 5 });
    effects.thud(x, z, 7);
  }
}
