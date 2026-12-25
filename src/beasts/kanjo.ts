import { Euler, Quaternion, Vector3 } from "three/webgpu";
import {
  arch,
  Cars,
  Lash,
  level,
  reach,
  scores,
  Settle,
  Spring,
  Swing,
  track,
  Trail,
} from "#/cast/index.ts";
import type { Heading, Key, Limb, Rig } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { chase, clamp, ease, mix, TAU, turnToward, wrapTurn } from "#/math.ts";
import type { Motion, Mover } from "./motion.ts";
import { Playhead } from "./playhead.ts";
import type { Scene } from "./playhead.ts";
import { inward, outward } from "./space.ts";
import type { Stance } from "./stance.ts";

const CALM = {
  grip: 0,
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
  veer: 0,
  nod: 0,
  rise: 0,
  up: 0,
  low: 0,
  horn: 0,
  bristle: 0,
  lead: 0,
  thrust: 0,
  plant: 0,
  hit: 0,
  coil: 0,
};
type Posture = typeof CALM;
type Moves = Partial<Record<keyof Posture, string>>;

const BITE: Moves = {
  grip: "0:0 0.05:1 0.3:1 0.46:0",
  x: "0:0 0.075:-6:out 0.26:3 0.42:1",
  y: "0:21 0.075:25.5:out 0.26:20 0.42:19",
  hit: "0:0 0.075:0 0.18:1:in 0.25:1.05 0.42:0",
  pitch: "0:0 0.075:0.6:out 0.18:-0.6:in 0.25:-0.72 0.42:-0.1",
  yaw: "0:0 0.19:0 0.24:0.2 0.3:-0.14 0.42:0",
  roll: "0:0 0.075:0.16 0.18:-0.1 0.24:0.4 0.31:-0.26 0.42:0",
  up: "0:0.1 0.075:0.66:out 0.15:0.74 0.185:0.02:in 0.42:0.1",
  low: "0:0.15 0.075:0.7:out 0.15:0.78 0.185:0.02:in 0.42:0.15",
  horn: "0:0.5 0.08:1 0.42:0.7",
  bristle: "0:0 0.08:1 0.42:0.3",
  thrust: "0:0 0.075:-0.7 0.18:1:in 0.42:0",
  lead: "0:8 0.08:5 0.2:8",
  rise: "0:0.5 0.42:0.4",
};

const SWEEP: Moves = {
  grip: "0:0 0.05:1 0.32:1 0.5:0",
  x: "0:0 0.08:-3:out 0.2:6:in 0.27:4:out 0.42:2",
  y: "0:18 0.08:19.5:out 0.2:14.5:in 0.28:13.5 0.42:17",
  z: "0:0 0.08:-11:out 0.2:-1:in 0.28:11:out 0.42:4",
  yaw: "0:0 0.08:-1.3:out 0.2:0.05:in 0.28:1.45:out 0.42:0.4",
  veer: "0:0 0.08:0.5 0.2:0.2 0.28:-0.6 0.42:0",
  roll: "0:0 0.08:-0.4 0.2:0.45 0.28:0.55 0.42:0",
  pitch: "0:0 0.08:0.16 0.2:-0.16 0.28:-0.1 0.42:0",
  up: "0:0.1 0.08:0.5:out 0.2:0.6 0.27:0.16 0.42:0.1",
  low: "0:0.15 0.08:0.5:out 0.2:0.64 0.27:0.2 0.42:0.15",
  horn: "0:0.5 0.08:0.9 0.42:0.6",
  bristle: "0:0 0.08:1 0.42:0.3",
  thrust: "0:0 0.08:0.4 0.2:-0.6 0.42:0",
  lead: "0:8 0.2:6 0.42:8",
  rise: "0:0.4 0.42:0.4",
};

const WHIP: Moves = {
  grip: "0:0 0.07:1 0.5:1 0.68:0",
  x: "0:0 0.1:-2:out 0.3:4:in 0.45:3 0.66:1",
  y: "0:19 0.12:16.5:out 0.3:19 0.46:20 0.66:20",
  z: "0:0 0.12:4:out 0.3:-6:in 0.5:-2 0.66:0",
  yaw: "0:0 0.12:0.55 0.3:-0.5 0.66:0",
  roll: "0:0 0.12:0.3 0.3:-0.4 0.66:0",
  pitch: "0:0 0.12:-0.24 0.3:-0.2 0.66:0",
  up: "0:0.1 0.2:0.4 0.3:0.55 0.5:0.2 0.66:0.1",
  low: "0:0.15 0.2:0.45 0.3:0.62 0.5:0.2 0.66:0.15",
  horn: "0:0.5 0.1:0.15 0.4:0.9 0.66:0.6",
  bristle: "0:0 0.1:1 0.5:1 0.66:0.3",
  thrust: "0:0 0.12:0.4 0.66:0",
  plant: "0:0 0.1:1 0.45:1 0.62:0",
  lead: "0:8 0.1:2 0.5:2 0.66:8",
  rise: "0:0.4 0.66:0.4",
  coil: "0:0 0.1:1 0.62:1 0.66:0",
};

const RUSH: Moves = {
  grip: "0:0 0.07:1 0.98:1 1.14:0",
  x: "0:0 0.14:-6:out 0.25:-7 0.34:14:in 0.84:14.5 0.95:3:out 1.12:2",
  y: "0:16 0.13:15:out 0.25:14.5 0.34:7.6:in 0.84:7.4 0.94:17:out 1.12:20",
  pitch: "0:0 0.13:-0.16 0.25:-0.2 0.34:0:in 0.84:0 0.93:0.42:out 1.12:0",
  up: "0:0.1 0.12:0.4:out 0.24:0.44 0.31:0:in 0.86:0 0.93:0.66:out 1.12:0.1",
  low: "0:0.15 0.12:0.4:out 0.24:0.44 0.31:0:in 0.86:0 0.93:0.66:out 1.12:0.15",
  horn: "0:0.5 0.16:1 0.25:1 0.33:0:in 0.86:0 0.94:1 1.12:0.6",
  bristle: "0:0 0.16:1 0.25:1 0.33:0 0.86:0 0.94:1 1.12:0.3",
  thrust: "0:0 0.13:-0.5 0.33:-1 0.86:-1 0.93:1 1.12:0",
  lead: "0:8 0.16:2.5 0.26:2.5 0.4:14 0.84:14 0.95:6 1.12:8",
  rise: "0:0.4 0.25:0.5 0.36:0.05 0.84:0.05 0.95:0.4",
  nod: "0:0 0.3:0 0.36:-0.3 0.84:-0.3 0.95:0",
};

