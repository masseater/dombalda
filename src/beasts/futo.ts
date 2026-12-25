import { Euler, Quaternion, Vector3 } from "three/webgpu";
import {
  Gallop,
  level,
  Pendulum,
  Piston,
  reach,
  score,
  Settle,
  Spring,
  Swing,
  track,
} from "#/cast/index.ts";
import type { Hang, Key, Limb, Paces, Paw, Plant, Rig } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { chase, clamp, ease, mix, TAU, wrapTurn } from "#/math.ts";
import { MARK } from "#/rules/index.ts";
import { beatOf } from "./beat.ts";
import type { Motion, Mover } from "./motion.ts";
import { inward, outward } from "./space.ts";
import type { Stance } from "./stance.ts";

const CALM = {
  surge: 0,
  sink: 0,
  sway: 0,
  pitch: 0,
  yaw: 0,
  roll: 0,
  bend: 0,
  twist: 0,
  tilt: 0,
  nod: 0,
  look: 0,
  cock: 0,
  gape: 0,
  rx: 7.4,
  ry: 5,
  rz: 8.4,
  rw: 0,
  rf: 0,
  re: 0,
  rg: 0,
  lx: 7.4,
  ly: 5,
  lz: -8.4,
  lw: 0,
  lf: 0,
  le: 0,
  lg: 0,
  fx: 0,
  fy: 0,
  fw: 0,
  burst: 0,
  crate: 0,
};
type Posture = typeof CALM;
type Part = keyof Posture;
type Moves = Partial<Record<Part, string>>;

const HOOK: Moves = {
  surge: "0:0 0.4:-2.6:out 1:5.2:in 1.25:6:out 2:1",
  sink: "0:0 0.4:-2.4:out 1:-1:in 1.3:-2:out 2:0",
  yaw: "0:0 0.4:-14:out 1:14:in 1.25:19:out 2:0",
  twist: "0:0 0.44:-38:out 1:12:in 1.24:46:out 2:6",
  pitch: "0:0 0.4:5:out 1:-7:in 1.3:-10:out 2:0",
  tilt: "0:0 0.4:9:out 1:-8:in 1.3:-11:out 2:0",
  nod: "0:0 0.4:-4 1:6:in 2:0",
  gape: "0:0 0.4:8 1:30:in 1.4:20 2:0",
  rx: "0:7 0.44:-6:out 0.74:4:in 1:19:even 1.2:15:out 2:8",
  ry: "0:6 0.44:12.5:out 1:16.5 1.2:14.5 1.6:9 2:5",
  rz: "0:9 0.44:16:out 0.74:17.5 1:5:in 1.22:-9:out 1.6:2 2:7.5",
  rw: "0:1 1.6:1 2:0",
  rf: "0:0 0.25:1 1.6:1 2:0",
  re: "0:0.3 0.44:1 1.3:1 2:0",
};

const UPPER: Moves = {
  surge: "0:0 0.4:-2.4:out 1:5:in 1.25:5.4:out 2:1",
  sink: "0:0 0.4:-3.6:out 1:1:in 1.28:2:out 2:0",
  yaw: "0:0 0.4:13:out 1:-13:in 1.25:-17:out 2:0",
  twist: "0:6 0.42:38:out 1:-10:in 1.24:-42:out 2:-5",
  pitch: "0:0 0.4:-9:out 1:9:in 1.28:15:out 2:0",
  tilt: "0:0 0.4:-10:out 1:8:in 1.3:10:out 2:0",
  nod: "0:0 0.4:-6 1:8:in 1.3:14 2:0",
  gape: "0:0 0.4:6 1:32:in 1.4:24 2:0",
  lx: "0:6 0.42:-4:out 0.74:4:in 1:18:even 1.22:15:out 2:8",
  ly: "0:5.5 0.42:7:out 0.74:8:in 1:17:out 1.24:25:out 1.7:12 2:5",
  lz: "0:-9 0.42:-15:out 0.74:-14 1:-4.5:in 1.24:3:out 1.7:-5 2:-7.5",
  lw: "0:1 1.7:1 2:0",
  lf: "0:0 0.25:1 1.6:1 2:0",
  le: "0:0.3 0.44:0.8 1.3:1 2:0",
};

const SLAM: Moves = {
  surge: "0:0 0.5:-4.4:out 1:5.2:in 1.2:5.8:out 1.6:5 2:0.6",
  sink: "0:0 0.16:-2.4:out 0.56:2.6:out 1:-1.4:in 1.2:-2.6:out 1.5:-2.2 2:0",
  pitch: "0:0 0.16:-5:out 0.6:31:out 1:-9:in 1.18:-13:out 1.5:-10 2:0",
  bend: "0:0 0.16:-5:out 0.6:16:out 1:-9:in 1.18:-13:out 1.5:-8 2:0",
  nod: "0:0 0.6:14:out 1:6:in 2:0",
  gape: "0:0 0.5:40:out 1:16:in 1.5:24 2:0",
  rx: "0:7 0.16:4 0.6:-5:out 0.86:9:in 1:17.5:even 1.6:16.5 2:8",
  ry: "0:6 0.16:8 0.6:34:out 0.84:29:in 1:5:even 2:5",
  rz: "0:9 0.16:9 0.5:3.2:out 1:3 1.6:3.4 2:8",
  rw: "0:1 1.7:1 2:0",
  rf: "0:0 0.2:1 0.96:1 1.02:0.25 1.7:0.1 2:0",
  re: "0:0.3 0.6:0.7 1:0.9 1.7:0.6 2:0",
};

const HURL: Moves = {
  surge: "0:0 0.24:-1.5:out 0.62:-4.5:out 1:1:in 1.28:7:out 2:1",
  sink: "0:0 0.24:-2.6:out 0.62:0.6 1:0.4 1.3:-2.6:out 2:0",
  yaw: "0:0 0.62:-16:out 1:2:in 1.28:16:out 2:0",
  twist: "0:0 0.24:-10 0.62:-40:out 1:4:in 1.28:44:out 2:5",
  pitch: "0:0 0.24:-4 0.62:16:out 1:8 1.28:-14:out 2:0",
  tilt: "0:0 0.24:-9:out 0.62:9 1:2 1.3:-10:out 2:0",
  gape: "0:0 0.6:14 1:36:in 1.5:20 2:0",
  rx: "0:7 0.22:3.5:out 0.62:-13:out 0.82:-9:in 1:9:even 1.14:17:out 1.34:17 2:8",
  ry: "0:6 0.22:30:out 0.62:28 0.82:30 1:31 1.14:24:in 1.34:12:out 2:5",
  rz: "0:9 0.22:9.5:out 0.62:13 1:5.5 1.14:1.5 1.34:-5:out 2:7.5",
  rw: "0:1 1.6:1 2:0",
  rf: "0:0 0.12:1 1.5:1 2:0",
  re: "0:0.4 0.24:1 1.3:0.9 2:0",
  rg: "0:0 0.14:1 0.26:0 0.98:0 1.06:1 1.7:0.4 2:0",
  crate: "0:0 0.17:0 0.3:1:out 2:1",
};

