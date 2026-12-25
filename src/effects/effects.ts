import { Group } from "three/webgpu";
import { clamp } from "#/math.ts";
import { actionOf } from "#/heroes/index.ts";
import type { Scene } from "#/play/index.ts";
import { HASHI_RULE, LADLE_RULE, MARK, SHIRO, TICKS, WILD } from "#/rules/index.ts";
import type { Camp, Cue, HeroState, Side, Slot } from "#/rules/index.ts";
import { Leftovers } from "./leftovers.ts";
import { Shots } from "./shots.ts";
import { Splashes } from "./splashes.ts";
import { Steam } from "./steam.ts";
import { Sweeps } from "./sweeps.ts";
import { Telegraphs } from "./telegraphs.ts";
import type { Relation } from "./telegraphs.ts";

export interface Aim {
  slot: Slot;
  face: number;
  reach: number;
}

export interface Ripple {
  x: number;
  z: number;
  size: number;
  power: number;
  side?: Side;
}

export class Effects {
  readonly root = new Group();
  readonly #telegraphs = new Telegraphs();
  readonly #splashes = new Splashes();
  readonly #shots = new Shots();
  readonly #leftovers = new Leftovers();
  readonly #sweeps = new Sweeps();
  readonly #steam: Steam;
  readonly #ripple: (ripple: Ripple) => void;
  #wakes = 0;

  constructor(turn: () => number, ripple: (ripple: Ripple) => void) {
    this.#steam = new Steam(turn);
    this.#ripple = ripple;
    this.root.add(
      this.#telegraphs.root,
      this.#splashes.root,
      this.#shots.root,
      this.#leftovers.root,
      this.#sweeps.root,
      this.#steam.root,
    );
  }

