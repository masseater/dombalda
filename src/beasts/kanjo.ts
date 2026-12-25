import { Euler, Quaternion, Vector3 } from "three/webgpu";
import {
  arch,
  Cars,
  Lash,
  level,
  reach,
  score,
  Settle,
  Spring,
  Swing,
  track,
} from "#/cast/index.ts";
import type { Heading, Limb, Rig } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { chase, clamp, ease, mix, TAU, wrapTurn } from "#/math.ts";
import { diceOf, lotsNear, nearestIn } from "#/rules/index.ts";
import { Coil, LONG } from "./kanjo/coil.ts";
import type { Haste } from "./kanjo/coil.ts";
import { Feast } from "./kanjo/feast.ts";
import { Folds } from "./kanjo/folds.ts";
import { flown, laid, lashed, looped, RESTING, WRECK, wrecked } from "./kanjo/lines.ts";
import { BEATS, CALM, DEEDS, SIDEWAYS } from "./kanjo/moves.ts";
import type { Deed, Posture } from "./kanjo/moves.ts";
import { FIRED, Show } from "./kanjo/show.ts";
import type { Motion, Mover } from "./motion.ts";
import { Playhead } from "./playhead.ts";
import type { Scene } from "./playhead.ts";
import { inward, outward } from "./space.ts";
import type { Stance } from "./stance.ts";

const TRAIN = ["n3", "n2", "n1", "b1", "b2", "b3", "t1", "t2", "t3"] as const;
const NECK = 3;
const STAND = 2.9;
const JAWS = { up: 0.1222, low: 0.2618 };
const FANG = 11.4;
const CRY = score("0:0 0.12:1:out 0.7:0.9 1.05:0");
const TIRED = score("0:0 0.86:0 1.25:1 2.5:0.85 3.2:0");
const DIMMED = score(
  "0:1 0.3:1 0.34:0.15 0.42:0.9 0.5:0.06 0.58:0.5 0.66:0.02 2.2:0.02 2.24:0.7 2.3:0.04 2.5:0.04 2.54:1",
);
const LOOP = score("0:-0.5 0.28:-1:out 0.7:1.2:in 2.25:13.6:even 2.65:14.8:out");
const HASTE = {
  rest: { quick: 6, lazy: 1.5 },
  wary: { quick: 10, lazy: 2.8 },
  fights: { quick: 14, lazy: 3.6 },
  thrown: { quick: 28, lazy: 9 },
} as const satisfies Record<string, Haste>;
const SIGNS: Record<Scene, number> = {
  calm: 0,
  attack0: 0,
  attack1: 0,
  attack2: 3,
  a: 1,
  b: 3,
  ult: 2,
  leap: 1,
  eat: 0,
  flung: 4,
  down: 4,
  held: 5,
  stun: 5,
  dead: 4,
};
const SIDES = [
  ["R", 1],
  ["L", -1],
] as const;
const SPINE = [
  ["fin1", "n3"],
  ["fin2", "n2"],
  ["fin3", "n2"],
  ["fin4", "n1"],
  ["fin5", "b1"],
  ["fin6", "b2"],
  ["fin7", "b3"],
  ["fin8", "t1"],
  ["fin9", "t2"],
] as const;

const bent = new Euler();
const spun = new Quaternion();
const heading = (yaw: number, pitch: number) =>
  new Vector3(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw));
const sizeAt = (s: number) => mix(1.1, 0.67, ease((s - 18) / 34));

interface Horn {
  hip: string;
  knee: string;
  bow: string;
  axis: Vector3;
}

interface Fin {
  name: string;
  axis: Vector3;
  lift: Spring;
}

interface Hand {
  limb: Limb;
  s: number;
  swing: Swing;
  goal: Vector3;
  wait: number;
}

class Kanjo implements Motion {
  readonly #rig: Rig;
  readonly #show: Show;
  readonly #cars: Cars;
  readonly #coil = new Coil();
  readonly #folds = new Folds();
  readonly #feast = new Feast();
  readonly #head = new Playhead(BEATS);
  readonly #ease = new Settle<Posture>(0.045, ["yaw", "roll"]);
  readonly #sway = new Swing(70, 0.42);
  readonly #wag = new Swing(26, 0.3);
  readonly #run = new Spring(46, 1);
  readonly #proud = new Spring(20, 0.7);
  readonly #keen = new Spring(34, 0.9);
  readonly #gaze = new Swing(150, 0.8);
  readonly #dial = new Spring(320, 0.5);
  readonly #post = new Spring(90, 0.26);
  readonly #antlers = [new Spring(210, 0.35), new Spring(170, 0.32)] as const;
  readonly #horns: readonly Horn[];
  readonly #fins: readonly Fin[];
  readonly #hands: readonly Hand[];
  readonly #hair: readonly Lash[];
  readonly #look = new Vector3();
  readonly #near = new Vector3();
  readonly #speed = new Vector3();
  readonly #lead: Heading = { at: new Vector3(), way: new Vector3(), roof: new Vector3() };
  readonly #dice = diceOf(7);
  #laid = false;
  #last: Stance | null = null;
  #scene: Scene = "calm";
  #secs = 0;
  #seen = 0;
  #behind = 0;
  #hand = 1;
  #face = 0;
  #turn = 0;
  #grip = 1;
  #twist = 1;
  #scan = 0;
  #cried = 9;
  #fired = 9;
  #sign = 0;