const GRAB: Moves = {
  surge: "0:0 0.5:-1.6:out 1:5:in 1.4:1.5 1.78:-3.4:out 2:4:in 2.25:6.5:out 3:0",
  sink: "0:0 0.5:-3.4:out 1:-3 1.4:-1 1.78:2:out 2:0.5 2.25:-2.8:out 3:0",
  pitch: "0:0 0.5:-7:out 1:-8 1.4:8 1.78:24:out 2:-4:in 2.25:-18:out 3:0",
  bend: "0:0 1:-6 1.4:4 1.78:14:out 2:-4:in 2.25:-14:out 3:0",
  twist: "0:0 1.4:0 1.78:-12:out 2:6:in 2.25:16:out 3:0",
  gape: "0:0 0.5:36:out 1:14 1.8:20 2:40:in 3:0",
  rx: "0:7 0.5:7:out 1:13:in 1.4:12 2:13 2.25:18:out 3:8",
  ry: "0:6 0.5:12:out 1:13 1.4:15 2:24 2.25:16:out 3:5",
  rz: "0:9 0.5:17:out 1:6.4:in 2:6.4 2.25:8.5:out 3:8.4",
  rw: "0:1 2.5:1 3:0",
  rf: "0:0 0.3:1 2.4:1 3:0",
  re: "0:0.4 0.5:0.9 2.3:0.8 3:0",
  rg: "0:0 0.5:1:out 1:0.1:in 1.96:0 2.06:1 3:0",
};

const CRUSH: Moves = {
  surge: "0:0 0.7:-1.5:out 1:1:in 1.2:0 1.9:0 2:2 2.4:2.4 3:0",
  sink: "0:0 0.7:-4.4:out 0.86:-4.7 1:1.5:in 1.2:0 1.9:0 2:-2:in 2.16:-3.8:out 2.5:-3.2 3:0",
  pitch: "0:0 0.7:-10:out 1:26:in 1.4:34:out 1.72:26 2:-14:in 2.16:-19:out 2.5:-14 3:0",
  bend: "0:0 0.7:-8:out 1:12:in 1.45:18 1.72:14 2:-12:in 2.16:-16:out 3:0",
  nod: "0:0 0.7:-8 1.4:14 2:4 3:0",
  gape: "0:0 0.7:10 1.2:42:out 1.9:42 2.2:10 2.6:26 3:0",
  rx: "0:7.4 0.7:6 1:8:in 1.3:2:out 1.75:-5 2:12:in 2.6:12 3:8",
  ry: "0:5 0.7:5 1:14:in 1.3:31:out 1.78:33 2:5:in 3:5",
  rz: "0:9 0.7:10.5 1:12 1.3:13.5:out 1.78:5 2:4.6 2.6:5 3:8.4",
  rw: "0:0 0.86:0 1:1 2.6:1 3:0",
  rf: "0:0 0.9:0 1.1:1 1.96:1 2:0.2 3:0",
  re: "0:0 1.2:0.8 2:0.8 3:0",
  fx: "1:0 1.2:-3:out 1.6:1.5 2:1",
  fy: "1:0 1.2:-1.5:out 1.6:3 2:0",
  burst: "1:0 1.12:0.12:in 1.55:1:out 1.8:0.92 2:0:in 2.06:-0.05:out 2.3:0",
};

const LEAP: Moves = {
  surge: "0:0 1:-1 1.2:2:out 2:0.5 3:0",
  sink: "0:0 0.7:-3.6:out 1:-1:in 1.3:0 1.9:0 2:-2 2.5:-4:out 3:-1",
  pitch: "0:0 1:4 1.25:20:out 1.7:4 2:-10 2.5:-13:out 3:0",
  bend: "0:0 1:6 1.3:12 1.7:-6 2:-8 3:0",
  gape: "0:0 1.2:22 2:6 3:0",
  rx: "0:7 1:2:in 1.3:14:out 2:11.5 2.6:11 3:8",
  ry: "0:5 1:7 1.3:21:out 1.7:14 2:5 3:5",
  rz: "0:9 1:11 1.3:10.5 2:8.6 3:8.4",
  rw: "0:0 0.6:1 2.6:1 3:0",
  rf: "0:0 1:0.4 1.3:0.8 1.8:0.4 2:0 3:0",
  re: "0:0 1.3:0.6 2:0.3 3:0",
  fx: "1:0 1.2:-5:out 1.65:3 2:2",
  fy: "1:0 1.2:-2.4:out 1.65:3.4 2:0.4",
};

const THROWN: Moves = {
  pitch: "0:0 0.12:30:out 0.6:46 9:46",
  bend: "0:0 0.1:-20:out 0.5:8 9:8",
  roll: "0:0 0.6:8 9:8",
  nod: "0:0 0.08:-30:out 0.3:16 9:10",
  gape: "0:0 0.08:44:out 9:34",
  rx: "0:8 0.12:17:out 0.5:13 9:12",
  ry: "0:8 0.12:20:out 0.5:25 9:23",
  rz: "0:9 0.3:13 9:14",
  rw: "0:1 9:1",
  rf: "0:0 0.1:0.8 9:0.8",
  re: "0:0.5 9:0.5",
  fx: "0:0 0.12:6:out 0.5:9 9:9",
  fy: "0:0 0.12:3:out 0.5:4 9:4",
  fw: "0:1 9:1",
};

const SAT: Moves = {
  surge: "0:-1 0.4:-1 0.62:1.5 0.75:0",
  sink: "0:-4.4 0.08:-6.4:in 0.16:-5.4:out 0.24:-6.3:in 0.4:-6 0.62:-1.8 0.75:0",
  pitch: "0:46 0.1:54:in 0.2:47:out 0.36:47 0.58:-10 0.75:0",
  bend: "0:8 0.1:-14:in 0.36:-8 0.58:-6 0.75:0",
  nod: "0:10 0.1:-26:in 0.25:4 0.6:-6 0.75:0",
  gape: "0:34 0.1:4:in 0.3:24 0.75:0",
  rx: "0:4 0.1:-10:in 0.34:-10 0.56:10:in 0.75:7.4",
  ry: "0:16 0.1:5:in 0.34:5 0.44:11 0.56:5:in 0.75:5",
  rz: "0:13 0.1:12.5 0.34:12.5 0.56:8.8 0.75:8.4",
  rw: "0:1 0.58:1 0.75:0",
  rf: "0:0.8 0.1:0.1 0.34:0.1 0.44:0.7 0.56:0 0.75:0",
  re: "0:0.5 0.1:0 0.75:0",
  fx: "0:9 0.36:7.5 0.6:0",
  fy: "0:4 0.1:1.4:in 0.36:0.4 0.6:0",
  fw: "0:1 0.44:1 0.6:0",
};