  #burst(x: number, z: number, size: number, side: Camp, clock: number, drops?: number): void {
    this.#splashes.burst(x, z, size, side, clock, drops);
    this.#ripple({ x, z, size: size * 1.5, power: size * 0.32 });
  }

  #hear(cue: Cue, scene: Scene, clock: number): void {
    const heroOf = (id: number) => scene.heroes.find((hero) => hero.id === id);
    if (cue.kind === "splash") {
      this.#burst(cue.x, cue.z, cue.size * 0.8, cue.side, clock);
      this.#ripple({ x: cue.x, z: cue.z, size: cue.size * 1.2, power: 0, side: cue.side });
    } else if (cue.kind === "pop") this.#burst(cue.x, cue.z, 1.1, cue.side, clock, 5);
    else if (cue.kind === "hit") {
      if (cue.heavy) this.#burst(cue.x, cue.z, 1.25, heroOf(cue.by)?.side ?? 0, clock, 6);
      else this.#ripple({ x: cue.x, z: cue.z, size: 1.5, power: 0.25 });
    } else if (cue.kind === "fall") {
      const side = heroOf(cue.to)?.side ?? 0;
      this.#burst(cue.x, cue.z, 3.4, side, clock, 26);
    } else if (cue.kind === "rise") {
      const hero = heroOf(cue.to);
      if (hero) this.#burst(hero.x, hero.z, 2, hero.side, clock, 10);
    } else if (cue.kind === "break") {
      const post = scene.posts.find((each) => each.id === cue.to);
      if (post) this.#burst(post.x, post.z, 5, post.side, clock, 40);
    } else if (cue.kind === "flip") {
      const post = scene.posts.find((each) => each.id === cue.to);
      if (post) this.#burst(post.x, post.z, 4, cue.side, clock, 30);
    } else if (cue.kind === "aku")
      this.#burst(cue.x, cue.z, 5, cue.risen ? WILD : cue.side, clock, 40);
    else if (cue.kind === "hashi" && cue.stage === "snap")
      this.#burst(cue.x, cue.z, 4.2, SHIRO, clock, 34);
    else if (cue.kind === "release") {
      const hero = heroOf(cue.by);
      if (!hero || cue.act === "none") return;
      if (cue.act === "dive") this.#burst(cue.x, cue.z, 1.5, hero.side, clock, 8);
      const move = actionOf(hero.hero, cue.act, cue.step);
      if (move.area?.form === "fan")
        this.#sweeps.swing({
          x: cue.x,
          z: cue.z,
          face: cue.face,
          size: move.area.size,
          way: cue.step % 2 === 0 ? 1 : -1,
          side: hero.side,
          born: clock,
        });
    }
  }

  #relation(scene: Scene, side: Camp, by: number): Relation {
    if (by === scene.you) return "own";
    const mine = scene.heroes.find((hero) => hero.id === scene.you)?.side ?? 0;
    return mine === side ? "ally" : "foe";
  }

  #acting(scene: Scene, hero: HeroState): void {
    if (hero.act === "none" || hero.out > 0) return;
    const move = actionOf(hero.hero, hero.act, hero.step);
    if (!move.area) return;
    const windup = Math.round(move.windup * TICKS);
    const rolling = hero.act === "ult" && move.during !== undefined;
    if (hero.since > windup && !rolling) return;
    if (hero.act === "attack" && hero.id === scene.you) return;
    const spot = move.aim === "spot";
    this.#telegraphs.add({
      area: move.area,
      x: spot ? hero.aimX : hero.x,
      z: spot ? hero.aimZ : hero.z,
      face: hero.face,
      fill: rolling && hero.since > windup ? 1 : clamp(hero.since / Math.max(1, windup), 0, 1),
      strength: hero.act === "attack" ? 0.55 : 1,
      relation: this.#relation(scene, hero.side, hero.id),
    });
  }

  draw(scene: Scene, clock: number, aim: Aim | undefined): void {
    for (const cue of scene.cues) this.#hear(cue, scene, clock);
    const marks = this.#telegraphs;
    marks.begin();
    for (const zone of scene.zones) {
      const age = scene.tick - zone.born;
      const armed = age >= zone.arm;
      if (zone.zone === "peel") continue;
      if (armed && zone.last <= zone.arm) continue;
      marks.add({
        area: { form: zone.form, size: zone.size, wide: zone.wide },
        x: zone.x,
        z: zone.z,
        face: zone.face,
        fill: armed ? 1 : clamp(age / Math.max(1, zone.arm), 0, 1),
        strength: armed ? 0.75 : 1,
        relation: this.#relation(scene, zone.side, zone.by),
      });
    }
    for (const hero of scene.heroes) this.#acting(scene, hero);
    for (const shot of scene.shots) {
      if (shot.homing || this.#relation(scene, shot.side, shot.by) !== "foe") continue;
      marks.add({
        area: { form: "disc", size: shot.shot === "teppo" ? 0.95 : 0.75, wide: 0 },
        x: shot.x,
        z: shot.z,
        face: 0,
        fill: 1,
        strength: 0.9,
        relation: "foe",
      });
    }
    const flow = scene.flow;
    if (flow.hashi === "seek" || flow.hashi === "lock")
      marks.add({
        area: { form: "disc", size: HASHI_RULE.size, wide: 0 },
        x: flow.hashiX,
        z: flow.hashiZ,
        face: clock * 0.6,
        fill: flow.hashi === "lock" ? clamp(flow.hashiSince / TICKS / HASHI_RULE.lock, 0, 1) : 0,
        strength: flow.hashi === "lock" ? 1 : 0.8,
        relation: "foe",
      });
    if (flow.ladle !== "away")
      marks.add({
        area: { form: "disc", size: LADLE_RULE.size, wide: 0 },
        x: flow.ladleX,
        z: flow.ladleZ,
        face: 0,
        fill: flow.ladle === "aim" ? clamp(flow.ladleSince / TICKS / LADLE_RULE.aim, 0, 1) : 1,
        strength: 1,
        relation: this.#relation(scene, flow.ladleSide, -1),
      });
    const me = scene.me;
    if (me && aim && me.out <= 0) {
      const move = actionOf(me.hero, aim.slot, 0);
      const area = move.area ?? { form: "lane", size: move.reach, wide: 0.6 };
      const reach = Math.min(move.reach, aim.reach);
      const spot = move.aim === "spot";
      marks.add({
        area,
        x: me.x + (spot ? Math.cos(aim.face) * reach : 0),
        z: me.z + (spot ? Math.sin(aim.face) * reach : 0),
        face: aim.face,
        fill: 0,
        strength: 1,
        relation: "own",
      });
    }
    marks.end();
    if (clock - this.#wakes > 0.16) {
      this.#wakes = clock;
      for (const hero of scene.heroes)
        if (hero.marks & MARK.dive && hero.out <= 0)
          this.#splashes.burst(hero.x, hero.z, 0.8, hero.side, clock, 3);
      if (flow.ladle === "pour")
        this.#burst(flow.ladleX, flow.ladleZ, 3.4, flow.ladleSide, clock, 9);
    }
    this.#splashes.draw(clock);
    this.#shots.draw(scene.shots, clock);
    this.#leftovers.draw(scene.zones, scene.tick);
    this.#sweeps.draw(clock);
    this.#steam.draw(scene.heroes, clock);
  }
}