const LOOP: Moves = {
  grip: "0:0 0.1:0.6 0.22:1 1.86:1 2.02:0.6 2.3:0",
  up: "0:0.1 0.2:0.75 1.8:0.7 2:0.1",
  low: "0:0.15 0.2:0.4 1.8:0.36 2:0.15",
  horn: "0:0.5 0.2:0.35 1.8:0.35 2.1:0.6",
  bristle: "0:0 0.2:1 1.9:1 2.2:0.3",
  thrust: "0:0 0.2:-1 1.9:-1 2.2:0",
  lead: "0:8 2.3:8",
  rise: "0:0.3 0.2:0 1.9:0 2.1:0.4",
  coil: "0:0 0.2:1 2.0:1 2.1:0",
};

const EXPRESS: Moves = {
  grip: "0:0 0.1:1 1.6:1 2.02:0",
  x: "0:0 0.3:-5:out 0.53:-6.5 0.62:9:in 0.72:10 0.84:6.5:out 1.45:7.5 1.56:3:out 2.02:2",
  y: "0:18 0.3:23:out 0.53:24 0.62:18.5:in 0.72:17 0.84:18.6:out 1.45:18 1.58:20 2.02:20",
  pitch: "0:0 0.3:0.6:out 0.53:0.7 0.62:-0.3:in 0.72:-0.46 0.86:-0.36 1.45:-0.38 1.56:0.26 2.02:0",
  up: "0:0.1 0.3:0.6:out 0.53:0.95 0.62:0.9 0.72:1.05:out 1.45:1 1.56:0.4 1.8:0.1",
  low: "0:0.15 0.3:0.6:out 0.53:0.85 0.62:0.5 0.72:0.58:out 1.45:0.54 1.56:0.4 1.8:0.15",
  horn: "0:0.5 0.2:1 1.6:1 2.02:0.6",
  bristle: "0:0 0.2:1 1.6:1 2.02:0.3",
  thrust: "0:0 0.3:0.8 0.55:0.9 0.62:0 1.6:0 2.02:0",
  plant: "0:0 0.5:0 0.62:1:in 1.5:1 1.8:0",
  lead: "0:8 0.5:3 0.62:3.5 0.8:9 1.45:11 2:8",
  rise: "0:0.4 0.5:0.8 0.62:0.4 2:0.4",
};

const POUNCE: Moves = {
  grip: "0:0 0.05:1 0.78:1 0.96:0",
  x: "0:0 0.09:-5:out 0.2:12:in 0.6:12 0.74:7 0.9:3",
  y: "0:16 0.09:9:out 0.2:15 0.44:14 0.64:11 0.74:6:in 0.9:13",
  pitch: "0:0 0.09:-0.2 0.2:0.6:out 0.42:0 0.64:-0.5 0.74:-0.2 0.9:0",
  up: "0:0.1 0.2:0.4 0.6:0.6 0.75:0.05:in 0.9:0.2",
  low: "0:0.15 0.2:0.4 0.6:0.66 0.75:0.05:in 0.9:0.25",
  horn: "0:0.5 0.2:0.2 0.6:0.4 0.78:1 0.9:0.6",
  bristle: "0:0 0.2:0.2 0.74:1 0.9:0.4",
  thrust: "0:0 0.09:-0.6 0.25:-0.8 0.6:1 0.75:0.4 0.9:0",
  plant: "0:0 0.66:0 0.74:1 0.85:1 0.96:0",
  lead: "0:8 0.09:3 0.2:9 0.75:5 0.9:8",
  rise: "0:0.4 0.2:0.5 0.6:-0.2 0.75:0.5",
};

const FLOORED: Moves = {
  grip: "0:1 0.55:1 0.78:0",
  x: "0:9 0.09:12:in 0.34:11 0.56:2 0.75:3",
  y: "0:9 0.09:3.6:in 0.15:5.4:out 0.22:3.7:in 0.36:4 0.54:15:out 0.75:18",
  z: "0:0 0.1:4 0.36:4.6 0.56:0",
  yaw: "0:0 0.1:0.5 0.36:0.4 0.56:-0.3 0.75:0",
  pitch: "0:-0.3 0.09:-0.1:in 0.36:0.06 0.52:0.5 0.75:0",
  roll: "0:0.8 0.09:1.35:in 0.17:1.15 0.32:1.25 0.52:-0.3 0.75:0",
  up: "0:0.5 0.1:0.1:in 0.18:0.4 0.4:0.12 0.54:0.6 0.75:0.1",
  low: "0:0.5 0.1:0.05:in 0.18:0.5 0.4:0.2 0.54:0.7 0.75:0.15",
  horn: "0:0.1 0.4:0.1 0.6:1",
  thrust: "0:0.6 0.1:0.2 0.3:-0.4 0.5:1 0.75:0",
  lead: "0:8 0.75:8",
  rise: "0:0 0.4:0 0.6:0.5",
};