const PITCHED: Moves = {
  pitch: "0:0 0.12:-20:out 0.5:-32 9:-32",
  bend: "0:0 0.12:14:out 9:4",
  nod: "0:0 0.1:26:out 9:20",
  gape: "0:0 0.08:40:out 9:34",
  rx: "0:6 0.15:-1:out 9:6",
  ry: "0:7 0.15:18:out 0.5:16 9:14",
  rz: "0:9 0.2:15 9:14",
  rw: "0:1 9:1",
  rf: "0:0 0.1:0.8 9:0.6",
  re: "0:0.4 9:0.8",
  fx: "0:0 0.12:-5:out 9:-7",
  fy: "0:0 0.12:2:out 9:4",
  fw: "0:1 9:1",
};

const PLOUGHED: Moves = {
  surge: "0:1 0.4:0 0.75:0",
  sink: "0:-4 0.08:-6.2:in 0.16:-5.6:out 0.34:-6 0.6:-1.4 0.75:0",
  pitch: "0:-30 0.1:-16:in 0.34:-17 0.6:6 0.75:0",
  bend: "0:0 0.1:-6 0.34:-6 0.6:8 0.75:0",
  nod: "0:20 0.1:-4:in 0.34:4 0.6:10 0.75:0",
  gape: "0:34 0.1:4:in 0.3:18 0.75:0",
  rx: "0:9 0.1:15:out 0.4:13.5 0.75:7.4",
  ry: "0:12 0.1:5:in 0.75:5",
  rz: "0:13 0.1:12 0.4:11 0.75:8.4",
  rw: "0:1 0.6:1 0.75:0",
  rf: "0:0.6 0.1:0 0.75:0",
  re: "0:0.8 0.4:0.9 0.75:0",
  fx: "0:-7 0.3:-6 0.6:0",
  fy: "0:4 0.1:0:in 0.6:0",
  fw: "0:1 0.4:1 0.6:0",
};

const RUIN: Moves = {
  surge: "0:0 0.16:-2.4:out 0.95:2.5:in 3:2.6",
  sink: "0:0 0.16:1.2:out 0.5:-2.2 0.95:-6.2:in 1.05:-5.6:out 1.18:-6.4:in 3:-6.6",
  pitch: "0:0 0.16:20:out 0.45:12 0.95:-16:in 1.06:-12:out 1.2:-17:in 3:-18",
  roll: "0:0 0.45:-6 0.95:-24:in 1.08:-19:out 1.24:-26:in 3:-27",
  bend: "0:0 0.16:12:out 0.95:-12:in 3:-14",
  twist: "0:0 0.4:14 0.95:-8 3:-10",
  nod: "0:0 0.14:30:out 0.6:14 1.02:-22:in 1.14:-14:out 1.28:-24:in 3:-25",
  cock: "0:0 0.95:10 3:18",
  gape: "0:0 0.14:46:out 0.8:30 1.02:4:in 1.2:22:out 1.4:14 3:16",
  rx: "0:7 0.2:4:out 0.5:12 0.95:15:in 3:15",
  ry: "0:5 0.2:20:out 0.5:16 0.95:5:in 3:5",
  rz: "0:9 0.2:15:out 0.95:9 3:9",
  rw: "0:1 3:1",
  rf: "0:0 0.2:0.8 0.95:0.6 3:0.6",
  re: "0:0.4 0.95:1 3:1",
};

const TURNS: ReadonlySet<Part> = new Set(["yaw", "twist", "roll", "tilt", "look", "cock", "sway"]);
const PAIRED = ["x", "y", "z", "w", "f", "e", "g"] as const;

function mirrored(text: string): string {
  return text.replaceAll(/:(-?[\d.]+)/g, (_, value: string) => `:${-Number(value)}`);
}

function twoHanded(moves: Moves): Moves {
  const left = PAIRED.flatMap((part) => {
    const text = moves[`r${part}`];
    return text ? [[`l${part}`, part === "z" ? mirrored(text) : text]] : [];
  });
  return { ...(Object.fromEntries(left) as Moves), ...moves };
}

type Tracks = readonly (readonly [Part, readonly Key[]])[];
const scored = (moves: Moves): Tracks =>
  Object.entries(moves).map(([name, text]) => [name as Part, score(text)] as const);

const DEEDS = {
  attack0: scored(HOOK),
  attack1: scored(UPPER),
  attack2: scored(twoHanded(SLAM)),
  a: scored(HURL),
  b: scored(twoHanded(GRAB)),
  ult: scored(twoHanded(CRUSH)),
  leap: scored(twoHanded(LEAP)),
  thrown: scored(twoHanded(THROWN)),
  pitched: scored(twoHanded(PITCHED)),
  sat: scored(twoHanded(SAT)),
  ploughed: scored(twoHanded(PLOUGHED)),
  dead: scored(twoHanded(RUIN)),
};
type Deed = keyof typeof DEEDS;
type Scene = Deed | "calm" | "held" | "stun" | "drum";

const RAD = Math.PI / 180;
const WRIST = 5;
const ANKLE = 2.9;
const DOWN = new Vector3(0, -1, 0);
const SIDES = [
  { side: "R", s: 1, key: "r" },
  { side: "L", s: -1, key: "l" },
] as const;
type Flank = (typeof SIDES)[number];
const ARMS = SIDES.map(({ side, s }): Limb => ({
  upper: "arm" + side,
  lower: "fore" + side,
  end: "hand" + side,
  bend: new Vector3(-0.83, 0, 0.56 * s),
}));
const LEGS = SIDES.map(({ side, s }): Limb => ({
  upper: "thigh" + side,
  lower: "shin" + side,
  end: "foot" + side,
  bend: new Vector3(1, 0, 0.2 * s),
}));
const PACES: Paces = {
  walk: { long: 21, share: 0.62 },
  run: { long: 37, share: 0.35 },
  from: 12,
  to: 25,
};
const PAWS: readonly Paw[] = [
  { name: "handR", x: 7.4, z: 8.4, walk: 0, run: 0, lift: 3.6, reach: 9.5 },
  { name: "handL", x: 7.4, z: -8.4, walk: 0.5, run: 0.15, lift: 3.6, reach: 9.5 },
  { name: "footR", x: -5, z: 4.6, walk: 0.4, run: 0.5, lift: 2, reach: 8.5 },
  { name: "footL", x: -5, z: -4.6, walk: 0.9, run: 0.61, lift: 2, reach: 8.5 },
];
const LAZY = [
  [1.9, -0.8],
  [-1.7, -0.9],
  [-1.3, 0.3],
  [1.1, 0],
] as const;
const STACKS = [
  [-4, 5.9, 2.75],
  [-4, 5.3, -2.75],
] as const;
const HANGERS = [
  ["chainR", 4.2],
  ["chainL", 4.2],
  ["hook", 6],
] as const;
const ROPE: Omit<Hang, "long"> = { round: 0.4, pull: 90, drag: 1.1 };
const DRUM = { rise: 0.5, beats: 7, every: 0.155, fall: 0.5 } as const;
const DRUMMED = DRUM.rise + DRUM.beats * DRUM.every;
const SCATTER = [
  [-4.5, 6, 6, -38, -24, 20],
  [5.5, 3, 12, 64, 30, -26],
  [-7, 12, 7, 46, -58, 34],
  [3.5, 16, 13, -72, 44, -48],
  [-2, 21, 8, 36, 70, 62],
] as const;
const LOOSE = [
  "neck",
  "armR",
  "foreR",
  "armL",
  "mast",
  "tail",
  "reel",
  "pack",
  "crate",
  "high",
  "nape",
  "belly",
  "pecs",
  ...["heap", "sleeve"].flatMap((name) =>
    [0, 1, 2, 3].flatMap((i) => SIDES.map(({ side }) => name + i + side)),
  ),
];

