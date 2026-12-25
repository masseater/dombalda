import { Group } from "three/webgpu";
import type { Mesh, Object3D } from "three/webgpu";
import { chase, clamp, ease, mix, mixTurn } from "#/math.ts";
import { shapeOf } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import { doneOf, DONENESS, MARK } from "#/rules/index.ts";
import type { HeroId, HeroState, Side, ZoneState } from "#/rules/index.ts";
import { beatOf, struck } from "./beat.ts";
import type { Beat, Pose, Strokes } from "./beat.ts";
import { Flesh, fleshed, Tone } from "./flesh.ts";
import { Motion } from "./motion.ts";

const RATE = 12;
const TOPPLE = 1.5;
const DEEP = 5;

export type Mood = "play" | "held" | "win" | "lose";
type Core = "ahead" | "side" | "lift" | "lean" | "roll" | "yaw" | "squash";

export interface Limb {
  mesh: Mesh;
  flesh: Flesh;
}

export interface Bearing {
  mood: Mood;
  aura: ZoneState["zone"] | "none";
}

export interface Moment extends Bearing {
  hero: HeroState;
  beat: Beat;
  clock: number;
  secs: number;
  ahead: number;
  aside: number;
  speed: number;
  stride: number;
  cooked: number;
}

export interface Puppet {
  readonly root: Group;
  pose(hero: HeroState, clock: number, secs: number, bearing: Bearing): void;
  hold(secs: number): void;
  renew(): void;
}

export type Posed<J extends string> = Pose<J | Core>;
export type Moves<J extends string> = Strokes<J | Core>;

export abstract class Figure<J extends string = never> implements Puppet {
  readonly root = new Group();
  protected readonly body = new Group();
  protected motion = new Motion();
  protected abstract readonly moves: Moves<J>;
  readonly #hero: HeroId;
  readonly #tone: Tone;
  readonly #fleshes: Flesh[] = [];
  #joints: Record<string, number> = {};
  #beat = "";
  #frame = -1;
  #spare = 0;
  #sink = 0;
  #down = 0;
  #up = 9;
  #hp = -1;
  #hurt = 0;
  #still = 0;
  #face: number | undefined;

  constructor(side: Side, hero: HeroId, size: number) {
    this.#hero = hero;
    this.#tone = new Tone(side);
    this.root.add(this.body);
    this.root.scale.setScalar(size);
  }