const DERAIL: Moves = {
  grip: "0:0 0.1:1 4:1",
  x: "0:0 0.16:-4:out 0.4:-2 0.86:15:in 1.0:14 1.14:15.5:in 4:15.6",
  y: "0:18 0.16:25:out 0.42:24 0.86:4.2:in 0.98:7:out 1.14:3.9:in 1.24:4.4:out 1.34:3.8:in 4:3.8",
  z: "0:0 0.3:-2 0.86:5 4:6",
  yaw: "0:0 0.3:-0.3 0.86:0.5 4:0.62",
  pitch: "0:0 0.16:0.75:out 0.42:0.6 0.86:-0.3:in 0.98:0.1 1.14:-0.06:in 4:-0.05",
  roll: "0:0 0.42:-0.3 0.86:0.6 1.14:0.95:in 1.3:0.85 4:0.9",
  up: "0:0.1 0.16:0.9:out 0.5:0.7 0.86:0.1:in 1:0.6 1.14:0.2 4:0.16",
  low: "0:0.15 0.16:0.9:out 0.5:0.7 0.86:0.05:in 1:0.5 1.14:0.24 4:0.3",
  horn: "0:0.5 0.16:1 0.9:0.8 1.1:0.1 4:0.05",
  thrust: "0:0 0.2:1 0.9:0.4 1.2:-0.4 4:-0.6",
  lead: "0:8 4:8",
  rise: "0:0.4 0.8:0 4:0",
  coil: "0:0 0.1:0 0.9:1:in 4:1",
};

const DEEDS = {
  attack0: scores(BITE),
  attack1: scores(SWEEP),
  attack2: scores(WHIP),
  a: scores(RUSH),
  b: scores(LOOP),
  ult: scores(EXPRESS),
  leap: scores(POUNCE),
  eat: scores(BITE),
  down: scores(FLOORED),
  dead: scores(DERAIL),
};