  constructor(rig: Rig, effects: Effects) {
    this.#rig = rig;
    this.#cars = new Cars(rig, "head", TRAIN, NECK);
    this.#show = new Show({
      rig,
      effects,
      cars: this.#cars,
      coil: this.#coil,
      head: this.#head,
      dice: this.#dice,
      neck: NECK,
    });
    this.#horns = SIDES.map(([side, s]) => {
      const lean = (s * 32 * Math.PI) / 180;
      const axis = new Vector3(0, -Math.sin(lean), Math.cos(lean));
      axis.applyAxisAngle(new Vector3(0, 0, 1), JAWS.up);
      return { hip: `hip${side}`, knee: `knee${side}`, bow: `bow${side}`, axis };
    });
    this.#fins = SPINE.map(([name, host]) => {
      const way = rig
        .mark(`${host}+`)
        .at.sub(rig.mark(`${host}-`).at)
        .normalize();
      const axis = way.cross(rig.mark(`${host}^`).at).normalize();
      return { name, axis, lift: new Spring(150, 0.36) };
    });
    this.#hands = SIDES.map(([side, s]) => ({
      limb: {
        upper: `arm${side}`,
        lower: `fore${side}`,
        end: `paw${side}`,
        bend: new Vector3(-0.77, -0.31, s * 0.56).normalize(),
      },
      s,
      swing: new Swing(90, 0.5),
      goal: new Vector3(),
      wait: 0.5,
    }));
    const lashing = { stiff: 130, damp: 0.24, slack: 0.86, heavy: 26 };
    const hanging = { stiff: 70, damp: 0.2, slack: 0.8, heavy: 40 };
    this.#hair = SIDES.flatMap(([side]) => [
      new Lash(rig, `wis${side}`, lashing),
      new Lash(rig, `mane${side}`, hanging),
      new Lash(rig, `lock${side}`, hanging),
    ]);
    rig.spread(95);
  }

  reset(): void {
    this.#laid = false;
    this.#ease.reset();
    this.#head.stop();
    this.#folds.clear();
    this.#feast.clear();
    this.#cried = this.#fired = 9;
    for (const lash of this.#hair) lash.reset();
  }

  flinch(face: number, power: number, at?: Vector3): void {
    const way = wrapTurn(face - this.#face);
    const [x, z] = [Math.cos(way), Math.sin(way)];
    const deep = power < 16 ? power * 0.06 : clamp(1.4 + power * 0.035, 1.9, 7.2);
    this.#twist *= -1;
    this.#folds.strike({ x, z, deep, twist: this.#twist, at: this.#struck(at) });
    this.#wag.kick(-z * deep * 9, deep * 7, 0);
    this.#sway.kick(x * deep * 3, deep * 1.4, z * deep * 3);
    this.#antlers.forEach((antler, i) => antler.kick((i ? -1.6 : -2.4) * deep));
    this.#fins.forEach(({ lift }, i) => lift.kick(deep * (i % 2 ? 2.2 : 3)));
  }

  swell(): void {
    this.#cried = 0;
  }

  gulp(mass: number): void {
    this.#feast.take(clamp(mass / 80, 0.25, 0.7), this.#head.scene === "eat" ? 0 : 0.13);
  }

  pose(stance: Stance, secs: number): void {
    this.#secs += secs;
    this.#cried += secs;
    this.#fired += secs;
    this.#head.play(stance, secs);
    if (this.#head.scene === "ult" && this.#head.hits(FIRED)) this.#fired = 0;
    this.#watched(stance, secs);
    if (!this.#laid) this.#settle(stance);
    this.#moved(stance, secs);
    this.#folds.step(secs);
    this.#feast.step(secs);
    const speed = Math.hypot(stance.vx, stance.vz) / stance.size;
    const posture = this.#posture(stance, speed, secs);
    this.#follow(stance, posture, speed, secs);
    this.#couple(stance, posture, speed, secs);
    this.#mouth(posture, secs);
    this.#crest(posture, speed, secs);
    this.#paws(stance, posture, speed, secs);
    this.#beard(stance, speed, secs);
    const angry = this.#proud.value * 0.5 + posture.bristle * 0.7;
    this.#show.play(stance, { speed, angry, horn: posture.horn }, secs);
    this.#lamps(stance);
    this.#last = stance;
  }

  #watched({ eye, x, z, face }: Stance, secs: number): void {
    const turn = wrapTurn(Math.atan2(eye.z - z, eye.x - x) - face);
    const seen = clamp(Math.sin(turn) * 6, -1, 1);
    const behind = ease((Math.abs(turn) - 1.8) / 0.9);
    this.#seen = this.#laid ? chase(this.#seen, seen, 4, secs) : seen;
    this.#behind = this.#laid ? chase(this.#behind, behind, 5, secs) : behind;
    if (this.#head.scene === this.#scene) return;
    this.#scene = this.#head.scene;
    this.#hand = this.#seen < 0 ? -1 : 1;
  }

  #struck(at?: Vector3): number {
    const { pivots, longs } = this.#cars;
    if (!at || !this.#last) return longs[0]! + longs[1]!;
    const spot = inward(this.#last, at, new Vector3());
    let [best, least, along] = [0, Infinity, 0];
    for (let n = 1; n <= NECK + 1; n++) {
      along += longs[n - 1]!;
      const far = pivots[n]!.distanceTo(spot);
      if (far >= least) continue;
      [best, least] = [along, far];
    }
    return best;
  }

  #settle(stance: Stance): void {
    this.#laid = true;
    this.#coil.settle(stance, laid(RESTING));
    this.#speed.set(0, 0, 0);
    this.#face = stance.face;
    this.#grip = 1;
  }

  #moved(stance: Stance, secs: number): void {
    const { face, vx, vz, size } = stance;
    const loose = this.#head.scene === "flung" || this.#head.scene === "held";
    this.#coil.moved(stance, loose);
    if (secs <= 0) return;
    const { x, z } = this.#speed;
    const [dx, dz] = [vx / size - x, vz / size - z];
    this.#speed.set(vx / size, 0, vz / size);
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const hush = this.#head.scene === "calm" || loose ? 1 : 0.25;
    const [ahead, side] = [(dx * c + dz * s) * hush, (dz * c - dx * s) * hush];
    this.#sway.kick(clamp(-ahead * 0.62, -46, 46), 0, clamp(-side * 0.62, -46, 46));
    const gone = wrapTurn(face - this.#face);
    this.#face = face;
    this.#turn = chase(this.#turn, clamp(gone / secs, -9, 9), 14, secs);
    this.#wag.kick(-gone * 26, 0, 0);
  }

  #posture(stance: Stance, speed: number, secs: number): Posture {
    const { full, parts, prey } = stance;
    const scene = this.#head.scene;
    const pose: Posture = { ...CALM };
    const run = this.#run.to(clamp(speed / 40, 0, 1.15), secs);
    const proud = this.#proud.to(full >= 0.75 ? 1 : 0, secs);
    const close = prey && Math.hypot(prey.x - stance.x, prey.z - stance.z) < 80 * stance.size;
    const keen = this.#keen.to(close ? 1 : 0, secs);
    const going = Math.min(1, run * 1.2);
    const prowl = keen * (1 - going);
    const short = 1 - parts / 10;
    const t = this.#secs;
    const breath = Math.sin(t * 1.9);
    const beat = this.#coil.phase;
    pose.x = mix(3.4 + 0.5 * Math.sin(t * 0.8), 6, run) + prowl * (1.2 + 0.9 * Math.sin(t * 1.7));
    pose.y = mix(21 - short * 1.2, 19.8 - short, run) + breath * 0.35 + proud * 1.2 + keen * 1.2;
    pose.y += going * 0.8 * Math.sin(beat * 2);
    pose.z = 1.2 * Math.sin(t * 0.63) * (1 - going) * (1 - keen) + prowl * 2.4 * Math.sin(t * 2.3);
    pose.z -= going * 1.6 * Math.sin(beat + 0.6);
    pose.z += clamp(this.#turn * speed * 0.02, -5, 5);
    pose.pitch = -0.05 - run * 0.05 - keen * 0.05 + breath * 0.02;
    pose.pitch += going * 0.05 * Math.cos(beat * 2);
    pose.yaw = going * (0.14 * Math.cos(beat + 0.6) + 0.2 * Math.sin(beat * 0.5));
    pose.yaw -= prowl * 0.14 * Math.sin(t * 2.3);
    pose.roll = going * 0.13 * Math.cos(beat) + clamp(this.#turn * speed * 0.0026, -0.4, 0.4);
    pose.up = 0.12 + 0.05 * breath + run * 0.02 + proud * 0.07 + keen * 0.22;
    pose.low = 0.16 + 0.05 * breath - run * 0.06 + proud * 0.08 + keen * 0.24;
    pose.horn = mix(0.62, 0.4, run) + proud * 0.38 + keen * 0.25;
    pose.bristle = Math.max(proud * 0.8, run * 0.4, keen * 0.7) + 0.06 * breath;
    pose.lead = mix(7.5, 10, run);
    pose.nod = run * 0.1;
    pose.rise = mix(0.8, 0.62, run);
    if (scene === "calm") this.#calms(stance, pose, { run, keen }, secs);
    if (scene === "stun") this.#dazed(pose);
    else if (scene === "flung") this.#tumbles(stance, pose);
    else if (scene === "held") this.#struggles(pose);
    else if (scene !== "calm") this.#acts(stance, pose, scene);
    const tired = track(this.#fired, TIRED);
    pose.y -= tired * 3.6;
    pose.pitch -= tired * 0.26;
    pose.low += tired * 0.22;
    pose.horn = mix(pose.horn, 0.12, tired);
    pose.bristle = mix(pose.bristle, 0, tired);
    return this.#ease.into(pose, scene, secs, scene === "calm" ? 0.09 : 0.035);
  }

  #calms(
    stance: Stance,
    pose: Posture,
    { run, keen }: { run: number; keen: number },
    secs: number,
  ): void {
    this.#scans(stance, pose, 1 - run * 0.7, secs);
    const beside = mix(0.38, 0.5, keen) * mix(1, 0.8, run);
    const shown = this.#seen * mix(beside, mix(1.05, 0.46, run), this.#behind);
    pose.yaw += shown;
    pose.z -= shown * 7;
    pose.roll += shown * 0.12;
    const cry = track(this.#cried, CRY);
    pose.y += cry * 2.6;
    pose.pitch += cry * 0.5;
    pose.up += cry * 0.5;
    pose.low += cry * 0.45;
    pose.horn += cry * 0.3;
    pose.bristle = Math.max(pose.bristle, cry);
  }

  #acts(stance: Stance, pose: Posture, scene: Deed): void {
    const { at } = this.#head;
    const moves = DEEDS[scene];
    const grip = track(at, moves.get("grip")!);
    const sided = scene !== "down" && scene !== "dead";
    for (const [key, keys] of moves) {
      const goal = track(at, keys) * (sided && SIDEWAYS.has(key) ? this.#hand : 1);
      pose[key] = mix(pose[key], goal, grip);
    }
    const cheek = pose.cheek * this.#behind * this.#hand;
    pose.yaw += cheek;
    pose.z -= cheek * 7;
    if (scene === "b") this.#chases(stance, pose, grip);
    if (pose.hit > 0) this.#bites(stance, pose);
  }

  #bites(stance: Stance, pose: Posture): void {
    const eats = this.#head.scene === "eat";
    const prey = eats ? this.#table(stance) : this.#aimed(stance);
    const yaw = Math.atan2(prey.z, prey.x);
    const far = Math.hypot(prey.x, prey.z) - (eats ? -1.5 : 4.5);
    const pivot = heading(yaw + pose.yaw, pose.pitch).multiplyScalar(-FANG);
    pivot.add(this.#look2.set(Math.cos(yaw) * far, prey.y, Math.sin(yaw) * far));
    pose.x = mix(pose.x, clamp(pivot.x, -3, 17), pose.hit);
    pose.y = mix(pose.y, clamp(pivot.y, 9, 26), pose.hit);
    pose.z = mix(pose.z, pivot.z, pose.hit);
    pose.yaw += yaw * pose.hit;
  }

  readonly #look2 = new Vector3();

  #aimed(stance: Stance): Vector3 {
    const { prey } = stance;
    if (!prey) return this.#near.set(24, 14, 0);
    const at = inward(stance, prey, this.#near);
    if (at.x < 4 || Math.hypot(at.x, at.z) > 44) at.set(24, 14, 0);
    at.y *= 1.1;
    return at;
  }

  #table(stance: Stance): Vector3 {
    const { aimX, aimZ, size } = stance;
    const lot = lotsNear(aimX, aimZ, 4).find((each) => nearestIn(each, aimX, aimZ).far < 1);
    const at = inward(stance, this.#near.set(aimX, 0, aimZ), this.#near);
    at.y = clamp(((lot?.h ?? 20) * 0.85) / size, 6, 16);
    return at;
  }

  #chases({ size }: Stance, pose: Posture, grip: number): void {
    const { radius, turn } = this.#ringed(size);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    pose.x = mix(pose.x, c * radius, grip);
    pose.z = mix(pose.z, s * radius, grip);
    pose.yaw = wrapTurn(turn + Math.PI / 2 + 0.16) * (grip > 0.02 ? 1 : 0);
    pose.pitch = mix(pose.pitch, -0.16, grip);
    pose.roll = mix(pose.roll, 0.34, grip);
  }

  #ringed(size: number): { radius: number; turn: number } {
    return { radius: clamp(24 / size, 11.5, 15), turn: track(this.#head.at, LOOP) };
  }

  #scans(stance: Stance, pose: Posture, free: number, secs: number): void {
    this.#scan -= secs;
    if (this.#scan <= 0) {
      this.#scan = 0.7 + this.#dice.next() * 1.9;
      this.#look.set(
        (this.#dice.next() - 0.5) * 1.1,
        (this.#dice.next() - 0.55) * 0.5,
        (this.#dice.next() - 0.5) * 0.5,
      );
    }
    const goal = this.#near.copy(this.#look).multiplyScalar(free);
    const { prey } = stance;
    if (prey && this.#keen.value > 0.5) {
      const at = inward(stance, prey, this.#near);
      const yaw = Math.atan2(at.z, Math.max(3, at.x));
      goal.set(clamp(yaw, -0.9, 0.9) * 0.9, clamp((at.y - pose.y) / 34, -0.3, 0.2), 0);
    }
    const { x, y, z } = this.#gaze.to(goal.x, goal.y, goal.z, secs);
    const lead = clamp(this.#turn * 0.14, -1, 1);
    pose.yaw += x + lead;
    pose.pitch += y;
    pose.roll += z + lead * 0.2;
    pose.z += (x + lead) * 4.5;
    pose.x -= Math.abs(x + lead) * 1.5;
    pose.y += y * 4;
  }

  #dazed(pose: Posture): void {
    const at = this.#head.at;
    const dip = ease(at * 9);
    pose.x += dip * 2 * Math.cos(at * 12);
    pose.z += dip * 4 * Math.sin(at * 12);
    pose.y -= dip * 5;
    pose.yaw += dip * 0.5 * Math.cos(at * 12);
    pose.roll += dip * 0.5 * Math.sin(at * 12);
    pose.pitch -= dip * 0.3;
    pose.up = mix(pose.up, 0.3, dip);
    pose.low = mix(pose.low, 0.55, dip);
    pose.horn = mix(pose.horn, 0.2, dip);
  }

  #tumbles(stance: Stance, pose: Posture): void {
    const at = this.#head.at;
    const way = this.#flying(stance);
    const [c, s] = [Math.cos(way), Math.sin(way)];
    const go = ease(at * 14);
    pose.x = mix(pose.x, -c * 9 + 1.5 * Math.sin(at * 11), go);
    pose.z = mix(pose.z, -s * 9 + 2 * Math.cos(at * 9), go);
    pose.y = mix(pose.y, 16 + 1.5 * Math.sin(at * 10 + 1), go);
    pose.yaw += go * (0.4 * Math.sin(at * 9) + this.#hand * this.#behind);
    pose.pitch = mix(pose.pitch, 0.5 * c + 0.4 * Math.cos(at * 10), go);
    pose.roll += go * 0.7 * Math.sin(at * 8 + 0.6) * this.#twist;
    pose.up = mix(pose.up, 0.7, go);
    pose.low = mix(pose.low, 0.8, go);
    pose.horn = mix(pose.horn, 0.1, go);
    pose.thrust = 0.8 * Math.sin(at * 17);
    pose.rise = mix(pose.rise, 0.9, go);
  }

  #flying({ vx, vz, face }: Stance): number {
    return Math.hypot(vx, vz) > 4 ? Math.atan2(vz, vx) - face : Math.PI;
  }

  #struggles(pose: Posture): void {
    const at = this.#secs;
    const go = ease(this.#head.at * 8);
    pose.x = mix(pose.x, 3 + 2.5 * Math.sin(at * 13), go);
    pose.y = mix(pose.y, 16 + 1.6 * Math.sin(at * 17), go);
    pose.z = mix(pose.z, 5 * Math.sin(at * 11), go);
    pose.yaw += go * 0.7 * Math.sin(at * 11 + 1);
    pose.pitch += go * (0.35 + 0.3 * Math.sin(at * 15));
    pose.roll += go * 0.5 * Math.sin(at * 9);
    pose.up = mix(pose.up, 0.55 + 0.3 * Math.sin(at * 21), go);
    pose.low = mix(pose.low, 0.6 + 0.35 * Math.sin(at * 21), go);
    pose.horn = 0.3 + 0.7 * Math.abs(Math.sin(at * 9));
    pose.thrust = Math.sin(at * 23);
  }

  #follow(stance: Stance, pose: Posture, speed: number, secs: number): void {
    const coil = this.#coil;
    const { scene } = this.#head;
    if (pose.coil > 0.001) {
      const share = pose.coil >= 0.999 ? 1 : 1 - (1 - pose.coil) ** (secs * 60 + 0.001);
      coil.bend(stance, this.#shaped(stance), share, secs);
      this.#grip = 1;
      return;
    }
    if (secs <= 0) return;
    const calm = scene === "calm" && speed < (this.#grip > 0.5 ? 20 : 11);
    const stays = scene === "calm" ? calm : scene !== "a" && scene !== "leap";
    this.#grip = chase(this.#grip, stays ? 1 : 0, stays ? 9 : 14, secs);
    if (this.#grip < 0.5) {
      const pull = { speed, lead: pose.lead, weaves: scene === "calm" };
      for (const n of coil.tow(stance, pull, secs)) if (n % 7 === 0) this.#show.slam(stance, n);
    }
    if (this.#grip < 0.02) return;
    coil.gather(stance, this.#shaped(stance), this.#haste(scene), this.#grip, secs);
  }

  #haste(scene: Scene): Haste {
    if (scene === "flung" || scene === "held") return HASTE.thrown;
    if (scene !== "calm") return HASTE.fights;
    return this.#keen.value > 0.5 ? HASTE.wary : HASTE.rest;
  }

  #shaped(stance: Stance): Vector3[] {
    const { scene, at } = this.#head;
    const { size, lift } = stance;
    if (scene === "dead") return wrecked();
    if (scene === "attack2") return lashed(at, this.#hand);
    if (scene === "flung" || scene === "held") return flown(this.#flying(stance), -lift / size);
    if (scene === "b") {
      const { radius, turn } = this.#ringed(size);
      return looped(radius, turn);
    }
    return laid(RESTING);
  }

  #couple(stance: Stance, pose: Posture, speed: number, secs: number): void {
    const [cars, coil] = [this.#cars, this.#coil];
    const { size, face } = stance;
    const calm = this.#head.scene === "calm" || this.#head.scene === "stun" ? 1 : 0.5;
    const sway = this.#sway.to(0, 0, 0, secs);
    const wag = this.#wag.to(0, 0, 0, secs);
    const loll = this.#folds.loll;
    const lead = this.#lead;
    const yaw = pose.yaw + loll.yaw;
    const pitch = pose.pitch + loll.pitch;
    lead.at.set(pose.x, pose.y, pose.z).addScaledVector(sway, calm);
    const root = inward(stance, coil.trail.front, new Vector3());
    const foot = {
      at: root.clone().setY(root.y + STAND * sizeAt(0)),
      way: heading(coil.way + coil.slew - face, pose.rise),
    };
    const back = Math.atan2(lead.at.z - root.z, lead.at.x - root.x);
    const far = Math.hypot(lead.at.x - root.x, lead.at.z - root.z);
    const side = wrapTurn(back - yaw) * clamp(far / 12, 0, 1) * 0.45;
    const top = {
      at: lead.at,
      way: heading(yaw + clamp(side, -0.9, 0.9) + pose.veer, pitch * 0.6 + 0.34 + pose.nod),
    };
    const neck = arch(top, foot, cars.longs.slice(0, NECK));
    for (const at of neck.slice(1)) at.y = Math.max(STAND * 0.95, at.y);
    const line = [...neck, ...this.#body(stance, root, wag)];
    this.#folds.bend(line, STAND * 0.95);
    cars.couple(line);
    lead.at.copy(line[0]!);
    lead.at.y = Math.max(3.4, lead.at.y);
    lead.way.copy(heading(yaw, pitch));
    lead.roof
      .copy(heading(yaw, pitch + Math.PI / 2))
      .applyAxisAngle(lead.way, pose.roll + loll.roll);
    cars.lay(lead, this.#rolls(speed / Math.max(size, 0.1)));
    TRAIN.forEach((name, n) => {
      this.#rig.bones[name]!.scale.setScalar(1 + 0.24 * this.#feast.swell(n + 1));
    });
  }

  #body(stance: Stance, root: Vector3, wag: Vector3): Vector3[] {
    const line: Vector3[] = [];
    const dead = this.#head.scene === "dead" ? ease(this.#head.at * 1.4) : 0;
    const high = mix(1.5, 8, this.#grip);
    let [before, s] = [root, 0];
    for (const point of this.#coil.trail.points) {
      const at = inward(stance, point, new Vector3());
      s += Math.hypot(at.x - before.x, at.z - before.z);
      const share = clamp((s - 24) / (LONG - 24), 0, 1.2);
      const tail = share * share * (1 - dead);
      const [nx, nz] = [before.z - at.z, at.x - before.x];
      const long = Math.hypot(nx, nz) || 1;
      before = at.clone();
      at.y += STAND * mix(sizeAt(s), 0.68, dead) + tail * (high + clamp(wag.y, -4, 6));
      at.x += (nx / long) * clamp(wag.x, -7, 7) * tail;
      at.z += (nz / long) * clamp(wag.x, -7, 7) * tail;
      line.push(at);
    }
    return line;
  }

  #rolls(speed: number): number[] {
    const { ways } = this.#cars;
    const yawOf = (n: number) => Math.atan2(ways[n]!.z, ways[n]!.x);
    const quick = clamp(speed / 40, 0, 1.6) + (this.#head.scene === "b" ? 1 : 0);
    return ways.map((_, n) => {
      if (n < NECK) return 0;
      const bend = wrapTurn(yawOf(n - 1) - yawOf(Math.min(ways.length - 1, n + 1)));
      const bank = clamp(bend * quick * 0.42, -0.5, 0.5);
      if (this.#head.scene === "dead") {
        const slam = ease((this.#head.at - 0.3 - (n - NECK) * 0.09) * 2.6);
        return mix(bank, WRECK[n - NECK]![2], slam);
      }
      if (this.#head.scene === "down") return bank + 1.25 * (1 - ease((this.#head.at - 0.36) * 4));
      if (this.#head.scene === "flung") return bank + 0.9 * Math.sin(this.#head.at * 9 - n * 0.8);
      return bank;
    });
  }

  #mouth(pose: Posture, secs: number): void {
    const { bones } = this.#rig;
    const gape = this.#folds.loll.gape;
    const snap = this.#feast.snap;
    bones.up!.rotation.z = Math.min(1.1, pose.up + gape * 0.8 + snap * 0.4) - JAWS.up;
    bones.low!.rotation.z = JAWS.low - Math.min(1.1, pose.low + gape + snap * 0.55);
    bones.meal!.scale.setScalar(Math.max(0.001, pose.meal));
    const sign = SIGNS[this.#head.scene];
    if (sign !== this.#sign % 6) this.#sign += (sign - (this.#sign % 6) + 6) % 6;
    const turned = this.#dial.to(this.#sign, secs) * (TAU / 6);
    bones.drum!.rotation.z = -turned;
    bones.tag!.rotation.z = turned;
  }

  #crest(pose: Posture, speed: number, secs: number): void {
    const { bones } = this.#rig;
    const pitch = Math.asin(clamp(this.#cars.ways[0]!.y, -1, 1));
    bones.crown!.rotation.z = this.#post.to(clamp(0.59 - pitch, -0.6, 1.1), secs);
    this.#horns.forEach(({ hip, knee, bow, axis }, i) => {
      const sag = clamp(speed * 0.003, 0, 0.2);
      const up = clamp(this.#antlers[i]!.to(pose.horn - sag, secs), 0, 1.25);
      const fold = 1 - up;
      bones[hip]!.quaternion.setFromAxisAngle(axis, -0.56 * fold);
      bones[knee]!.quaternion.setFromAxisAngle(axis, 1.12 * fold);
      bones[bow]!.quaternion.setFromAxisAngle(axis, -0.56 * fold);
    });
    this.#fins.forEach(({ name, axis, lift }, i) => {
      const wave = 0.07 * Math.sin(this.#secs * 2.2 - i * 0.7);
      const up = lift.to(pose.bristle, secs) + wave;
      bones[name]!.quaternion.setFromAxisAngle(axis, -clamp(up, -0.15, 1.3) * 0.34);
    });
  }

  #paws(stance: Stance, pose: Posture, speed: number, secs: number): void {
    const rig = this.#rig;
    const run = Math.min(1, this.#run.value * 1.2);
    this.#hands.forEach((hand, i) => {
      const { limb, s, swing } = hand;
      hand.wait -= secs;
      if (hand.wait <= 0) {
        hand.wait = 0.5 + this.#dice.next() * 1.8;
        hand.goal.set(
          this.#dice.next() * 1.6 - 0.8,
          this.#dice.next() * 1.6 - 0.8,
          this.#dice.next() - 0.5,
        );
      }
      const shoulder = rig.place(limb.upper).at;
      const idle = this.#head.scene === "calm" ? 1 - run : 0.2;
      const { x, y, z } = swing.to(
        hand.goal.x * idle,
        hand.goal.y * idle,
        hand.goal.z * idle,
        secs,
      );
      const goal = new Vector3(3 + x, -3.5 + y, s * (2.2 + z)).add(shoulder);
      const beat = (this.#coil.ran / 15) * TAU + i * Math.PI;
      const trot = this.#near.set(
        shoulder.x + 1.5 + 5.2 * Math.cos(beat),
        1.5 + 3.4 * Math.max(0, Math.sin(beat)),
        shoulder.z + s * 2.6,
      );
      if (this.#head.scene === "calm") goal.lerp(trot, run * clamp((13 - shoulder.y) / 4, 0, 1));
      goal.x += pose.thrust * (pose.thrust > 0 ? 4 : 2.6);
      goal.y += Math.abs(pose.thrust) * (pose.thrust > 0 ? 1 : 0.8);
      const plant = this.#near.set(shoulder.x + 3.4, 1.3, shoulder.z + s * 4.6);
      goal.lerp(plant, pose.plant * clamp((15 - shoulder.y) / 4, 0, 1));
      goal.y = Math.max(1.2, goal.y);
      reach(rig, limb, goal, new Vector3(-0.7, 0.1, s * 0.7));
      const down = clamp((3.4 - goal.y) / 2, 0, 1);
      const nod = mix(-0.35 - pose.thrust * 0.2, 0.05, down);
      level(rig, limb.end, spun.setFromEuler(bent.set(0, -s * 0.12, nod, "YZX")).clone());
      const claw = rig.bones[limb.end.replace("paw", "claw")]!;
      claw.rotation.z = mix(0.18 * Math.sin(this.#secs * 2 + i) - 0.2, 0.3, down) - speed * 0.001;
    });
    if (pose.plant > 0.5 && this.#head.hits(this.#head.scene === "ult" ? 0.64 : 0.74))
      for (const { limb } of this.#hands) this.#show.stamp(stance, rig.place(limb.end).at, 5);
  }

  #beard(stance: Stance, speed: number, secs: number): void {
    const wind = clamp(speed / 40, 0, 1.2);
    for (const lash of this.#hair)
      lash.swing(
        (at, into) => outward(stance, at, into),
        (at, into) => inward(stance, at, into),
        stance.size,
        secs,
        (share, into) =>
          into.set(
            -wind * share * 3,
            Math.sin(this.#secs * 3.1 - share * 3) * share * (0.8 + wind),
            Math.sin(this.#secs * 2.3 - share * 2.4) * share * (0.6 + wind),
          ),
      );
  }

  #lamps({ fallen, full }: Stance): void {
    const { scene, at } = this.#head;
    const dead = scene === "dead";
    const gutter = Math.sin(fallen * 53) + Math.sin(fallen * 31) > fallen * 2.2 - 0.6 ? 1 : 0.05;
    const out = dead ? ease(fallen * 1.1 - 0.2) * 0.96 : 0;
    const power = track(this.#fired, DIMMED);
    const charge = scene === "ult" && at < FIRED ? at / FIRED : 0;
    const cry = track(this.#cried, CRY);
    const { bright } = this.#rig.coat;
    bright.value = power * (1 + charge * 1.6 + cry * 0.5);
    if (scene === "stun") bright.value = Math.sin(this.#secs * 47) > 0 ? 1 : 0.2;
    if (dead) bright.value = fallen > 1.3 ? 0 : gutter;
    const cars = ["head", ...TRAIN];
    cars.forEach((name, car) => {
      const share = (1 - this.#folds.dark(car)) * (1 - out) * power;
      const filled = ease(charge * 1.9 - (1 - car / cars.length) * 0.9);
      this.#rig.shine(name, share, this.#feast.glow(car) * 1.5 + cry * 1.2 + filled * 3);
    });
    const { bones } = this.#rig;
    const warns = scene === "a" || scene === "ult" || full >= 0.75;
    const beat = Math.sin(this.#secs * 7.5) > 0;
    SIDES.forEach(([side, s]) => {
      const lit = warns && !dead && beat === s > 0;
      bones[`wink${side}`]!.scale.setScalar(lit ? 1 : 0.001);
    });
  }
}

export const kanjo: Mover = (rig, effects) => new Kanjo(rig, effects);