  protected part(name: string, cast: () => Cast, parent: Object3D = this.body, pivot = 0): Limb {
    const flesh = new Flesh(this.#tone, pivot);
    const mesh = fleshed(shapeOf(`${this.#hero}/${name}`, cast), flesh);
    parent.add(mesh);
    this.#fleshes.push(flesh);
    return { mesh, flesh };
  }

  protected joint(name: J | Core): number {
    return this.#joints[name] ?? 0;
  }

  protected abstract rest(moment: Moment): Posed<J>;
  protected abstract shape(moment: Moment): void;

  hold(secs: number): void {
    this.#still = Math.max(this.#still, secs);
  }

  renew(): void {
    this.motion = new Motion();
    this.#joints = {};
    this.#beat = "";
    this.#frame = -1;
    this.#spare = this.#sink = this.#down = this.#hurt = this.#still = 0;
    this.#up = 9;
    this.#hp = -1;
    this.#face = undefined;
  }

  pose(hero: HeroState, clock: number, secs: number, bearing: Bearing): void {
    const { mood, aura } = bearing;
    this.motion.follow(hero.x, hero.z, secs);
    this.#suffer(hero, secs);
    this.#stand(hero, clock, secs, mood);
    if (!this.root.visible) return;
    const beat = beatOf(hero);
    const now = `${beat.slot}${beat.step}${beat.phase}${mood}${aura}`;
    const frame = Math.floor(clock * RATE + hero.id * 0.37);
    this.#spare += secs;
    if (this.#still > 0) {
      this.#still -= secs;
      this.root.position.x += Math.sin(this.#still * 170) * this.#hurt * 0.16;
      return;
    }
    if (now === this.#beat && frame === this.#frame) return;
    this.#beat = now;
    this.#frame = frame;
    this.#strike(hero, beat, frame / RATE, this.#spare, bearing);
    this.#spare = 0;
  }

  #suffer(hero: HeroState, secs: number): void {
    const lost = (this.#hp - hero.hp) / hero.hpMax;
    if (this.#hp >= 0 && lost > 0.003) this.#hurt = Math.max(this.#hurt, clamp(lost * 9, 0.35, 1));
    this.#hp = hero.hp;
    this.#hurt = Math.max(0, this.#hurt - secs * 5);
    const over = (hero.done - DONENESS.over) / (DONENESS.most - DONENESS.over);
    this.#tone.set(
      hero.act === "ult" ? 1 : clamp(hero.done / DONENESS.prime, 0, 1),
      doneOf(hero.done) === "over" ? clamp(over, 0.3, 1) : 0,
      clamp(this.#hurt * 2.4 - 1.1, 0, 1),
    );
  }

  #stand(hero: HeroState, clock: number, secs: number, mood: Mood): void {
    const gone = hero.out > 0 && mood !== "held";
    if (this.#face === undefined && gone) this.#down = TOPPLE;
    this.#down = gone ? this.#down + secs : 0;
    this.#up = gone ? 0 : this.#up + secs;
    const under = hero.marks & MARK.dive && mood === "play" ? 1 : 0;
    this.#sink = chase(this.#sink, under, under ? 17 : 12, secs);
    this.#face = mixTurn(this.#face ?? hero.face, hero.face, 1 - Math.exp(-secs * 24));
    const fallen = ease((this.#down - 0.75) / 0.7);
    const risen = 1 - ease(this.#up / 0.2);
    const bob = mood === "held" ? 0 : Math.sin(clock * 2.2 + hero.id * 1.7) * 0.07;
    this.root.position.set(hero.x, hero.lift + bob - (this.#sink + fallen + risen) * DEEP, hero.z);
    this.root.rotation.y = -this.#face;
    this.root.visible = this.#sink < 0.97 && this.#down < TOPPLE;
  }

  #strike(hero: HeroState, beat: Beat, clock: number, secs: number, bearing: Bearing): void {
    const cos = Math.cos(hero.face);
    const sin = Math.sin(hero.face);
    const { vx, vz, speed, far } = this.motion;
    const moment: Moment = {
      ...bearing,
      hero,
      beat,
      clock,
      secs,
      speed,
      ahead: vx * cos + vz * sin,
      aside: vz * cos - vx * sin,
      stride: far,
      cooked: this.#tone.mix.x,
    };
    const goal = struck(this.rest(moment), this.moves, beat);
    this.#sway(goal, moment);
    const rate = beat.phase === "hit" ? 400 : beat.phase === "wind" ? 30 : 17;
    for (const joint of new Set([...Object.keys(goal), ...Object.keys(this.#joints)]))
      this.#joints[joint] = chase(this.#joints[joint] ?? 0, goal[joint] ?? 0, rate, secs + 0.02);
    const get = (joint: Core) => this.#joints[joint] ?? 0;
    const squash = clamp(get("squash"), -0.6, 0.7);
    this.body.position.set(get("ahead"), get("lift"), get("side"));
    this.body.rotation.set(get("roll"), get("yaw"), -get("lean"), "YZX");
    this.body.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    for (const { flow, bend } of this.#fleshes) {
      flow.x = clamp(-moment.ahead * 0.075, -1.1, 1.1);
      flow.y = clamp(-get("lift") * 0.3, -0.7, 0.4);
      flow.z = clamp(-moment.aside * 0.075, -1.1, 1.1);
      bend.w = clock * 7;
    }
    this.shape(moment);
  }

  #sway(goal: Record<string, number>, { hero, clock, mood }: Moment): void {
    const add = (joint: Core, value: number) => {
      goal[joint] = (goal[joint] ?? 0) + value;
    };
    add("squash", Math.sin(clock * 2.6 + hero.id) * 0.018);
    if (this.#hurt > 0) {
      add("lean", -0.34 * this.#hurt);
      add("ahead", -0.3 * this.#hurt);
      add("squash", 0.16 * this.#hurt);
    }
    if (hero.marks & MARK.stun) {
      add("roll", Math.sin(clock * 15) * 0.17);
      add("lean", 0.14 + Math.cos(clock * 11) * 0.1);
    }
    if (mood === "held") {
      add("roll", Math.sin(clock * 9) * 0.34);
      add("lean", Math.cos(clock * 7.3) * 0.26);
      add("squash", -0.14);
    } else if (mood === "win") {
      const hop = Math.abs(Math.sin(clock * 5.2 + hero.id * 0.9));
      add("lift", hop * 1.15);
      add("squash", 0.2 - hop * 0.34);
      add("yaw", Math.sin(clock * 2.6 + hero.id) * 0.6);
    } else if (mood === "lose") {
      add("squash", 0.16);
      add("lean", 0.36);
    }
    if (this.#down > 0) {
      const fall = ease(this.#down / 0.3);
      add("roll", fall * 1.42 + Math.sin(this.#down * 9) * 0.1);
      add("lift", Math.sin(clamp(this.#down / 0.34, 0, 1) * Math.PI) * 1.1 + fall * 0.25);
    }
    if (this.#up < 0.7) {
      const leap = clamp(this.#up / 0.55, 0, 1);
      add("lift", Math.sin(leap * Math.PI) * 1.9);
      add("squash", mix(-0.36, 0.26, leap));
    }
  }
}
