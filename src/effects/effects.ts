import { Group } from "three/webgpu";
import { clamp } from "#/math.ts";
import { actionOf } from "#/heroes/index.ts";
import type { Scene } from "#/play/index.ts";
import { hoisted } from "#/figures/index.ts";
import {
  DONENESS,
  HASHI_RULE,
  HERO_BODY,
  HEROES,
  LADLE_RULE,
  MARK,
  rival,
  SHIRO,
  TICKS,
  WILD,
} from "#/rules/index.ts";
import type {
  Camp,
  Cue,
  HeroId,
  HeroState,
  PostState,
  Side,
  Slot,
  ZoneState,
} from "#/rules/index.ts";
import { Ailments } from "./ailments.ts";
import { Bits } from "./bits.ts";
import type { Bit } from "./bits.ts";
import { ebi } from "./ebi.ts";
import { gyu } from "./gyu.ts";
import { hamaguri } from "./hamaguri.ts";
import { kani } from "./kani.ts";
import { Marks } from "./marks.ts";
import type { Relation } from "./marks.ts";
import { mochi } from "./mochi.ts";
import { negi } from "./negi.ts";
import { Prop } from "./prop.ts";
import type { Play } from "./prop.ts";
import type { Effect, Repertoire, Workshop } from "./repertoire.ts";
import { shiitake } from "./shiitake.ts";
import { common } from "./shots.ts";
import { Spectacle } from "./spectacle.ts";
import { Strikes } from "./strikes.ts";
import { tofu } from "./tofu.ts";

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

export interface Jolt {
  x: number;
  z: number;
  power: number;
}

const ACTS: Record<HeroId, (workshop: Workshop) => Repertoire> = {
  ebi,
  negi,
  tofu,
  gyu,
  mochi,
  hamaguri,
  shiitake,
  kani,
};

const BODIES: Record<HeroId, Bit> = {
  ebi: "crumb",
  negi: "leek",
  tofu: "curd",
  gyu: "shred",
  mochi: "dough",
  hamaguri: "sand",
  shiitake: "spore",
  kani: "shell",
};

interface Act extends Repertoire {
  props: readonly Prop[];
}

interface Running {
  effect: Effect;
  play: Play;
  born: number;
}

interface Seen {
  zone: ZoneState;
  play: Play;
  burst: boolean;
}

export class Effects {
  readonly root = new Group();
  readonly #marks = new Marks();
  readonly #props: Prop[] = [];
  readonly #bits: Bits;
  readonly #strikes: Strikes;
  readonly #ailments: Ailments;
  readonly #spectacle: Spectacle;
  readonly #workshop: Workshop;
  readonly #common: Act;
  readonly #grand: Act;
  readonly #acts = new Map<HeroId, Act>();
  readonly #zones = new Map<number, Seen>();
  readonly #ripple: (ripple: Ripple) => void;
  #running: Running[] = [];
  #stars: readonly HeroId[] = [];
  #time = 0;
  #seed = 0;
  #wakes = 0;
  #bubbles = 0;