const TRAIN = ["n3", "n2", "n1", "b1", "b2", "b3", "t1", "t2", "t3"] as const;
const NECK = 3;
const STAND = 2.9;
const GAP = 1;
const POINTS = 74;
const LONG = 51.1;
const TIGHT = 9.5;
const WAVE = 42;
const WEAVE = 4.4;
const FALL = 260;
const JAWS = { up: 0.1222, low: 0.2618 };
const FANG = 11.4;
const COILED: readonly (readonly [number, number])[] = [
  [-3.6, 6.7],
  [-7.6, 9.6],
  [-12.1, 11.4],
  [-17, 10.2],
  [-21, 7],
  [-23, 2.4],
  [-23.2, -1.8],
  [-21.6, -5.6],
  [-18.6, -9],
  [-14.6, -10.9],
  [-10, -11.4],
  [-4.5, -10.6],
  [2, -9],
];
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
const WRECK: readonly (readonly [yaw: number, high: number, roll: number])[] = [
  [0.9, 0, 0.5],
  [-0.75, 0.6, -1.2],
  [0.95, 0, 0.7],
  [-1.05, 2.2, -0.5],
  [0.85, 0, 1.5],
  [-0.9, 1.4, -0.9],
];
const LONGS = [9.8, 9.8, 9.4, 8.4, 7.2, 6.2] as const;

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
  readonly #effects: Effects;
  readonly #cars: Cars;
  readonly #trail = new Trail(POINTS);
  readonly #head = new Playhead();
  readonly #ease = new Settle<Posture>(0.045, ["yaw", "roll"]);
  readonly #sway = new Swing(70, 0.42);
  readonly #wag = new Swing(26, 0.3);
  readonly #snap = new Swing(150, 0.28);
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
  readonly #root = new Vector3();
  readonly #look = new Vector3();
  readonly #near = new Vector3();
  readonly #was3 = new Vector3();
  readonly #speed = new Vector3();
  readonly #lead: Heading = { at: new Vector3(), way: new Vector3(), roof: new Vector3() };
  readonly #owners = { jaw: {}, tail: {}, fistR: {}, fistL: {} };
  #laid = false;
  #secs = 0;
  #way = 0;
  #pace = 0;
  #ran = 0;
  #weave = 0;
  #high = 0;
  #face = 0;
  #turn = 0;
  #calm = 0;
  #coiled = 0;
  #scan = 0;
  #sign = 0;
  #breath = 1;
  #dust = 0;
  #roll = 7;
  #towing = 8;

  constructor(rig: Rig, effects: Effects) {
    this.#rig = rig;
    this.#effects = effects;
    this.#cars = new Cars(rig, "head", TRAIN, NECK);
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
    for (const lash of this.#hair) lash.reset();
  }

  flinch(face: number, power: number): void {
    const way = wrapTurn(face - this.#face);
    const push = clamp(power / 60, 0.3, 2.4);
    const [ahead, side] = [Math.cos(way), Math.sin(way)];
    this.#sway.kick(ahead * push * 34, push * 14, side * push * 38);
    this.#snap.kick(side * push * 6.5, push * 5 * (ahead < 0 ? 1 : -0.8), side * push * 7);
    this.#wag.kick(-side * push * 26, push * 20, 0);
  }

  pose(stance: Stance, secs: number): void {
    this.#secs += secs;
    this.#head.play(stance, secs);
    if (!this.#laid) this.#settle(stance);
    this.#moved(stance, secs);
    const speed = Math.hypot(stance.vx, stance.vz) / stance.size;
    const posture = this.#posture(stance, speed, secs);
    this.#towing = posture.lead;
    this.#follow(stance, posture, speed, secs);
    this.#couple(stance, posture, speed, secs);
    this.#mouth(posture, secs);
    this.#crest(posture, speed, secs);
    this.#paws(stance, posture, speed, secs);
    this.#beard(stance, speed, secs);
    this.#deeds(stance, posture, speed, secs);
    this.#lamps(stance);
  }

  #dice(): number {
    this.#roll = (Math.imul(this.#roll, 1664525) + 1013904223) | 0;
    return (this.#roll >>> 8) / 16777216;
  }

  #settle(stance: Stance): void {
    const line = COILED.map(([x, z]) => outward(stance, new Vector3(x, 0, z), new Vector3()));
    for (const at of line) at.y = 0;
    const [front, next] = [line[0]!, line[1]!];
    this.#laid = true;
    this.#way = Math.atan2(front.z - next.z, front.x - next.x);
    this.#root.copy(front);
    this.#pace = this.#weave = this.#high = 0;
    this.#coiled = LONG;
    this.#trail.lay(front, this.#way, GAP * stance.size);
    this.#trail.bend(line, GAP * stance.size, 1);
    this.#was3.set(stance.x, stance.lift, stance.z);
    this.#speed.set(0, 0, 0);
    this.#face = stance.face;
  }

  #moved({ x, z, lift, face, vx, vz, size }: Stance, secs: number): void {
    const { near, was, speed } = { near: this.#near, was: this.#was3, speed: this.#speed };
    near.set(x, lift, z).sub(was);
    was.set(x, lift, z);
    const loose = this.#head.scene === "flung" || this.#head.scene === "held";
    if (loose || near.lengthSq() > (60 * size) ** 2) {
      this.#trail.shift(near.x, near.y, near.z);
      this.#root.add(near);
      this.#root.y = Math.max(0, this.#root.y);
    }
    if (secs <= 0) return;
    const [dx, dz] = [vx / size - speed.x, vz / size - speed.z];
    speed.set(vx / size, 0, vz / size);
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const hush = this.#head.scene === "calm" || loose ? 1 : 0.25;
    const [ahead, side] = [(dx * c + dz * s) * hush, (dz * c - dx * s) * hush];
    this.#sway.kick(clamp(-ahead * 0.62, -46, 46), 0, clamp(-side * 0.62, -46, 46));
    const gone = wrapTurn(face - this.#face);
    this.#face = face;
    this.#turn = chase(this.#turn, clamp(gone / secs, -9, 9), 12, secs);
    this.#wag.kick(-gone * 26, 0, 0);
  }

  #posture(stance: Stance, speed: number, secs: number): Posture {
    const { full, parts } = stance;
    const scene = this.#head.scene;
    const pose: Posture = { ...CALM };
    const run = this.#run.to(clamp(speed / 40, 0, 1.15), secs);
    const proud = this.#proud.to(full >= 0.75 ? 1 : 0, secs);
    const going = Math.min(1, run * 1.2);
    const short = 1 - parts / 10;
    const breath = Math.sin(this.#secs * 1.9);
    const beat = (this.#ran / WAVE) * TAU;
    pose.x = mix(2.4 + 0.5 * Math.sin(this.#secs * 0.8), 10, run);
    pose.y = mix(20.4 - short * 3 + breath * 0.35, 17 - short * 1.6, run) + proud * 1.4;
    pose.y += going * 0.9 * Math.sin(beat * 2);
    pose.z = 1.2 * Math.sin(this.#secs * 0.63) * (1 - going) - going * 1.6 * Math.sin(beat + 0.6);
    pose.pitch = -0.05 - run * 0.06 + breath * 0.02 + going * 0.05 * Math.cos(beat * 2);
    pose.yaw = going * 0.14 * Math.cos(beat + 0.6) + clamp(this.#turn * 0.09, -0.5, 0.5);
    pose.z += clamp(this.#turn * speed * 0.02, -5, 5);
    pose.roll = going * 0.13 * Math.cos(beat) + clamp(this.#turn * speed * 0.0026, -0.4, 0.4);
    const keen = this.#keen.to(stance.prey ? 1 : 0, secs);
    pose.y = mix(pose.y, Math.max(pose.y, 20 - short * 3 + breath * 0.3), keen * 0.85);
    pose.up = 0.09 + 0.04 * breath + run * 0.12 + proud * 0.07 + keen * 0.14;
    pose.low = 0.15 + 0.05 * breath + run * 0.2 + proud * 0.12 + keen * 0.16;
    pose.horn = mix(0.62, 0.34, run) + proud * 0.38;
    pose.bristle = Math.max(proud * 0.8, run * 0.4) + 0.06 * breath;
    pose.lead = mix(5.5, 9.5, run);
    pose.nod = run * 0.1;
    pose.rise = mix(0.45, 0.25, run);
    if (scene === "calm") this.#scans(stance, pose, 1 - run * 0.7, secs);
    if (scene === "stun") this.#dazed(pose);
    else if (scene === "flung") this.#tumbles(stance, pose);
    else if (scene === "held") this.#struggles(pose);
    else if (scene !== "calm") this.#acts(stance, pose, DEEDS[scene]);
    return this.#ease.into(pose, scene, secs, scene === "calm" ? 0.09 : 0.035);
  }

  #acts(stance: Stance, pose: Posture, moves: ReadonlyMap<keyof Posture, readonly Key[]>): void {
    const grip = track(this.#head.at, moves.get("grip")!);
    for (const [key, keys] of moves) pose[key] = mix(pose[key], track(this.#head.at, keys), grip);
    if (this.#head.scene === "b") this.#chases(stance, pose, grip);
    if (pose.hit === 0) return;
    const prey = this.#aimed(stance);
    const far = Math.hypot(prey.x, prey.z);
    const yaw = Math.atan2(prey.z, prey.x);
    const fang = FANG * Math.cos(pose.pitch);
    const x = clamp(far - 4.5 - fang, 2, 17);
    pose.x = mix(pose.x, x * Math.cos(yaw), pose.hit);
    pose.z = mix(pose.z, x * Math.sin(yaw), pose.hit);
    pose.y = mix(pose.y, clamp(prey.y - FANG * Math.sin(pose.pitch), 7, 24), pose.hit);
    pose.yaw += yaw * pose.hit;
  }

  #aimed(stance: Stance): Vector3 {
    const { prey } = stance;
    if (!prey) return this.#near.set(24, 12, 0);
    const at = inward(stance, prey, this.#near);
    if (at.x < 4 || Math.hypot(at.x, at.z) > 44) at.set(24, 12, 0);
    return at;
  }

  #chases({ size }: Stance, pose: Posture, grip: number): void {
    const { radius, turn } = this.#ringed(size);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    pose.x = mix(pose.x, c * radius, grip);
    pose.z = mix(pose.z, s * radius, grip);
    pose.y = mix(pose.y, 11.5, grip);
    pose.yaw = wrapTurn(turn + Math.PI / 2 + 0.16) * (grip > 0.02 ? 1 : 0);
    pose.pitch = mix(pose.pitch, -0.1, grip);
    pose.roll = mix(pose.roll, 0.34, grip);
  }

  #ringed(size: number): { radius: number; turn: number } {
    const radius = clamp(24 / size, 11.5, 15);
    const spun = track(this.#head.at, [
      [0, -0.5],
      [0.16, -0.9, "out"],
      [0.5, 1.2, "in"],
      [1.9, 12.4, "even"],
      [2.3, 13.6, "out"],
    ]);
    return { radius, turn: spun };
  }

  #scans(stance: Stance, pose: Posture, free: number, secs: number): void {
    this.#scan -= secs;
    if (this.#scan <= 0) {
      this.#scan = 0.7 + this.#dice() * 1.9;
      this.#look.set(
        (this.#dice() - 0.5) * 1.3,
        (this.#dice() - 0.55) * 0.5,
        (this.#dice() - 0.5) * 0.5,
      );
    }
    const goal = this.#near.copy(this.#look).multiplyScalar(free);
    const { prey } = stance;
    if (prey) {
      const at = inward(stance, prey, this.#near);
      const yaw = Math.atan2(at.z, Math.max(3, at.x));
      goal.set(clamp(yaw, -0.9, 0.9) * 0.9, clamp((at.y - pose.y) / 34, -0.4, 0.3), 0);
    }
    const { x, y, z } = this.#gaze.to(goal.x, goal.y, goal.z, secs);
    pose.yaw += x;
    pose.pitch += y;
    pose.roll += z;
    pose.z += x * 4.5;
    pose.x -= Math.abs(x) * 1.5;
    pose.y += y * 5;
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

  #tumbles({ vx, vz, face }: Stance, pose: Posture): void {
    const at = this.#head.at;
    const way = Math.atan2(vz, vx) - face;
    const [c, s] = [Math.cos(way), Math.sin(way)];
    const go = ease(at * 9);
    pose.x = mix(pose.x, -c * 9 + 3 * Math.sin(at * 11), go);
    pose.z = mix(pose.z, -s * 9 + 4 * Math.cos(at * 9), go);
    pose.y = mix(pose.y, 15 + 3 * Math.sin(at * 10 + 1), go);
    pose.yaw += go * 0.7 * Math.sin(at * 11);
    pose.pitch = mix(pose.pitch, 0.6 * Math.cos(at * 10), go);
    pose.roll += go * 1.0 * Math.sin(at * 8);
    pose.up = mix(pose.up, 0.7, go);
    pose.low = mix(pose.low, 0.8, go);
    pose.horn = mix(pose.horn, 0.1, go);
    pose.thrust = 0.8 * Math.sin(at * 17);
    pose.lead = 5;
  }

  #struggles(pose: Posture): void {
    const at = this.#secs;
    const go = ease(this.#head.at * 8);
    pose.x = mix(pose.x, 3 + 2.5 * Math.sin(at * 13), go);
    pose.y = mix(pose.y, 15 + 1.6 * Math.sin(at * 17), go);
    pose.z = mix(pose.z, 5 * Math.sin(at * 11), go);
    pose.yaw += go * 0.7 * Math.sin(at * 11 + 1);
    pose.pitch += go * (0.35 + 0.3 * Math.sin(at * 15));
    pose.roll += go * 0.5 * Math.sin(at * 9);
    pose.up = mix(pose.up, 0.55 + 0.3 * Math.sin(at * 21), go);
    pose.low = mix(pose.low, 0.6 + 0.35 * Math.sin(at * 21), go);
    pose.horn = 0.3 + 0.7 * Math.abs(Math.sin(at * 9));
    pose.thrust = Math.sin(at * 23);
    pose.lead = 5;
  }

  #follow(stance: Stance, pose: Posture, speed: number, secs: number): void {
    const { size, lift } = stance;
    const trail = this.#trail;
    const free =
      this.#head.scene !== "flung" && this.#head.scene !== "held" && this.#head.scene !== "dead";
    if (secs > 0) {
      const rushes = this.#head.scene === "a" || this.#head.scene === "leap";
      const weave = rushes ? 0 : WEAVE * clamp((speed - 12) / 30, 0, 1);
      this.#weave = chase(this.#weave, weave, 5, secs);
      if (free && this.#head.scene !== "down") this.#towed(stance, speed, secs);
      this.#high = chase(this.#high, lift, Math.max(7, speed / 6), secs);
      if (!free) this.#high = this.#root.y;
      this.#root.y = Math.max(0, this.#high);
      const phase = (this.#ran / WAVE) * TAU;
      const aside = this.#weave * size * Math.sin(phase);
      const front = this.#near.set(
        this.#root.x - Math.sin(this.#way) * aside,
        this.#root.y,
        this.#root.z + Math.cos(this.#way) * aside,
      );
      trail.feed(front, GAP * size);
      if (this.#head.scene !== "held")
        for (const n of trail.drop(secs, FALL * size)) if (n % 7 === 0) this.#slams(stance, n);
      trail.soften(8.8 * size);
    }
    if (pose.coil > 0.001) this.#coils(stance, pose, secs);
  }

  #towed(stance: Stance, speed: number, secs: number): void {
    const { x, z, size, vx, vz } = stance;
    const [dx, dz] = [x - this.#root.x, z - this.#root.z];
    const far = Math.hypot(dx, dz);
    const lead = this.#towing * size;
    const resting = this.#head.scene === "calm" && speed < 3;
    this.#calm = resting ? this.#calm + secs : 0;
    if (!resting) this.#coiled = 0;
    let toward = Math.atan2(dz, dx);
    let pace = 0;
    if (this.#coiled >= LONG) toward = this.#way;
    else if (this.#calm > 0.7) [toward, pace] = this.#winds(stance, secs);
    else {
      const off = Math.abs(wrapTurn(toward - this.#way));
      const along = Math.max(0, vx * Math.cos(this.#way) + vz * Math.sin(this.#way));
      pace = Math.max(0, along + (far - lead) * 8 * Math.max(0.2, Math.cos(off)));
      if (off > 1.1 && far > lead) pace = Math.max(pace, 34 * size, speed * size * 0.7);
    }
    const quick = (240 * size + Math.abs(this.#pace) * 11) * secs;
    this.#pace += clamp(pace - this.#pace, -quick * 1.7, quick);
    const step = this.#pace * secs;
    this.#way = turnToward(this.#way, toward, step / (TIGHT * size));
    this.#root.x += Math.cos(this.#way) * step;
    this.#root.z += Math.sin(this.#way) * step;
    this.#ran += step / size;
  }

  #winds(stance: Stance, secs: number): [number, number] {
    const { size, face } = stance;
    const hub = outward(stance, this.#look.clone().set(-12.6, 0, -0.8), new Vector3());
    const [dx, dz] = [this.#root.x - hub.x, this.#root.z - hub.z];
    const [far, turn] = [Math.hypot(dx, dz) / size, Math.atan2(dz, dx)];
    const inner = clamp((far - 11.2) / 7, -1, 1);
    this.#coiled = Math.min(LONG - 0.01, this.#coiled + (this.#pace * secs) / size);
    const left = wrapTurn(turn - face - 0.7);
    const rest = (left < 0 ? left + TAU : left) * 11.2;
    const near = this.#coiled > 30 && Math.abs(inner) < 0.4;
    if (near && rest < 1.2) this.#coiled = LONG;
    const pace = (near ? clamp(rest * 1.6, 2.5, 17) : 17) * size;
    return [turn - Math.PI / 2 - (inner * Math.PI) / 2, pace];
  }

  #coils(stance: Stance, pose: Posture, secs: number): void {
    const { size } = stance;
    const line = this.#wound(stance).map((at) => outward(stance, at, new Vector3()));
    for (const at of line) at.y = Math.max(0, at.y);
    const share = pose.coil >= 0.999 ? 1 : 1 - (1 - pose.coil) ** (secs * 60 + 0.001);
    this.#trail.bend(line, GAP * size, share);
    if (this.#head.scene === "dead") return;
    this.#root.copy(this.#trail.front);
    const next = this.#trail.points[1]!;
    this.#way = Math.atan2(this.#root.z - next.z, this.#root.x - next.x);
    this.#pace = 0;
    this.#weave = 0;
  }

  #wound({ size }: Stance): Vector3[] {
    if (this.#head.scene === "dead") return this.#wrecked();
    if (this.#head.scene === "b") {
      const { radius, turn } = this.#ringed(size);
      const head = 33 / radius;
      return Array.from({ length: 40 }, (_, n) => {
        const a = turn - head - (n * 1.6) / radius;
        return new Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius);
      });
    }
    const tip = track(this.#head.at, [
      [0, Math.PI],
      [0.09, Math.PI + 0.4, "out"],
      [0.3, 0.05, "in"],
      [0.48, -2.3, "out"],
      [0.66, -Math.PI, "out"],
    ]);
    const wrap = track(this.#head.at, [
      [0, 2.2],
      [0.12, 3.4],
      [0.24, 3.6],
      [0.32, 2.3, "in"],
      [0.46, 1.9],
      [0.66, 2.6],
    ]);
    const far = track(this.#head.at, [
      [0, 18],
      [0.24, 17],
      [0.32, 24, "in"],
      [0.66, 18],
    ]);
    const high = track(this.#head.at, [
      [0, 0],
      [0.14, 3],
      [0.3, 7],
      [0.46, 2],
      [0.6, 0],
    ]);
    return Array.from({ length: 33 }, (_, n) => {
      const u = n / 32;
      const a = tip - wrap * (1 - u);
      const r = 2 + (far - 2) * u ** 0.8;
      return new Vector3(Math.cos(a) * r - 2, high * u ** 1.6, Math.sin(a) * r);
    });
  }

  #wrecked(): Vector3[] {
    const at = new Vector3(-3, 0, 1);
    const line = [at.clone()];
    WRECK.forEach(([yaw, high], n) => {
      at.x -= Math.cos(yaw) * LONGS[n]!;
      at.z -= Math.sin(yaw) * LONGS[n]!;
      at.y = high;
      line.push(at.clone());
    });
    return line;
  }

  #couple(stance: Stance, pose: Posture, speed: number, secs: number): void {
    const cars = this.#cars;
    const { size, face } = stance;
    const calm = this.#head.scene === "calm" || this.#head.scene === "stun" ? 1 : 0.5;
    const sway = this.#sway.to(0, 0, 0, secs);
    const snap = this.#snap.to(0, 0, 0, secs);
    const wag = this.#wag.to(0, 0, 0, secs);
    const lead = this.#lead;
    const yaw = pose.yaw + snap.x * 0.05;
    const pitch = pose.pitch + snap.y * 0.05;
    lead.at.set(pose.x, pose.y, pose.z).addScaledVector(sway, calm);
    lead.at.y = Math.max(3.4, lead.at.y);
    lead.way.copy(heading(yaw, pitch));
    lead.roof
      .copy(heading(yaw, pitch + Math.PI / 2))
      .applyAxisAngle(lead.way, pose.roll + snap.z * 0.05);
    const root = inward(stance, this.#trail.front, new Vector3());
    const wide = this.#weave * Math.cos((this.#ran / WAVE) * TAU) * (TAU / WAVE);
    const foot = {
      at: root.clone().setY(root.y + STAND * sizeAt(0)),
      way: heading(this.#way + Math.atan(wide) - face, pose.rise),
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
    cars.couple([...neck, ...this.#body(stance, root, wag)]);
    cars.lay(lead, this.#rolls(speed / Math.max(size, 0.1)));
  }

  #body(stance: Stance, root: Vector3, wag: Vector3): Vector3[] {
    const line: Vector3[] = [];
    const dead = this.#head.scene === "dead" ? ease(this.#head.at * 1.4) : 0;
    let [before, s] = [root, 0];
    for (const point of this.#trail.points) {
      const at = inward(stance, point, new Vector3());
      s += Math.hypot(at.x - before.x, at.z - before.z);
      const share = clamp((s - 24) / (LONG - 24), 0, 1.2);
      const tail = share * share * (1 - dead);
      const [nx, nz] = [before.z - at.z, at.x - before.x];
      const long = Math.hypot(nx, nz) || 1;
      before = at.clone();
      at.y += STAND * mix(sizeAt(s), 0.68, dead) + tail * (8 + clamp(wag.y, -4, 6));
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
    bones.up!.rotation.z = pose.up - JAWS.up;
    bones.low!.rotation.z = JAWS.low - pose.low;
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
        hand.wait = 0.5 + this.#dice() * 1.8;
        hand.goal.set(this.#dice() * 1.6 - 0.8, this.#dice() * 1.6 - 0.8, this.#dice() - 0.5);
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
      const beat = (this.#ran / 15) * TAU + i * Math.PI;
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
      for (const { limb } of this.#hands) this.#stamps(stance, rig.place(limb.end).at, 5);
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

  #out(stance: Stance, at: Vector3): Vector3 {
    return outward(stance, at, new Vector3());
  }

  #spot(stance: Stance, name: string): Vector3 {
    const { bone, at } = this.#rig.mark(name);
    const place = this.#rig.place(bone);
    return this.#out(stance, at.applyQuaternion(place.turn).add(place.at));
  }

  #stamps(stance: Stance, local: Vector3, wide: number): void {
    const { x, z } = this.#out(stance, local);
    const size = wide * stance.size;
    this.#effects.puff({ x, y: 0.8, z, size, secs: 1.4, tone: "earth" });
    this.#effects.scar({ x, z, size, kind: "crack" });
    this.#effects.thud(x, z, stance.size);
  }

  #slams({ size }: Stance, n: number): void {
    const { x, z } = this.#trail.points[n]!;
    this.#effects.puff({ x, y: 0.8, z, size: 6.5 * size, secs: 1.4, tone: "earth" });
    this.#effects.thud(x, z, size * 1.2);
  }

  #grinds(stance: Stance, car: number, count: number, speed: number): void {
    const way = this.#cars.ways[car]!;
    const turn = this.#face;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const [dirX, dirZ] = [-(way.x * c - way.z * s), -(way.x * s + way.z * c)];
    const side = this.#dice() < 0.5 ? 1.3 : -1.3;
    const pivot = this.#cars.pivots[car + 1]!;
    const local = new Vector3(pivot.x - way.z * side, pivot.y - 2.7, pivot.z + way.x * side);
    if (local.y > 1.6) return;
    const at = this.#out(stance, local);
    if (this.#dice() < 0.45)
      this.#effects.flash(at.x, 2.5, at.z, (2.6 + count * 0.22) * stance.size);
    this.#effects.sparks({
      x: at.x,
      y: 0.5,
      z: at.z,
      dirX,
      dirY: 0.35,
      dirZ,
      spread: 0.35,
      speed,
      count,
      size: 0.9 * stance.size,
    });
  }

  #deeds(stance: Stance, pose: Posture, speed: number, secs: number): void {
    const { size } = stance;
    const scene = this.#head.scene;
    if (secs <= 0) return;
    this.#dusts(stance, speed, secs);
    this.#arcs(stance, pose, secs);
    if (scene === "calm") this.#breathes(stance, speed, secs);
    if (scene === "attack0") {
      if (this.#head.within(0.1, 0.24)) this.#streaks(stance, "head", 4);
      if (this.#head.hits(0.18)) this.#clanks(this.#spot(stance, "jaw"), 26);
    } else if (scene === "attack1") {
      if (this.#head.within(0.09, 0.32)) this.#streaks(stance, "head", 5);
      if (this.#head.hits(0.2)) this.#clanks(this.#spot(stance, "jaw"), 14);
    } else if (scene === "attack2") {
      if (this.#head.within(0.1, 0.52)) this.#streaks(stance, "tail", 5);
      if (this.#head.every(0.04) && this.#head.within(0.1, 0.5)) this.#grinds(stance, 4, 9, 46);
      if (this.#head.hits(0.31))
        this.#stamps(stance, inward(stance, this.#spot(stance, "tail"), new Vector3()), 9);
    } else if (scene === "a") this.#speeds(stance);
    else if (scene === "b") {
      if (this.#head.within(0.2, 2) && this.#head.every(0.05))
        for (const car of [3, 5, 7]) this.#grinds(stance, car, 8, 52);
      if (this.#head.within(0.2, 2) && this.#head.every(0.09)) {
        const { radius, turn } = this.#ringed(size);
        const at = this.#near.set(Math.cos(turn) * radius, 0, Math.sin(turn) * radius);
        const { x, z } = this.#out(stance, at);
        this.#effects.puff({ x, y: 1.5, z, size: 8 * size, secs: 1.2, tone: "earth" });
      }
    } else if (scene === "ult") this.#roars(stance);
    else if (scene === "leap") {
      if (this.#head.hits(0.1)) this.#stamps(stance, new Vector3(-6, 0, 0), 9);
      if (this.#head.hits(0.73)) this.#stamps(stance, new Vector3(6, 0, 0), 11);
    } else if (scene === "down") {
      if (this.#head.hits(0.09)) this.#stamps(stance, new Vector3(16, 0, 4), 10);
    } else if (scene === "dead") this.#dies(stance);
  }

  #streaks(stance: Stance, name: "head" | "tail", wide: number): void {
    const owner = name === "head" ? this.#owners.jaw : this.#owners.tail;
    this.#effects.trail(owner, this.#spot(stance, name), wide * stance.size, "dust");
  }

  #clanks({ x, y, z }: Vector3, count: number): void {
    this.#effects.sparks({ x, y, z, dirY: 0.4, spread: 1.3, speed: 36, count, size: 1 });
  }

  #dusts(stance: Stance, speed: number, secs: number): void {
    this.#dust -= secs;
    if (speed < 14 || this.#dust > 0 || stance.lift > 2) return;
    this.#dust = 0.07;
    const n = Math.floor(this.#dice() * 34);
    const { x, y, z } = this.#trail.points[n]!;
    if (y > 1) return;
    const { size, vx, vz } = stance;
    this.#effects.puff({
      x,
      y: 0.8,
      z,
      size: (3.4 + speed * 0.045) * size,
      driftX: vx * 0.16,
      driftZ: vz * 0.16,
      secs: 1.2,
      tone: "earth",
    });
    if (speed > 34 && this.#dice() < 0.7)
      this.#grinds(stance, 3 + Math.floor(this.#dice() * 4), 7, 38);
  }

  #arcs(stance: Stance, pose: Posture, secs: number): void {
    const angry = this.#proud.value * 0.5 + pose.bristle * 0.7;
    if (angry < 0.35 || pose.horn < 0.7 || this.#dice() > secs * 5 * angry) return;
    const [right, left] = [this.#spot(stance, "bowR!"), this.#spot(stance, "bowL!")];
    this.#effects.arc(right, left, 0.5 * stance.size);
    const { x, y, z } = this.#dice() < 0.5 ? right : left;
    this.#effects.sparks({ x, y, z, dirY: 0.2, spread: 1, speed: 20, count: 9, size: 0.8 });
  }

  #breathes(stance: Stance, speed: number, secs: number): void {
    this.#breath -= secs;
    if (this.#breath > 0 || speed > 20) return;
    this.#breath = 2.2 + this.#dice() * 2.4;
    const { x, y, z } = this.#spot(stance, "jaw");
    const { size, face } = stance;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    this.#effects.puff({
      x,
      y,
      z,
      size: 3.2 * size,
      driftX: c * 9,
      driftY: -1,
      driftZ: s * 9,
      secs: 1.2,
      tone: "steam",
    });
  }

  #speeds(stance: Stance): void {
    const at = this.#head.at;
    if (at < 0.26) {
      if (at > 0.08 && this.#head.every(0.03))
        for (const car of [3, 4]) this.#grinds(stance, car, 10, 48);
      if (this.#head.hits(0.12)) this.#stamps(stance, new Vector3(-8, 0, 0), 9);
      return;
    }
    if (this.#head.hits(0.27)) this.#stamps(stance, new Vector3(-4, 0, 0), 9);
    if (at < 0.95 && this.#head.every(0.025))
      for (const car of [3, 5]) this.#grinds(stance, car, at > 0.85 ? 16 : 9, 58);
    if (at < 0.9) {
      const { x, z } = this.#spot(stance, "jaw");
      const { size, vx, vz } = stance;
      if (this.#head.every(0.03))
        this.#effects.puff({
          x,
          y: 1.5,
          z,
          size: 8 * size,
          driftX: vx * 0.2,
          driftZ: vz * 0.2,
          secs: 1.3,
          tone: "earth",
        });
    }
  }

  #roars(stance: Stance): void {
    const { size, face } = stance;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const mouth = this.#spot(stance, "jaw");
    if (this.#head.within(0.15, 0.6) && this.#head.every(0.05))
      this.#effects.puff({
        x: mouth.x + c * 6,
        y: mouth.y + 2,
        z: mouth.z + s * 6,
        size: 5 * size,
        driftX: -c * 26,
        driftY: 2,
        driftZ: -s * 26,
        secs: 0.5,
        tone: "steam",
      });
    if (this.#head.hits(0.62)) {
      this.#effects.flash(mouth.x, mouth.y + 3, mouth.z, 16 * size);
      this.#stamps(stance, new Vector3(-6, 0, 0), 7);
    }
    if (this.#head.within(0.62, 1.5) && this.#head.every(0.05)) {
      this.#effects.sparks({
        x: mouth.x,
        y: mouth.y + 1,
        z: mouth.z,
        dirX: c,
        dirY: 0.2,
        dirZ: s,
        spread: 0.9,
        speed: 60,
        count: 12,
        size: 1.1 * size,
      });
      this.#grinds(stance, 3, 8, 30);
    }
    if (this.#head.within(1.5, 2) && this.#head.every(0.07))
      this.#effects.puff({
        x: mouth.x,
        y: mouth.y + 2,
        z: mouth.z,
        size: 4.5 * size,
        driftX: c * 5,
        driftY: 9,
        driftZ: s * 5,
        secs: 1.6,
        tone: "smoke",
      });
  }

  #dies(stance: Stance): void {
    if (this.#head.hits(0.86)) this.#stamps(stance, new Vector3(20, 0, 9), 13);
    if (this.#head.hits(1.14)) this.#stamps(stance, new Vector3(20, 0, 9), 8);
    WRECK.forEach((_, n) => {
      if (stance.parts < n * 1.6 || !this.#head.hits(0.55 + n * 0.09)) return;
      const place = this.#cars.pivots[NECK + n]!;
      this.#stamps(stance, place, 9);
      this.#grinds(stance, NECK + n, 16, 30);
      const { x, y, z } = this.#out(stance, place);
      this.#effects.flash(x, y + 3, z, 11 * stance.size);
    });
    if (this.#head.at > 1.2 && this.#head.every(0.28)) {
      const { x, y, z } = this.#spot(stance, "back");
      this.#effects.puff({ x, y, z, size: 5 * stance.size, driftY: 8, secs: 2.2, tone: "smoke" });
    }
  }

  #lamps({ fallen, full }: Stance): void {
    const { bright } = this.#rig.coat;
    if (this.#head.scene === "dead") {
      const flicker = Math.sin(fallen * 53) + Math.sin(fallen * 31) > fallen * 2.2 - 0.6 ? 1 : 0.05;
      bright.value = fallen > 1.3 ? 0 : flicker;
    } else if (this.#head.scene === "stun") bright.value = Math.sin(this.#secs * 47) > 0 ? 1 : 0.2;
    else bright.value = 1;
    const { bones } = this.#rig;
    const warns = this.#head.scene === "a" || this.#head.scene === "ult" || full >= 0.75;
    const beat = Math.sin(this.#secs * 7.5) > 0;
    SIDES.forEach(([side, s]) => {
      const lit = warns && this.#head.scene !== "dead" && beat === s > 0;
      bones[`wink${side}`]!.scale.setScalar(lit ? 1 : 0.001);
    });
  }
}

export const kanjo: Mover = (rig, effects) => new Kanjo(rig, effects);