interface Debris {
  name: string;
  at: Vector3;
  way: Vector3;
  turn: Quaternion;
  axis: Vector3;
  spin: number;
}

const euler = new Euler();
const turnBy = (roll: number, yaw: number, pitch: number, into = new Quaternion()) =>
  into.setFromEuler(euler.set(roll * RAD, yaw * RAD, pitch * RAD, "YZX"));

class Silverback implements Motion {
  readonly #rig: Rig;
  readonly #effects: Effects;
  readonly #gallop = new Gallop(PAWS, PACES);
  readonly #ease = new Settle<Posture>(0.05);
  readonly #sag = new Spring(150, 0.4);
  readonly #hurt = new Swing(80, 0.32);
  readonly #lean = new Swing(46, 0.5);
  readonly #lag = new Spring(62, 0.4);
  readonly #head = new Swing(130, 0.5);
  readonly #jaw = new Spring(220, 0.36);
  readonly #rattle = new Spring(420, 0.14);
  readonly #whip = new Swing(90, 0.12);
  readonly #ropes = HANGERS.map(([name, long]) => ({ name, long, bob: new Pendulum() }));
  readonly #rams: readonly Piston[];
  readonly #fans: { name: string; axis: Vector3 }[];
  readonly #was = new Vector3();
  readonly #pace = new Vector3();
  readonly #trails = { r: {}, l: {} };
  #wreck: Debris[] | null = null;
  #scene: Scene = "calm";
  #at = 0;
  #last = -1;
  #face = 0;
  #clock = 0;
  #calm = 0;
  #moving = 0;
  #proud = 0;
  #rose = false;
  #roar = 9;
  #blown = 0;
  #smoke = 0;
  #dice = 19;
  #glance = new Vector3();
  #glancing = 0;
  #aloft = false;
  #known = false;

  constructor(rig: Rig, effects: Effects) {
    this.#rig = rig;
    this.#effects = effects;
    this.#rams = SIDES.map(({ side }) => new Piston(rig, "bicep" + side, "tendon" + side));
    this.#fans = Object.keys(rig.bones)
      .filter((name) => name.startsWith("fan"))
      .map((name) => {
        const axis = rig.spot(name, new Vector3()).sub(rig.place(name).at).normalize();
        return { name, axis };
      });
  }