  constructor(ripple: (ripple: Ripple) => void, jolt: (jolt: Jolt) => void) {
    this.#ripple = ripple;
    this.#bits = new Bits((x, z, size, power) => {
      ripple({ x, z, size, power });
    });
    this.#workshop = {
      prop: (most, rate, recipes) => {
        const prop = new Prop(most, rate, recipes);
        this.#props.push(prop);
        return prop;
      },
      fling: (bit, count, spec) => {
        this.#bits.fling(bit, count, this.#time, spec);
      },
      splash: (play, size, drops) => {
        this.#splash(play, size, drops);
      },
      jolt: (x, z, power) => {
        jolt({ x, z, power });
      },
    };
    this.#strikes = new Strikes(this.#workshop);
    this.#ailments = new Ailments(this.#workshop);
    this.#common = { ...common(this.#workshop), props: this.#props.slice() };
    this.#spectacle = new Spectacle(this.#workshop);
    this.#grand = { props: this.#props.slice(this.#common.props.length) };
    this.root.add(this.#marks.mesh, this.#bits.root, this.#ailments.wraps);
  }

  #actOf(hero: HeroId): Act {
    const kept = this.#acts.get(hero);
    if (kept) return kept;
    const from = this.#props.length;
    const act = { ...ACTS[hero](this.#workshop), props: this.#props.slice(from) };
    this.#acts.set(hero, act);
    return act;
  }

  #lacking(): Prop | undefined {
    const heroes = [...this.#stars, ...HEROES].map((hero) => this.#actOf(hero));
    for (const { props } of [this.#common, ...heroes, this.#grand]) {
      const prop = props.find((each) => !each.whole);
      if (prop) return prop;
    }
    return undefined;
  }

  *furnish(): Generator<void> {
    yield* this.#bits.furnish();
    for (let prop = this.#lacking(); prop; prop = this.#lacking()) {
      this.root.add(prop.grow().mesh);
      yield;
    }
  }

  renew(): void {
    this.#running = [];
    this.#zones.clear();
    this.#bits.renew();
    this.#ailments.renew();
  }

  #play(at: { x: number; z: number; face?: number }, side: Camp, size = 1): Play {
    this.#seed = (this.#seed + 1) % 97;
    return {
      x: at.x,
      z: at.z,
      face: at.face ?? 0,
      size,
      side,
      prime: false,
      done: 0,
      age: 0,
      step: 0,
      left: Infinity,
      seed: this.#seed,
    };
  }

  #launch(effect: Effect | undefined, play: Play): void {
    if (!effect) return;
    const still = { ...play, age: 0, step: 0 };
    effect.start?.(still);
    if (effect.draw) this.#running.push({ effect, play: still, born: this.#time });
  }

  #splash(play: Play, size: number, drops: number): void {
    const { x, z, side } = play;
    this.#launch(this.#strikes.crown, { ...play, face: 0, size });
    this.#ripple({ x, z, size: size * 1.6, power: size * 0.32 });
    this.#bits.fling("drop", drops, this.#time, {
      x,
      z,
      side,
      from: size * 0.5,
      out: [1.4 * size ** 0.6, 3.8 * size ** 0.6],
      up: [5 * size ** 0.4, 9.5 * size ** 0.4],
      size: [0.09 * size ** 0.4, 0.22 * size ** 0.4],
    });
  }

  #hear(cue: Cue, scene: Scene): void {
    const heroOf = (id: number) => scene.heroes.find((hero) => hero.id === id);
    const postOf = (id: number) => scene.posts.find((post) => post.id === id);
    const jolt = this.#workshop.jolt;
    const { fling } = this.#workshop;
    if (cue.kind === "splash") {
      this.#ripple({ ...cue, size: cue.size * 1.2, power: cue.size * 0.2 });
      fling("drop", 4, {
        ...this.#play(cue, cue.side),
        from: cue.size * 0.4,
        out: [1, 4],
        up: [4, 8],
        size: [0.1, 0.24],
      });
    } else if (cue.kind === "pop") this.#splash(this.#play(cue, cue.side), 1.1, 5);
    else if (cue.kind === "hit") this.#hit(cue, heroOf(cue.by), heroOf(cue.to), scene.you);
    else if (cue.kind === "fall") {
      const hero = heroOf(cue.to);
      const play = this.#play(cue, hero?.side ?? 0);
      this.#splash(play, 3.4, 26);
      jolt(cue.x, cue.z, 1.1);
      if (hero)
        fling(BODIES[hero.hero], 16, {
          ...play,
          y: 1.6,
          out: [3, 9],
          up: [6, 12],
          size: [0.22, 0.5],
          rest: 1.4,
          done: clamp(hero.done / DONENESS.prime, 0, 1),
        });
    } else if (cue.kind === "rise") {
      const hero = heroOf(cue.to);
      if (hero) this.#splash(this.#play(hero, hero.side), 2, 10);
    } else if (cue.kind === "done") {
      const hero = heroOf(cue.to);
      if (hero && cue.done === "prime")
        this.#launch(this.#strikes.relief, this.#play(hero, hero.side, 1.7));
    } else if (cue.kind === "heal") {
      const hero = heroOf(cue.to);
      if (hero && cue.amount > 25)
        fling("leaf", 2, {
          ...this.#play(hero, hero.side),
          y: 2.4,
          out: [0.8, 2.2],
          up: [5, 7.5],
          size: [0.3, 0.44],
          rest: 0.4,
        });
    } else if (cue.kind === "break") {
      const post = postOf(cue.to);
      if (post) this.#break(post);
    } else if (cue.kind === "flip") {
      const post = postOf(cue.to);
      if (!post) return;
      const play = this.#play(post, cue.side);
      this.#splash(play, 4, 30);
      this.#launch(this.#spectacle.flip, play);
      jolt(post.x, post.z, 0.7);
    } else if (cue.kind === "phase" && cue.phase === "shime") {
      this.#launch(this.#spectacle.shime, this.#play({ x: 0, z: 0 }, SHIRO));
    } else if (cue.kind === "aku") {
      const play = this.#play(cue, cue.risen ? WILD : cue.side, 5);
      this.#splash(play, 5, 30);
      this.#launch(this.#spectacle.awa.burst, play);
      jolt(cue.x, cue.z, 1.2);
    } else if (cue.kind === "hashi" && cue.stage === "snap") {
      this.#splash(this.#play(cue, SHIRO), 4.2, 34);
      jolt(cue.x, cue.z, 1.6);
    } else if (cue.kind === "release") {
      const hero = heroOf(cue.by);
      if (hero && cue.act !== "none") this.#release(cue, hero, cue.act);
    }
  }

  #break(post: PostState): void {
    const { fling, jolt } = this.#workshop;
    const core = post.post === "core";
    const play = this.#play(post, core ? rival(post.side) : post.side);
    this.#launch(core ? this.#spectacle.core : this.#spectacle.bag, play);
    this.#splash(play, 5, 26);
    jolt(post.x, post.z, 1.8);
    fling(core ? "foil" : "pouch", 26, {
      ...play,
      y: 2,
      from: 1,
      out: [5, 15],
      up: [6, 15],
      size: core ? [0.5, 1.2] : [0.3, 0.8],
      rest: 2,
    });
    fling(core ? "bouillon" : "dough", core ? 22 : 9, {
      ...play,
      y: 1.6,
      out: [4, 13],
      up: [7, 14],
      size: [0.25, 0.7],
      rest: 2,
    });
  }

  #hit(
    cue: Extract<Cue, { kind: "hit" }>,
    by: HeroState | undefined,
    to: HeroState | undefined,
    you: number,
  ): void {
    this.#ripple({ x: cue.x, z: cue.z, size: 1.6, power: 0.25 });
    if (!by && !to) return;
    const play = this.#play(cue, by?.side ?? 0, cue.heavy ? 1.9 : 1.05);
    this.#launch(cue.heavy ? this.#strikes.heavy : this.#strikes.light, play);
    if (!by) return;
    const share = clamp(cue.harm / 160, 0.2, 1);
    this.#workshop.fling("drop", cue.heavy ? 8 : 3, {
      ...play,
      y: 1.4,
      wide: 0.8,
      out: [3, 9],
      up: [3, 7],
      size: [0.1, 0.24],
    });
    if (to)
      this.#workshop.fling(BODIES[to.hero], cue.heavy ? 4 : 1, {
        ...play,
        y: 1.6,
        wide: 0.9,
        out: [3, 8],
        up: [3, 8],
        size: [0.14, 0.3],
        rest: 0.5,
        done: clamp(to.done / DONENESS.prime, 0, 1),
      });
    const felt = cue.by === you || cue.to === you ? 1 : 0.3;
    if (cue.heavy) this.#workshop.jolt(cue.x, cue.z, (0.3 + share * 0.6) * felt);
  }

  #release(cue: Extract<Cue, { kind: "release" }>, hero: HeroState, slot: Slot): void {
    if (slot === "dive") {
      this.#splash(this.#play(cue, hero.side), 1.7, 10);
      return;
    }
    const effects = this.#actOf(hero.hero).struck?.[slot];
    const effect = effects?.[cue.step % effects.length];
    const move = actionOf(hero.hero, slot, cue.step);
    const at = move.aim === "spot" ? { x: hero.aimX, z: hero.aimZ, face: cue.face } : cue;
    this.#launch(effect, {
      ...this.#play(at, hero.side, move.area?.size ?? 1),
      prime: cue.prime,
      done: clamp(hero.done / DONENESS.prime, 0, 1),
    });
  }

  #lying(scene: Scene): void {
    const mine = new Set<number>();
    for (const zone of scene.zones) {
      const act = this.#zoneAct(scene, zone);
      if (!act) continue;
      mine.add(zone.id);
      let seen = this.#zones.get(zone.id);
      const age = (scene.tick - zone.born) / TICKS;
      if (!seen) {
        const play = this.#play(zone, zone.side, zone.size);
        const owner = scene.heroes.find((hero) => hero.id === zone.by);
        seen = {
          zone: { ...zone },
          burst: false,
          play: { ...play, done: clamp((owner?.done ?? 0) / DONENESS.prime, 0, 1) },
        };
        this.#zones.set(zone.id, seen);
        this.#launch(act.rise, seen.play);
      }
      const step = age - seen.play.age;
      const left = zone.last / TICKS - age;
      seen.play = { ...seen.play, x: zone.x, z: zone.z, face: zone.face, age, step, left };
      Object.assign(seen.zone, zone);
      if (!seen.burst && scene.tick - zone.born >= zone.arm) {
        seen.burst = true;
        this.#launch(act.burst, seen.play);
      }
      act.lie?.(seen.play);
    }
    for (const [id, seen] of this.#zones) {
      if (mine.has(id)) continue;
      this.#zones.delete(id);
      if (!seen.burst && scene.tick - seen.zone.born >= seen.zone.arm - 1)
        this.#launch(this.#zoneAct(scene, seen.zone)?.burst, seen.play);
    }
  }

  #zoneAct(scene: Scene, zone: ZoneState) {
    if (zone.zone === "awa") return this.#spectacle.awa;
    const owner = scene.heroes.find((hero) => hero.id === zone.by);
    return owner && this.#actOf(owner.hero).zones?.[zone.zone];
  }

  #flying(scene: Scene): void {
    for (const shot of scene.shots) {
      const owner = scene.heroes.find((hero) => hero.id === shot.by);
      const act = owner && this.#actOf(owner.hero).shots?.[shot.shot];
      const show = act ?? this.#common.shots?.[shot.shot];
      const age = (scene.tick - shot.born) / TICKS;
      show?.(
        {
          ...this.#still(shot, shot.side),
          face: shot.face,
          age,
          step: 1 / TICKS,
          seed: shot.id,
          done: clamp((owner?.done ?? 0) / DONENESS.prime, 0, 1),
        },
        owner,
      );
    }
  }

  #still(at: { x: number; z: number }, side: Camp): Play {
    const seed = this.#seed;
    const play = this.#play(at, side);
    this.#seed = seed;
    return play;
  }

  #relation(scene: Scene, side: Camp, by: number): Relation {
    if (by === scene.you) return "own";
    const mine = scene.heroes.find((hero) => hero.id === scene.you)?.side ?? 0;
    return mine === side ? "ally" : "foe";
  }

  #bodies(scene: Scene, step: number): void {
    for (const hero of scene.heroes) {
      if (hero.out > 0) continue;
      const relation = this.#relation(scene, hero.side, hero.id);
      const play: Play = {
        ...this.#still(hero, hero.side),
        face: hero.face,
        age: this.#time,
        step,
        done: clamp(hero.done / DONENESS.prime, 0, 1),
      };
      if (!(hero.marks & MARK.dive && relation === "foe" && hero.marks & MARK.unseen))
        this.#marks.add({
          area: { form: "disc", size: HERO_BODY.radius * 1.5, wide: 0 },
          x: hero.x,
          z: hero.z,
          face: hero.face,
          fill: 0,
          strength: hero.marks & MARK.dive ? 0.6 : 1,
          relation,
          foot: true,
        });
      if (hero.marks & MARK.dive) {
        this.#strikes.swim(hero, play);
        continue;
      }
      this.#ailments.show(hero, play);
      this.#acting(scene, hero, play, relation);
    }
  }

  #acting(scene: Scene, hero: HeroState, play: Play, relation: Relation): void {
    if (hero.act === "none") return;
    const move = actionOf(hero.hero, hero.act, hero.step);
    const past = hero.since / TICKS - move.windup;
    const hold = move.hold ?? 0;
    const rolling = hero.act === "ult" && move.during !== undefined;
    const size = move.area?.size ?? 1;
    if (past >= 0 && past < hold)
      this.#actOf(hero.hero).worn?.[hero.act]?.({ ...play, age: past, left: hold - past, size });
    if (!move.area || (past > 0 && !rolling)) return;
    if (hero.act === "attack" && hero.id === scene.you) return;
    const spot = move.aim === "spot";
    this.#marks.add({
      area: move.area,
      x: spot ? hero.aimX : hero.x,
      z: spot ? hero.aimZ : hero.z,
      face: hero.face,
      fill: past > 0 ? 1 : clamp(1 + past / Math.max(0.03, move.windup), 0, 1),
      strength: hero.act === "attack" ? 0.6 : 1,
      relation,
    });
  }

  #ranges(scene: Scene, clock: number, aim: Aim | undefined): void {
    const marks = this.#marks;
    for (const zone of scene.zones) {
      const age = scene.tick - zone.born;
      const armed = age >= zone.arm;
      if (armed && zone.last <= zone.arm) continue;
      marks.add({
        area: { form: zone.form, size: zone.size, wide: zone.wide },
        x: zone.x,
        z: zone.z,
        face: zone.face,
        fill: armed ? 0 : clamp(age / Math.max(1, zone.arm), 0, 1),
        strength: 1,
        relation: this.#relation(scene, zone.side, zone.by),
      });
    }
    const { flow, me } = scene;
    if (flow.hashi === "seek" || flow.hashi === "lock")
      marks.add({
        area: { form: "disc", size: HASHI_RULE.size, wide: 0 },
        x: flow.hashiX,
        z: flow.hashiZ,
        face: clock * 0.6,
        fill: flow.hashi === "lock" ? clamp(flow.hashiSince / TICKS / HASHI_RULE.lock, 0, 1) : 0,
        strength: 1,
        relation: "foe",
      });
    if (flow.ladle !== "away")
      marks.add({
        area: { form: "disc", size: LADLE_RULE.size, wide: 0 },
        x: flow.ladleX,
        z: flow.ladleZ,
        face: 0,
        fill: flow.ladle === "aim" ? clamp(flow.ladleSince / TICKS / LADLE_RULE.aim, 0, 1) : 0,
        strength: 1,
        relation: this.#relation(scene, flow.ladleSide, -1),
      });
    if (!me || !aim || me.out > 0) return;
    const move = actionOf(me.hero, aim.slot, 0);
    const reach = move.aim === "spot" ? Math.min(move.reach, aim.reach) : 0;
    marks.add({
      area: move.area ?? { form: "lane", size: move.reach, wide: 0.6 },
      x: me.x + Math.cos(aim.face) * reach,
      z: me.z + Math.sin(aim.face) * reach,
      face: aim.face,
      fill: 0,
      strength: 1,
      relation: "own",
    });
  }

  #staging(scene: Scene): void {
    const { flow, heroes, arena } = scene;
    if (flow.ladle === "pour" && this.#time - this.#wakes > 0.16) {
      this.#wakes = this.#time;
      this.#splash(this.#play({ x: flow.ladleX, z: flow.ladleZ }, flow.ladleSide), 3.9, 9);
    }
    const prey = heroes.find((hero) => hero.id === flow.hashiPrey);
    if (flow.hashi === "lift" && prey) {
      const high = hoisted(flow);
      const play = this.#still({ x: flow.hashiX, z: flow.hashiZ }, rival(prey.side));
      this.#spectacle.tether(play, high);
      if (high > 4 && high < 30 && this.#time - this.#wakes > 0.05) {
        this.#wakes = this.#time;
        this.#workshop.fling("drop", 3, {
          ...play,
          y: high,
          from: 0.7,
          out: [0, 1.6],
          up: [-1, 2],
          size: [0.14, 0.34],
        });
      }
    }
    if (flow.phase !== "shime" || this.#time - this.#bubbles < 0.11) return;
    this.#bubbles = this.#time;
    this.#seed = (this.#seed + 1) % 97;
    const { x, z, r } = arena.boils[this.#seed % arena.boils.length]!;
    const turn = this.#seed * 2.4;
    const far = r * Math.sqrt((this.#seed * 0.618) % 1);
    const at = { x: x + Math.cos(turn) * far, z: z + Math.sin(turn) * far };
    this.#ripple({ ...at, size: 2.4, power: 0.5 });
    this.#workshop.fling("bubble", 1, {
      ...this.#still(at, WILD),
      out: [0, 0.5],
      up: [1.4, 3.4],
      size: [0.3, 0.66],
      rest: 0.16,
    });
  }

  draw(scene: Scene, clock: number, secs: number, aim: Aim | undefined): void {
    this.#time += secs;
    this.#stars = scene.heroes.map((hero) => hero.hero);
    for (const prop of this.#props) prop.begin();
    this.#marks.begin();
    for (const cue of scene.cues) this.#hear(cue, scene);
    this.#ailments.begin();
    if (scene.flow.phase !== "over") {
      this.#ranges(scene, clock, aim);
      this.#bodies(scene, secs);
      this.#lying(scene);
      this.#flying(scene);
      this.#staging(scene);
    }
    this.#running = this.#running.filter(({ effect, play, born }) => {
      const age = this.#time - born;
      if (age >= effect.secs) return false;
      effect.draw!({ ...play, age, step: secs, left: effect.secs - age });
      return true;
    });
    for (const prop of this.#props) prop.end();
    this.#marks.end();
    this.#bits.draw(this.#time);
  }
}