  reset(): void {
    this.#known = false;
    this.#gallop.reset();
    this.#ease.reset();
    this.#scene = "calm";
    this.#wreck = null;
    for (const { bob } of this.#ropes) bob.reset();
  }

  flinch(face: number, power: number): void {
    const by = clamp(power / 45, 0.3, 2.4);
    const way = wrapTurn(face - this.#face);
    const [ahead, right] = [Math.cos(way), Math.sin(way)];
    this.#hurt.kick(right * by * 130, right * by * 100, -ahead * by * 185);
    this.#sag.kick(-by * 10);
    this.#rattle.kick(by * 3.4);
    this.#jaw.kick(by * 220);
    this.#whip.kick(right * by * 110, 0, -ahead * by * 110);
    if (this.#scene !== "calm" || by < 0.9) return;
    const near = right > 0 ? "R" : "L";
    this.#gallop.hop("hand" + near, 0.2, 2.6);
    this.#gallop.hop("foot" + (near === "R" ? "L" : "R"), 0.24, 1.6);
  }

  pose(stance: Stance, secs: number): void {
    this.#clock += secs;
    this.#measure(stance, secs);
    this.#enter(stance, secs);
    const pose = this.#posture(stance, secs);
    this.#trunk(pose, stance, secs);
    this.#limbs(pose, stance, secs);
    this.#cargo(pose, stance, secs);
    this.#hang(stance, secs);
    if (this.#scene === "dead") this.#falls(stance, secs);
    this.#breathes(stance, secs);
    this.#sparks(stance);
    this.#lamps(stance);
    this.#last = this.#at;
  }

  #roll(low = 0, high = 1): number {
    this.#dice = (Math.imul(this.#dice, 1664525) + 1013904223) | 0;
    return mix(low, high, (this.#dice >>> 8) / 16777216);
  }

  #passed(at: number): boolean {
    return this.#last < at && this.#at >= at;
  }

  #measure({ x, z, face, full, size }: Stance, secs: number): void {
    if (!this.#known) {
      this.#was.set(x, 0, z);
      this.#pace.set(0, 0, 0);
      this.#face = face;
      this.#proud = full >= 0.75 ? 1 : 0;
      this.#rose = full >= 0.75;
      this.#known = true;
    }
    if (secs <= 0) return;
    const now = new Vector3(x, 0, z).sub(this.#was).divideScalar(secs);
    const pull = now.clone().sub(this.#pace);
    this.#pace.lerp(now, 1 - Math.exp(-22 * secs));
    const spin = wrapTurn(face - this.#face) / secs;
    const speed = this.#pace.length() / size;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const ahead = clamp((pull.x * c + pull.z * s) / size, -30, 30);
    const free = this.#scene === "calm" ? 1 : 0.3;
    this.#lean.to(clamp(spin * speed * 0.09, -11, 11), 0, ahead * 1.9 * free, secs);
    this.#lag.to(-ahead * 0.34 * free, secs);
    this.#moving = chase(this.#moving, ease(speed / 9), 9, secs);
    this.#proud = chase(this.#proud, full >= 0.75 ? 1 : 0, 3, secs);
    this.#was.set(x, 0, z);
    this.#face = face;
    this.#roar += secs;
    if (full >= 0.75 && !this.#rose) {
      this.#roar = 0;
      this.#calm = 99;
    }
    this.#rose = full >= 0.75 || (this.#rose && full > 0.7);
  }

  #sceneOf({ act, step, marks, fallen, out }: Stance): Scene {
    if (out > 0 || fallen > 0) return "dead";
    const ahead = this.#pace.x * Math.cos(this.#face) + this.#pace.z * Math.sin(this.#face) > 0;
    if (marks & MARK.flung)
      return this.#scene === "thrown" || this.#scene === "pitched"
        ? this.#scene
        : ahead
          ? "pitched"
          : "thrown";
    if (marks & MARK.down)
      return this.#scene === "pitched" || this.#scene === "ploughed" ? "ploughed" : "sat";
    if (marks & MARK.held) return "held";
    if (marks & MARK.stun) return "stun";
    if (act === "attack") return (["attack0", "attack1", "attack2"] as const)[step % 3]!;
    if (act === "eat") return "attack0";
    if (act !== "none") return act;
    if (this.#scene === "drum" && this.#at < DRUMMED + DRUM.fall && this.#moving < 0.2)
      return "drum";
    return this.#calm > 9 && this.#moving < 0.1 ? "drum" : "calm";
  }

  #enter(stance: Stance, secs: number): void {
    const scene = this.#sceneOf(stance);
    const { act } = stance;
    const { windup, hold, recover } = beatOf(stance);
    this.#calm = scene === "calm" && this.#moving < 0.1 ? this.#calm + secs : 0;
    if (scene !== this.#scene) {
      this.#scene = scene;
      this.#last = -1;
      this.#at = 0;
      this.#steps(windup);
    } else this.#at += secs;
    if (scene === "dead") this.#at = stance.fallen;
    else if (act !== "none" && scene in DEEDS && !(stance.marks & (MARK.flung | MARK.down)))
      this.#at = windup + (act === "b" || act === "ult" || act === "leap" ? hold : 0) + recover;
  }

  #steps(windup: number): void {
    if (windup > 0.9) return;
    const secs = { attack0: 0.18, attack1: 0.18, attack2: 0.33, b: 0.24 }[this.#scene as string];
    if (!secs) return;
    this.#gallop.hop("footR", secs, 1.4);
    this.#gallop.hop("footL", secs * 0.86, 1.4);
    if (this.#scene === "attack0") this.#gallop.hop("handL", secs * 0.94, 1.6);
    if (this.#scene === "attack1") this.#gallop.hop("handR", secs * 0.94, 1.6);
  }

  #posture(stance: Stance, secs: number): Posture {
    const pose = this.#roams(stance, secs);
    const scene = this.#scene;
    if (scene === "stun") this.#dazed(pose);
    else if (scene === "held") this.#struggles(pose);
    else if (scene === "drum") this.#drums(pose);
    else if (scene !== "calm") this.#acts(pose, DEEDS[scene]);
    if (scene === "b" && stance.prey && this.#at >= 0.8 && this.#at <= 2.04)
      this.#clutch(pose, stance);
    return this.#ease.into(pose, scene, secs);
  }

  #roams({ parts, full }: Stance, secs: number): Posture {
    const pose: Posture = { ...CALM };
    const { phase, rush } = this.#gallop;
    const wave = (at: number, times = 1) => Math.cos(TAU * times * (phase - at));
    const [walk, run] = [this.#moving * (1 - rush), this.#moving * rush];
    const rest = 1 - this.#moving;
    const proud = ease(this.#proud);
    const weak = clamp((0.4 - full) * 3, 0, 1) * (1 - run);
    const breath = Math.sin(this.#clock * mix(1.7, 1.3, proud)) * mix(1, 1.7, proud);
    const idle = this.#idles(rest, secs);
    const roar = ease(this.#roar * 7) * (1 - ease((this.#roar - 0.8) * 2.4));
    pose.pitch =
      walk * 1.5 * wave(0.1, 2) + run * (-8 * wave(0.24) - 2) + rest * breath * 0.5 + proud * 6;
    pose.pitch += roar * 7 - weak * 3;
    pose.bend = run * 7 * wave(0.97) + rest * breath * 1.1 + proud * 3 + roar * 7;
    pose.sink = walk * (-0.5 * wave(0.1, 2) - 0.5) + run * (-0.8 * wave(0.22, 2) - 1);
    pose.sink += rest * (breath * 0.18 - 0.3) + proud * 0.8 - weak * 0.9;
    pose.surge = run * 1.1 * wave(0.9);
    pose.yaw = walk * 5 * wave(0.4) + run * 3 * wave(0.55) + idle * 5;
    pose.twist = walk * 10 * wave(0) + run * 8 * wave(0.02) - idle * 10;
    pose.tilt = (walk * 2.5 * wave(0.3) + run * 2 * wave(0.12)) * (1 + parts * 0.05);
    pose.roll = idle * 2 + (parts >= 10 ? Math.sin(this.#clock * 0.9) * 2.4 : 0);
    pose.sway = walk * 0.8 * wave(0.28) + idle * 0.7;
    pose.nod = run * 5 * wave(0.36) + rest * this.#glance.y + proud * 4 + roar * 16 - weak * 7;
    pose.look = rest * this.#glance.x;
    pose.cock = rest * this.#glance.z;
    pose.gape = run * (6 + 5 * wave(0.3)) + proud * (4 + 2 * breath) + roar * 44;
    PAWS.forEach((paw, i) => {
      const [x, z] = LAZY[i]!;
      const s = i % 2 ? -1 : 1;
      const wide = i < 2 ? proud * 1.1 : proud * 0.5;
      paw.x = (i < 2 ? 7.4 : -5) + idle * x - (i < 2 ? proud * 0.8 : 0);
      paw.z = s * ((i < 2 ? 8.4 : 4.6) + z * idle * s + wide * (1 - run * 0.6));
    });
    return pose;
  }

  #idles(rest: number, secs: number): number {
    this.#glancing -= secs;
    if (this.#glancing < 0) {
      this.#glancing = this.#roll(0.9, 2.8);
      this.#glance.set(this.#roll(-30, 30), this.#roll(-7, 9), this.#roll(-9, 9));
    }
    const lean = Math.sin(this.#clock * 0.23 + 0.9);
    return rest * clamp(lean * 3, -1, 1);
  }

  #acts(pose: Posture, tracks: Tracks): void {
    for (const name of ["yaw", "twist", "pitch", "sink", "bend", "tilt", "surge"] as const)
      pose[name] *= 0.3;
    for (const [name, keys] of tracks) {
      const value = track(this.#at, keys);
      pose[name] = TURNS.has(name) || name === "nod" ? pose[name] + value : value;
    }
  }

  #dazed(pose: Posture): void {
    const at = this.#at;
    const dip = ease(at * 9);
    pose.sink -= dip * 2;
    pose.pitch -= dip * 5;
    pose.nod += dip * (9 * Math.sin(at * 12) - 12);
    pose.look += dip * 24 * Math.cos(at * 12);
    pose.cock += dip * 16 * Math.sin(at * 12 + 0.8);
    pose.roll += dip * 6 * Math.sin(at * 8);
    pose.gape += dip * 26;
  }

  #struggles(pose: Posture): void {
    const at = this.#clock;
    pose.pitch += 26 + 6 * Math.sin(at * 13);
    pose.roll += 9 * Math.sin(at * 11);
    pose.twist += 16 * Math.sin(at * 9);
    pose.look += 24 * Math.sin(at * 8);
    pose.gape += 30 + 14 * Math.sin(at * 17);
    for (const { s, key } of SIDES) {
      pose[`${key}x`] = 8 + 5 * Math.sin(at * 12 + s);
      pose[`${key}y`] = 14 + 5 * Math.cos(at * 14 + s * 2);
      pose[`${key}z`] = s * 13;
      pose[`${key}w`] = 1;
      pose[`${key}f`] = 0.8;
      pose[`${key}e`] = 0.6;
    }
    pose.fw = 1;
    pose.fx = 2.4 * Math.sin(at * 15);
    pose.fy = -1.4;
  }

  #drums(pose: Posture): void {
    const at = this.#at;
    const up = ease(at / DRUM.rise) * (1 - ease((at - DRUMMED) / DRUM.fall));
    const load = ease(at * 5) * (1 - ease((at - 0.14) * 6));
    const beat = (at - DRUM.rise) / DRUM.every;
    pose.pitch = mix(pose.pitch, 37, up) - load * 7;
    pose.bend = mix(pose.bend, 13, up);
    pose.sink = mix(pose.sink, 2.4, up) - load * 2.4;
    pose.surge = up * 2.4;
    pose.yaw *= 1 - up;
    pose.twist *= 1 - up;
    pose.nod = up * 16;
    pose.look *= 1 - up;
    pose.gape = up * 38;
    for (const { s, key } of SIDES) {
      const phase = beat - (s > 0 ? 0 : 1);
      const hit = beat > 0 && beat < DRUM.beats ? Math.abs(Math.sin((phase * Math.PI) / 2)) : 0.5;
      const spot = this.#onChest(pose, 7.6 + hit * 5, 12.6 + hit * 2, s * (8 + hit * 3.4));
      const share = ease((at - 0.12) * 4) * (1 - ease((at - DRUMMED - 0.1) * 4));
      pose[`${key}x`] = mix(10, spot.x, share);
      pose[`${key}y`] = mix(WRIST, spot.y, share);
      pose[`${key}z`] = mix(s * 8.4, spot.z, share);
      pose[`${key}w`] = ease(at * 8) * (1 - ease((at - DRUMMED - DRUM.fall + 0.1) * 10));
      pose[`${key}f`] = share;
      pose[`${key}e`] = share * 0.3;
    }
    pose.twist += beat > 0 && beat < DRUM.beats ? up * 9 * Math.cos((beat * Math.PI) / 2) : 0;
  }

  #onChest(pose: Posture, x: number, y: number, z: number): Vector3 {
    const hips = turnBy(pose.roll, pose.yaw, pose.pitch);
    const chest = turnBy(pose.tilt, pose.twist, pose.bend);
    return new Vector3(x + 2.6, y - 11.8, z)
      .applyQuaternion(chest)
      .add(new Vector3(2.2, 2.2, 0))
      .applyQuaternion(hips)
      .add(new Vector3(pose.surge - 4.8, pose.sink + 9.6, pose.sway));
  }

  #clutch(pose: Posture, stance: Stance): void {
    const { x, y, z } = inward(stance, stance.prey!, new Vector3());
    const share = ease((this.#at - 0.8) / 0.2);
    for (const { s, key } of SIDES) {
      pose[`${key}x`] = mix(pose[`${key}x`], x - 0.5, share);
      pose[`${key}y`] = mix(pose[`${key}y`], y - 1.5, share);
      pose[`${key}z`] = mix(pose[`${key}z`], z + s * 6.6, share);
    }
  }

  #trunk(pose: Posture, stance: Stance, secs: number): void {
    const { bones } = this.#rig;
    const hurt = this.#hurt.to(0, 0, 0, secs);
    const lean = this.#lean.value;
    const sag = clamp(this.#sag.to(0, secs), -4, 3);
    const pitch = pose.pitch + hurt.z * 0.5 + lean.z;
    const lag = clamp(this.#lag.value, -2.6, 2.6);
    bones.hips!.position.x += pose.surge - hurt.z * 0.1 + lag;
    bones.hips!.position.y += pose.sink + sag * 0.5 - Math.abs(lag) * 0.55;
    bones.hips!.position.z += pose.sway + lean.x * 0.05;
    turnBy(
      pose.roll + hurt.x * 0.4 + lean.x,
      pose.yaw + hurt.y * 0.3,
      pitch,
      bones.hips!.quaternion,
    );
    turnBy(
      pose.tilt + hurt.x * 0.6,
      pose.twist + hurt.y * 0.7,
      pose.bend + hurt.z * 0.5 + sag * 0.6,
      bones.chest!.quaternion,
    );
    const steady = this.#scene === "dead" ? 0 : 1;
    const { x, z, face, aimX, aimZ, act } = stance;
    const aim = act === "none" ? 0 : wrapTurn(Math.atan2(aimZ - z, aimX - x) - face) / RAD;
    const turned =
      -0.74 * steady * (pose.yaw + pose.twist) + pose.look - clamp(aim, -40, 40) * 0.6 * steady;
    const whip = this.#whip.to(0, 0, 0, secs);
    const head = this.#head.to(
      pose.cock - 0.6 * steady * (pose.tilt + pose.roll) + whip.x * 0.5,
      clamp(turned, -62, 62),
      -0.72 * steady * (pitch + pose.bend) + pose.nod + whip.z * 0.4,
      secs,
    );
    turnBy(head.x * 0.4, head.y * 0.45, head.z * 0.45, bones.neck!.quaternion);
    turnBy(head.x * 0.6, head.y * 0.55, head.z * 0.55, bones.head!.quaternion);
    turnBy(0, 0, -clamp(this.#jaw.to(pose.gape, secs), -3, 48), bones.jaw!.quaternion);
  }

  #limbs(pose: Posture, stance: Stance, secs: number): void {
    const { size, lift, act, x, z, face } = stance;
    const walker = { x, z, face, vx: this.#pace.x, vz: this.#pace.z };
    const aloft = lift > 0.4;
    const landed = this.#aloft && !aloft;
    if (landed) {
      this.#gallop.plant();
      this.#sag.kick(-26);
      this.#rattle.kick(7);
    }
    const plants = this.#gallop.step(walker, size, secs, act === "none" && !aloft);
    for (const plant of plants)
      if (landed || plant.struck) this.#trod(plant, stance, landed ? 2 : 1);
    this.#aloft = aloft;
    SIDES.forEach((flank, i) => {
      const { side, s, key } = flank;
      const high = pose[`${key}w`] * ease((pose[`${key}y`] - 17) / 14);
      turnBy(s * high * 12, 0, high * 26, this.#rig.bones["gird" + side]!.quaternion);
      this.#foot(LEGS[i]!, flank, pose, stance, plants[i + 2]!, aloft);
      this.#hand(ARMS[i]!, flank, pose, stance, plants[i]!, aloft);
    });
    for (const ram of this.#rams) ram.aim();
  }

  #foot(limb: Limb, { s }: Flank, pose: Posture, stance: Stance, plant: Plant, aloft: boolean) {
    const loose = aloft ? 1 : clamp(pose.fw, 0, 1);
    const goal = inward(stance, plant.at, new Vector3());
    goal.y += ANKLE;
    goal.lerp(new Vector3(pose.fx - 5 + s * 0.8, pose.fy + ANKLE, s * 4.6), loose);
    const tip = reach(this.#rig, limb, goal, new Vector3(1, 0.1, 0.2 * s));
    const toe = mix(plant.aloft ? -14 * Math.sin(Math.PI * plant.swing) : 0, -18, loose);
    const yaw = (-wrapTurn(plant.face - stance.face) / RAD) * (1 - loose);
    level(this.#rig, limb.end, turnBy(0, yaw, toe));
    if (loose > 0.5) this.#carry(limb.end, stance, tip, ANKLE);
  }

  #hand(
    limb: Limb,
    { side, s, key }: Flank,
    pose: Posture,
    stance: Stance,
    plant: Plant,
    aloft: boolean,
  ): void {
    const { bones } = this.#rig;
    const share = aloft ? 1 : clamp(pose[`${key}w`], 0, 1);
    const goal = inward(stance, plant.at, new Vector3());
    goal.y += WRIST;
    goal.lerp(new Vector3(pose[`${key}x`], pose[`${key}y`], pose[`${key}z`]), share);
    goal.y = Math.max(goal.y, WRIST - stance.lift / stance.size);
    const flare = pose[`${key}e`];
    const elbow = new Vector3(mix(-0.83, -0.35, flare), 0.55 * flare, mix(0.56, 0.8, flare) * s);
    const tip = reach(this.#rig, limb, goal, elbow);
    const hand = bones[limb.end]!;
    const swing = plant.aloft ? Math.sin(Math.PI * plant.swing) : 0;
    const yaw = -wrapTurn(plant.face - stance.face) / RAD;
    level(this.#rig, limb.end, turnBy(0, yaw * (1 - share), swing * -34 * (1 - share)));
    const straight = new Quaternion().setFromUnitVectors(DOWN, hand.position.clone().normalize());
    hand.quaternion.slerp(straight, clamp(pose[`${key}f`], 0, 1));
    const grip = clamp(pose[`${key}g`], 0, 1);
    turnBy(0, 0, grip * 42, bones["fing" + side]!.quaternion);
    turnBy(-s * grip * 40, 0, 0, bones["thumb" + side]!.quaternion);
    if (share > 0.5) this.#carry(limb.end, stance, tip, WRIST);
  }

  #carry(name: string, stance: Stance, tip: Vector3, high: number): void {
    const at = outward(stance, tip.setY(Math.max(0, tip.y - high)), new Vector3());
    this.#gallop.carry(name, at, stance.face);
  }

  #trod({ paw, at }: Plant, stance: Stance, power: number): void {
    const { size } = stance;
    const hand = paw.name.startsWith("hand");
    const weight = (hand ? 1.15 : 0.85) * (0.55 + this.#gallop.rush * 0.5) * power;
    this.#effects.puff({
      x: at.x,
      y: 0.8,
      z: at.z,
      size: (2.6 + 3 * weight) * size,
      driftX: this.#pace.x * 0.12,
      driftZ: this.#pace.z * 0.12,
      secs: 1.4,
      tone: "earth",
    });
    this.#effects.thud(at.x, at.z, weight * size * 0.8);
    this.#sag.kick(-6 * weight);
    this.#rattle.kick(1.3 * weight);
    if (power > 1 || (hand && this.#proud > 0.5 && this.#gallop.rush > 0.6))
      this.#effects.scar({ x: at.x, z: at.z, size: (4 + weight * 2) * size, kind: "crack" });
  }

  #cargo(pose: Posture, stance: Stance, secs: number): void {
    const { bones } = this.#rig;
    const rattle = this.#rattle.to(0, secs);
    const { burst } = pose;
    for (const { side, s } of SIDES) {
      for (let i = 0; i < 5; i++) {
        const bone = bones[`heap${i}${side}`]!;
        const by = rattle * (i % 2 ? -1 : 1) * (0.5 + i * 0.2);
        const [ahead, up, out, roll, yaw, pitch] = SCATTER[i]!;
        bone.position.x += burst * ahead * (s > 0 ? 1 : -0.7);
        bone.position.y += Math.abs(rattle) * (0.2 + i * 0.1) + burst * up;
        bone.position.z += s * burst * out;
        turnBy(by * 5 + burst * s * roll, burst * yaw, by * 3 + burst * pitch, bone.quaternion);
      }
      for (let i = 0; i < 4; i++) {
        const bone = bones[`sleeve${i}${side}`]!;
        const loose = burst * (0.4 + i * 0.2);
        bone.position.y += loose * (i % 2 ? -2.6 : 2.2);
        bone.position.z += s * loose * 4;
        const twist = rattle * (i % 2 ? 1.6 : -1.6);
        turnBy(twist + loose * 14, loose * s * 16, rattle * (i - 1.5) + loose * 9, bone.quaternion);
      }
    }
    ["mid", "high", "nape"].forEach((name, i) => {
      bones[name]!.position.x -= burst * (1.6 + i * 0.5);
      bones[name]!.position.y += burst * (0.3 + i * 0.9);
      turnBy(burst * (i - 1) * 7, 0, burst * -8, bones[name]!.quaternion);
    });
    this.#crated(pose);
    const effort = 0.35 + this.#moving * 0.4 + (stance.act === "none" ? 0 : 0.6);
    this.#blown += secs * 26 * (effort + this.#proud * 0.5);
    this.#fans.forEach(({ name, axis }, i) => {
      bones[name]!.quaternion.setFromAxisAngle(axis, this.#blown * (1 + i * 0.13));
    });
    const whip = this.#whip.value;
    turnBy(
      whip.x * 0.3 + rattle * 2,
      0,
      whip.z * 0.3 + this.#lean.value.z * -0.8,
      bones.mast!.quaternion,
    );
  }

  #crated(pose: Posture): void {
    const bone = this.#rig.bones.crate;
    if (!bone || this.#scene !== "a") return;
    const hand = this.#rig.place("handR");
    const gird = this.#rig.place("girdR");
    const home = bone.position.clone().applyQuaternion(gird.turn).add(gird.at);
    const held = new Vector3(0, -6, 0).applyQuaternion(hand.turn).add(hand.at);
    const at = home.lerp(held, pose.crate).sub(gird.at);
    const back = gird.turn.clone().invert();
    bone.position.copy(at.applyQuaternion(back));
    const turn = hand.turn.clone().multiply(turnBy(0, 90, 0));
    bone.quaternion.slerp(back.multiply(turn), pose.crate);
    if (this.#at >= 1) bone.scale.setScalar(Math.max(0.0001, ease((this.#at - 1.5) * 2)));
  }

  #hang(stance: Stance, secs: number): void {
    const { size } = stance;
    for (const { name, long, bob } of this.#ropes) {
      const { at } = this.#rig.place(name);
      const hook = outward(stance, at, new Vector3());
      const end = bob.step(hook, { ...ROPE, long: long * size, round: ROPE.round * size }, secs);
      const way = inward(stance, end, new Vector3()).sub(at).normalize();
      level(this.#rig, name, new Quaternion().setFromUnitVectors(DOWN, way));
    }
  }

  #falls(stance: Stance, secs: number): void {
    if (this.#at < 0.95) return;
    const rig = this.#rig;
    this.#wreck ??= LOOSE.filter((name) => rig.bones[name]).map((name): Debris => {
      const { at, turn } = rig.place(name);
      const way = new Vector3(at.x * 0.7, 0, at.z).normalize().multiplyScalar(this.#roll(3, 11));
      way.y = this.#roll(5, 15);
      const axis = new Vector3(this.#roll(-1, 1), this.#roll(-1, 1), this.#roll(-1, 1)).normalize();
      return { name, at, way, turn, axis, spin: this.#roll(0.6, 3.2) };
    });
    for (const each of this.#wreck) {
      const { name, at, way, turn, axis } = each;
      way.y -= 46 * secs;
      at.addScaledVector(way, secs);
      if (at.y < 1.4) {
        if (way.y < -12) this.#thumps(stance, at);
        at.y = 1.4;
        way.set(way.x * 0.5, way.y * -0.22, way.z * 0.5);
        each.spin *= 0.35;
      }
      turn.premultiply(new Quaternion().setFromAxisAngle(axis, each.spin * secs));
      const bone = rig.bones[name]!;
      const held = rig.place(bone.parent!.name);
      const back = held.turn.invert();
      bone.position.copy(at).sub(held.at).applyQuaternion(back);
      bone.quaternion.copy(back).multiply(turn);
    }
  }

  #thumps(stance: Stance, at: Vector3): void {
    const { x, z } = outward(stance, at, new Vector3());
    this.#effects.puff({ x, y: 1, z, size: 6 * stance.size, secs: 1.8, tone: "earth" });
    this.#effects.thud(x, z, 0.5);
  }

  #breathes(stance: Stance, secs: number): void {
    const roars = this.#roar < 0.9 || (this.#scene === "ult" && this.#at < 1);
    const works = this.#moving > 0.6 || this.#scene !== "calm";
    this.#smoke -= secs;
    if (this.#smoke > 0 || this.#scene === "dead") return;
    this.#smoke = roars ? 0.05 : works ? 0.16 : this.#proud > 0.5 ? 0.35 : 1.1;
    const [x, y, z] = STACKS[this.#roll() > 0.5 ? 0 : 1];
    const at = this.#rig.bones.hips!.localToWorld(new Vector3(x, y, z));
    this.#effects.puff({
      x: at.x,
      y: at.y,
      z: at.z,
      size: (roars ? 5.5 : works ? 2.8 : 1.8) * stance.size,
      driftX: stance.vx * 0.25,
      driftY: roars ? 26 : 11,
      driftZ: stance.vz * 0.25,
      secs: roars ? 1.6 : 1.1,
      tone: "smoke",
    });
  }

  #sparks(stance: Stance): void {
    const { size } = stance;
    const spot = (name: string) => this.#rig.spot(name, new Vector3());
    const swings: Partial<Record<Scene, readonly [from: number, keys: readonly ("r" | "l")[]]>> = {
      attack0: [0.5, ["r"]],
      attack1: [0.5, ["l"]],
      attack2: [0.66, ["r", "l"]],
      ult: [1.75, ["r", "l"]],
    };
    const [from, keys] = swings[this.#scene] ?? [9, []];
    if (this.#at > from && this.#at < from + 0.75)
      for (const key of keys)
        this.#effects.trail(
          this.#trails[key],
          spot(key === "r" ? "fistR" : "fistL"),
          3.4 * size,
          "dust",
        );
    if (this.#scene === "a" && this.#passed(0.26)) {
      const { x, y, z } = spot("fistR");
      this.#effects.sparks({ x, y, z, dirY: 0.4, spread: 1.4, speed: 30, count: 18, size: 1 });
      this.#rattle.kick(5);
    }
    if (
      (this.#scene === "attack2" && this.#passed(1)) ||
      (this.#scene === "drum" && this.#passed(DRUMMED + 0.42))
    )
      for (const name of ["fistR", "fistL"]) {
        const { x, z } = spot(name);
        this.#effects.puff({ x, y: 1, z, size: 7 * size, secs: 1.6, tone: "earth" });
        this.#effects.scar({ x, z, size: 6 * size, kind: "crack" });
      }
    if (this.#scene === "ult" && this.#passed(2)) this.#quakes(stance);
    if (this.#scene === "drum")
      for (let i = 0; i < DRUM.beats; i++)
        if (this.#passed(DRUM.rise + i * DRUM.every)) {
          this.#rattle.kick(2.4);
          this.#effects.thud(stance.x, stance.z, 0.7 * size);
        }
    if (this.#scene === "dead" && this.#passed(0.95)) {
      const { x, z } = spot("chest");
      this.#effects.puff({ x, y: 2, z, size: 18 * size, secs: 2.6, tone: "earth" });
      this.#effects.scar({ x, z, size: 16 * size, kind: "crater" });
      this.#effects.thud(x, z, 4 * size);
    }
  }

  #quakes({ x, z, size }: Stance): void {
    this.#effects.shock(x, 0, z, 36 * size);
    for (const name of ["fistR", "fistL"]) {
      const fist = this.#rig.spot(name, new Vector3());
      const [dirX, dirZ] = [(fist.x - x) / (20 * size), (fist.z - z) / (20 * size)];
      const at = { x: fist.x, z: fist.z };
      this.#effects.scar({ ...at, size: 13 * size, kind: "crack" });
      this.#effects.rubble({
        ...at,
        y: 2,
        dirX,
        dirY: 1,
        dirZ,
        spread: 1,
        speed: 44,
        count: 16,
        size: 1.4 * size,
      });
      this.#effects.puff({
        ...at,
        y: 5,
        size: 13 * size,
        driftX: dirX * 26,
        driftY: 9,
        driftZ: dirZ * 26,
        secs: 2.4,
      });
    }
  }

  #lamps({ fallen }: Stance): void {
    const failing = Math.sin(fallen * 61) + Math.sin(fallen * 37) > fallen * 2.4 - 0.6;
    const roar = this.#roar < 0.9 ? 0.8 : 0;
    this.#rig.coat.bright.value =
      this.#scene === "dead"
        ? Number(failing && fallen < 1.3)
        : this.#scene === "stun"
          ? 0.6 + 0.4 * Math.sign(Math.sin(this.#clock * 47))
          : 1 + this.#proud * 0.5 + roar;
  }
}

export const futo: Mover = (rig, effects) => new Silverback(rig, effects);
