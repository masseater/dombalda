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
import { actionOf } from "#/heroes/index.ts";
import { lotsNear, MARK, nearestIn } from "#/rules/index.ts";
import type { Act, Lot } from "#/rules/index.ts";
import { beatOf } from "./beat.ts";
import { Hoard } from "./hoard.ts";
import type { Hoarding } from "./hoard.ts";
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
  rx: 7.8,
  ry: 5,
  rz: 10,
  rw: 0,
  rf: 0,
  re: 0,
  rg: 0,
  lx: 7.8,
  ly: 5,
  lz: -10,
  lw: 0,
  lf: 0,
  le: 0,
  lg: 0,
  fx: 0,
  fy: 0,
  fw: 0,
  fs: 0,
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
  rx: "0:7 0.22:2.6:out 0.62:-13:out 0.82:-9:in 1:9:even 1.14:17:out 1.34:17 2:8",
  ry: "0:6 0.22:28.6:out 0.62:28 0.82:30 1:31 1.14:24:in 1.34:12:out 2:5",
  rz: "0:9 0.22:8.6:out 0.62:13 1:5.5 1.14:1.5 1.34:-5:out 2:7.5",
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
  surge: "0:0 0.36:-1.6:out 0.8:-0.6 1:1.6:in 1.25:0 1.85:0 2:2:in 2.5:2.4 3:0",
  sink: "0:0 0.36:-2:out 0.84:-5:out 1:2:in 1.25:0 1.85:0 2:-2.4:in 2.14:-4.2:out 2.5:-3.6 3:0",
  pitch: "0:0 0.36:15:out 0.84:-4 1:26:in 1.45:40:out 1.74:34 2:-14:in 2.14:-20:out 2.5:-15 3:0",
  bend: "0:0 0.36:9:out 0.84:-5 1:12:in 1.5:27 1.76:24 2:-13:in 2.14:-17:out 2.6:-9 3:0",
  nod: "0:0 0.36:20:out 0.84:10 1.3:18 1.7:-8 2:4 2.5:-4 3:0",
  gape: "0:0 0.3:48:out 0.84:44 1.2:30 1.7:48:out 2:14:in 2.6:26 3:0",
  rx: "0:7.8 0.36:2.4:out 0.84:3.4 1:9:in 1.35:3:out 1.74:-6 2:13:in 2.5:12.6 2.75:10 3:7.8",
  ry: "0:5 0.36:13.5:out 0.84:8.5 1:14:in 1.35:31:out 1.74:33 2:5:in 2.5:5 2.75:9:out 3:5",
  rz: "0:10 0.36:17.4:out 0.84:15.4 1:13.5:in 1.35:14:out 1.74:9 2:7.6:in 2.5:8 2.75:11 3:10",
  rw: "0:0 0.1:1 2.8:1 3:0",
  rf: "0:0 0.3:0.9 0.84:0.6 1.1:1 1.96:1 2:0.2 3:0",
  re: "0:0 0.36:1 1.2:0.9 2:0.9 3:0",
  rg: "0:0 0.36:0.8 0.9:0.1 3:0",
  fx: "1:0 1.2:-5:out 1.55:-8 1.78:-7.4 2:2:in 3:0",
  fy: "1:0 1.2:-2:out 1.55:2.6 1.78:3.4 2:0:in",
  fs: "1:0 1.24:0.4 1.6:0.62 1.84:0.5 2:0",
  burst: "0.9:0 1.3:0.16:out 1.7:0.2 2:0:in 2.06:-0.05:out 2.3:0",
};

const EAT: Moves = {
  surge: "0:0 0.45:-2.2:out 1:3.2:in 1.14:2.4 1.5:-4.8:out 1.9:-4 2.5:-1.5 3:0",
  sink: "0:0 0.45:-2:out 1:-0.6:in 1.14:-2.6 1.5:-3.6:out 2:-3.2 2.4:-1.8 3:0",
  pitch: "0:0 0.45:-4:out 1:7:in 1.14:2 1.5:15:out 2:12 2.4:6 3:3",
  bend: "0:0 0.45:-5 1:4:in 1.5:13:out 2:10 2.4:2 3:0",
  twist: "0:0 0.45:8 1:0 1.14:4 1.4:-9:out 2:0 3:0",
  tilt: "1:0 1.5:6:out 2:2 3:0",
  nod: "0:0 0.45:8 1:6 1.5:30:out 1.9:40 2.3:38 2.42:4:in 2.58:22:out 2.8:-4 3:0",
  gape: "0:4 0.6:14 1:32 1.5:26 1.94:48:out 2.3:48 2.42:3:in 2.6:18 2.74:2 2.9:12 3:0",
  rx: "0:7 0.45:3:out 1:12:in 1.5:11:out 1.9:10 2.44:13 2.7:10 3:7.8",
  ry: "0:6 0.45:24:out 1:17:in 1.5:27:out 1.9:27 2.44:20 2.7:10 3:5",
  rz: "0:9 0.45:12.5:out 1:5:in 1.5:5.2:out 2:5 2.44:3 2.7:7 3:10",
  rw: "0:0 0.16:1 2.66:1 3:0",
  rf: "0:0 0.4:0.5 0.8:0.9 1.6:0.8 2.6:0.3 3:0",
  re: "0:0 0.45:0.9 1.5:1 2.6:0.6 3:0",
  rg: "0:0 0.6:1:out 0.94:1 1.06:0.15:in 2.3:0.15 2.5:0.9 3:0",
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
  fs: "1:0 1.24:-1:out 1.65:-0.7 2:0",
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
  fs: "0:0 0.16:0.7:out 9:0.9",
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
  eat: scored(twoHanded(EAT)),
  leap: scored(twoHanded(LEAP)),
  thrown: scored(twoHanded(THROWN)),
  pitched: scored(twoHanded(PITCHED)),
  sat: scored(twoHanded(SAT)),
  ploughed: scored(twoHanded(PLOUGHED)),
  dead: scored(twoHanded(RUIN)),
};
type Deed = keyof typeof DEEDS;
const HELD_ACTS: ReadonlySet<Act> = new Set(["b", "ult", "leap", "eat"]);
type Scene = Deed | "calm" | "held" | "stun" | "drum";

const RAD = Math.PI / 180;
const HIDDEN = 0.0001;
const MOUTH = [5, -1.4, 0] as const;
const PALM = [0.6, -3.4, 0] as const;
const DIP = score("0:0 0.1:-17:out 0.25:15:out 0.5:0");
const SNAP = score("0:0 0.09:40:out 0.19:38 0.25:0:in 0.34:13 0.42:0");
const SCOOP = {
  x: score("0:9 0.12:12:out 0.26:0:in 0.5:0"),
  y: score("0:5 0.12:4.4:out 0.26:0:in 0.5:0"),
} as const;
const WRIST = 5;
const ANKLE = 2.9;
const DOWN = new Vector3(0, -1, 0);
const SIDES = [
  { side: "R", s: 1, key: "r" },
  { side: "L", s: -1, key: "l" },
] as const;
type Flank = (typeof SIDES)[number];
const REEL = score("0:1 0.06:1.14:out 0.25:1 0.46:0.12 0.6:-0.14 0.82:0");
const JARRED: Partial<Posture> = { sink: -0.9, gape: 26 };
const SHOVED: Partial<Posture> = { surge: -2.6, pitch: 10, bend: 9, nod: 30 };
const WRUNG: Partial<Posture> = { yaw: 5, twist: 15, tilt: 6, look: 24, cock: -14, sway: 0.8 };
const FOLDED: Partial<Posture> = { surge: -5.4, sink: 3.4, pitch: -16, bend: -36, nod: -34 };
const DRIVEN: Partial<Posture> = { surge: 3, sink: -1.4, pitch: -11, bend: -9, nod: 34 };
const SWATTED: Partial<Posture> = {
  sway: 2.8,
  roll: 10,
  tilt: 9,
  twist: 12,
  look: -30,
  cock: 26,
};

function limbOf(rig: Rig, upper: string, lower: string, end: string): Limb {
  const [from, middle, to] = [upper, lower, end].map((name) => rig.place(name).at) as [
    Vector3,
    Vector3,
    Vector3,
  ];
  const way = to.sub(from).normalize();
  const bend = middle.sub(from);
  return { upper, lower, end, bend: bend.addScaledVector(way, -bend.dot(way)).normalize() };
}

const PACES: Paces = {
  walk: { long: 21, share: 0.62 },
  run: { long: 37, share: 0.35 },
  from: 12,
  to: 25,
};
const HAND = { x: 7.8, z: 10, lift: 3.6, reach: 9.5 };
const FOOT = { x: -6.6, z: 4.1, lift: 2, reach: 8.5 };
const PAWS: readonly Paw[] = [
  { ...HAND, name: "handR", walk: 0, run: 0 },
  { ...HAND, name: "handL", z: -HAND.z, walk: 0.5, run: 0.15 },
  { ...FOOT, name: "footR", walk: 0.4, run: 0.5 },
  { ...FOOT, name: "footL", z: -FOOT.z, walk: 0.9, run: 0.61 },
];
const LAZY = [
  [1.9, -0.8],
  [-1.7, -0.9],
  [-1.3, 0.3],
  [1.1, 0],
] as const;
const STACKS = ["stackR", "stackL"] as const;
const HANGERS = [
  ["chainR", 4],
  ["chainL", 4],
  ["hook", 5.4],
] as const;
const ROPE: Omit<Hang, "long"> = { round: 0.4, pull: 90, drag: 1.1 };
const DRUM = { rise: 0.5, beats: 7, every: 0.155, fall: 0.5 } as const;
const DRUMMED = DRUM.rise + DRUM.beats * DRUM.every;
const LOADS = [
  "pecs",
  "low",
  "mid",
  "high",
  "load",
  "pack",
  "reel",
  "crate",
  ...["cap0", "cap1", "lat", "sleeve0", "sleeve1", "sleeve2"].flatMap((name) =>
    SIDES.map(({ side }) => name + side),
  ),
];
const LOOSE = ["neck", "armR", "foreR", "armL", "mast", "tail", ...LOADS];

interface Box {
  name: string;
  away: Vector3;
}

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
  readonly #boxes: readonly Box[];
  readonly #arms: readonly Limb[];
  readonly #legs: readonly Limb[];
  readonly #hips: Vector3;
  readonly #chest: Vector3;
  readonly #reel = { ahead: 0, aside: 0, force: 0, wring: 1, age: 9 };
  readonly #snap = new Vector3();
  readonly #drift = { R: new Vector3(), L: new Vector3() };
  readonly #mouth = new Vector3(13, 20, 0);
  readonly #gulped = { age: 9, much: 1 };
  #swallowed = 9;
  #thump = 9;
  #shelf = 17;
  #limp = 0;
  #turning = 0;
  readonly #was = new Vector3();
  readonly #pace = new Vector3();
  readonly #swings = { R: {}, L: {} };
  readonly #hoard: Hoard;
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
    this.#rams = SIDES.flatMap(({ side }) => [
      new Piston(rig, "bicep" + side, "tendon" + side),
      new Piston(rig, "nape" + side, "cord" + side),
    ]);
    this.#arms = SIDES.map(({ side }) => limbOf(rig, "arm" + side, "fore" + side, "hand" + side));
    this.#legs = SIDES.map(({ side }) => limbOf(rig, "thigh" + side, "shin" + side, "foot" + side));
    this.#hips = rig.place("hips").at;
    this.#chest = rig.place("chest").at;
    this.#boxes = LOADS.filter((name) => rig.bones[name]).map((name) => {
      const held = rig.bones[name]!.parent!.name;
      const [from, to] = held.startsWith("fore")
        ? [held, held.replace("fore", "hand")]
        : ["hips", "neck"];
      const root = rig.place(from!).at;
      const along = rig.place(to!).at.sub(root).normalize();
      const away = rig.place(name).at.sub(root);
      return { name, away: away.addScaledVector(along, -away.dot(along)).normalize() };
    });
    this.#hoard = new Hoard(rig, this.#porters(), (low, high) => this.#roll(low, high));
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
    this.#hoard.reset();
    for (const { bob } of this.#ropes) bob.reset();
  }

  flinch(face: number, power: number): void {
    const way = wrapTurn(face - this.#face);
    const [ahead, aside] = [Math.cos(way), Math.sin(way)];
    const force = Math.min(1, power / 45) + clamp((power - 66) / 18, 0, 1);
    const reel = this.#reel;
    if (force < reel.force * track(reel.age, REEL)) return;
    const wring = Math.abs(aside) > 0.5 ? Math.sign(aside) : -reel.wring;
    Object.assign(reel, { ahead, aside, force, wring, age: 0 });
    this.#hurt.kick(aside * force * 40, 0, -ahead * force * 60);
    this.#rattle.value += force * 0.9;
    this.#rattle.kick(force * 9);
    this.#jaw.value += force * 22;
    this.#whip.kick(aside * force * 160, 0, -ahead * force * 160);
    if (this.#scene !== "calm" && this.#scene !== "stun") return;
    const near = wring > 0 ? "R" : "L";
    this.#gallop.hop("hand" + near, 0.34, 2.6 + force * 2);
    if (force > 1.2) for (const side of ["R", "L"]) this.#gallop.hop("foot" + side, 0.3, 2);
  }

  gulp(mass: number): void {
    if (this.#gulped.age < 0.3) return;
    this.#gulped.age = 0;
    this.#gulped.much = clamp(Math.sqrt(mass / 40), 0.6, 1.3);
    this.#swallowed = -0.24;
  }

  swell(by: number): void {
    this.#roar = 0;
    this.#calm = 0;
    this.#swallowed = 0;
    this.#rattle.kick(8 * by);
  }

  #reels(pose: Posture, { marks }: Stance, secs: number): Posture {
    const reel = this.#reel;
    reel.age += secs;
    const loose = { dead: 0, sat: 0, ploughed: 0 }[this.#scene as string] ?? 1;
    const steel = marks & MARK.steel ? 0.3 : 1;
    const bent = loose * steel * track(reel.age, REEL);
    const much = Math.min(1, reel.force) * bent;
    const fold = clamp(reel.force - 1, 0, 1) * Math.max(0, -reel.ahead);
    const front = Math.max(0, -reel.ahead) * much * (1 - fold);
    this.#limp = clamp(bent * reel.force, 0, 1);
    this.#snap.set(0, 0, 0);
    if (much === 0) return pose;
    const shares: readonly (readonly [Partial<Posture>, number])[] = [
      [JARRED, much],
      [SHOVED, front],
      [WRUNG, (front + fold * much * 0.5) * reel.wring],
      [FOLDED, fold * much],
      [DRIVEN, Math.max(0, reel.ahead) * much * Math.max(1, reel.force * 0.9)],
      [SWATTED, reel.aside * much * Math.max(1, reel.force * 0.9)],
    ];
    for (const [bends, share] of shares)
      for (const [name, by] of Object.entries(bends) as [Part, number][])
        if (name === "nod") this.#snap.z += by * share;
        else if (name === "look") this.#snap.y += by * share;
        else if (name === "cock") this.#snap.x += by * share;
        else pose[name] += by * share;
    return pose;
  }

  pose(stance: Stance, secs: number): void {
    this.#clock += secs;
    this.#measure(stance, secs);
    this.#enter(stance, secs);
    const pose = this.#posture(stance, secs);
    this.#trunk(pose, stance, secs);
    this.#limbs(pose, stance, secs);
    this.#cargo(pose, stance, secs);
    this.#heaves(stance, secs);
    this.#hang(stance, secs);
    if (this.#scene === "dead") this.#falls(stance, secs);
    this.#breathes(stance, secs);
    this.#sparks(stance, secs);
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
    this.#turning = chase(this.#turning, clamp(spin / 7, -1.1, 1.1), 18, secs);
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
      if (scene === "eat") this.#shelf = this.#ledge(stance);
      if (scene === "ult") this.#hoard.call(stance);
    } else this.#at += secs;
    if (scene === "dead") this.#at = stance.fallen;
    else if (act !== "none" && scene in DEEDS && !(stance.marks & (MARK.flung | MARK.down)))
      this.#at = windup + (HELD_ACTS.has(act) ? hold : 0) + recover;
  }

  #ledge({ aimX, aimZ, size }: Stance): number {
    const off = (lot: Lot) => nearestIn(lot, aimX, aimZ).far;
    const [lot] = lotsNear(aimX, aimZ, 8).toSorted((a, b) => off(a) - off(b));
    return clamp((lot?.h ?? 40) / size - 1.6, 7.5, 18);
  }

  #steps(windup: number): void {
    if (windup > 0.9) return;
    const secs = { attack0: 0.18, attack1: 0.18, attack2: 0.33, b: 0.24, eat: 0.22 }[
      this.#scene as string
    ];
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
    if (scene === "eat") this.#bites(pose, stance);
    this.#turns(pose);
    this.#nibbles(pose, secs);
    return this.#reels(this.#ease.into(pose, scene, secs), stance, secs);
  }

  #bites(pose: Posture, stance: Stance): void {
    const wall = inward(stance, new Vector3(stance.aimX, 0, stance.aimZ), new Vector3());
    const share = ease((this.#at - 0.5) / 0.44) * (1 - ease((this.#at - 1.1) / 0.2));
    const eye = inward(stance, stance.eye, new Vector3());
    const shows = ease((this.#at - 1.14) / 0.4) * (1 - ease((this.#at - 2.5) / 0.4));
    const toward = shows * (eye.x < 0 ? 1 : 0.4) * (eye.z < 0 ? 1 : -1);
    pose.yaw += toward * 12;
    pose.twist += toward * 20;
    pose.look += toward * 44;
    const low = share * clamp((13 - this.#shelf) / 6, 0, 1);
    pose.pitch -= low * 13;
    pose.sink -= low * 2.4;
    for (const { s, key } of SIDES) {
      pose[`${key}x`] = mix(pose[`${key}x`], wall.x + 0.8, share);
      pose[`${key}y`] = mix(pose[`${key}y`], this.#shelf + s * 0.9, share);
      pose[`${key}z`] = mix(pose[`${key}z`], wall.z + s * 4.7, share);
    }
  }

  #nibbles(pose: Posture, secs: number): void {
    const gulped = this.#gulped;
    gulped.age += secs;
    this.#thump += secs;
    this.#swallowed += secs;
    const { age, much } = gulped;
    const free = this.#scene === "calm" && this.#moving < 0.45;
    if (age < 0.5) {
      pose.nod += much * track(age, DIP);
      pose.gape += much * track(age, SNAP);
      if (free) {
        const share = ease(age * 10) * (1 - ease((age - 0.32) * 6));
        const lift = ease((age - 0.1) / 0.15);
        pose.rx = mix(track(age, SCOOP.x), this.#mouth.x, lift);
        pose.ry = mix(track(age, SCOOP.y), this.#mouth.y - 0.6, lift);
        pose.rz = mix(6, 1.6, lift);
        pose.rw = Math.max(pose.rw, share);
        pose.rf = pose.rg = share * 0.8;
        pose.sink -= share * 0.9;
      }
    }
    if (this.#thump < 0.5 && (free || this.#scene === "eat")) this.#beats(pose, this.#thump);
  }

  #beats(pose: Posture, age: number): void {
    const share = ease(age * 9) * (1 - ease((age - 0.3) * 5.5));
    const off = age < 0.2 ? 1 - ease((age - 0.1) * 10) : ease((age - 0.22) * 6) * 0.7;
    const spot = this.#onChest(pose, 7.6 + off * 6, 13 + off * 2.6, -4.4 - off * 5);
    pose.lx = mix(pose.lx, spot.x, share);
    pose.ly = mix(pose.ly, spot.y, share);
    pose.lz = mix(pose.lz, spot.z, share);
    pose.lw = Math.max(pose.lw, share);
    pose.lf = mix(pose.lf, 1, share);
    pose.pitch += share * 8;
    pose.bend += share * 5;
    pose.nod += share * 7;
    pose.gape += share * 16;
  }

  #turns(pose: Posture): void {
    if (this.#scene !== "calm" && this.#scene !== "drum") return;
    const by = this.#turning;
    pose.look -= by * 40;
    pose.twist -= by * 19;
    pose.yaw += by * 13;
    pose.roll += by * 5;
    pose.sink -= Math.abs(by) * 1.1;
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
      const wide = i < 2 ? proud * 0.6 - run * 1.2 : proud * 0.5;
      const home = i < 2 ? HAND : FOOT;
      paw.x = home.x + idle * x - (i < 2 ? proud * 0.8 : 0);
      paw.z = s * (home.z + wide) + z * idle;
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
      pose[`${key}z`] = mix(s * HAND.z, spot.z, share);
      pose[`${key}w`] = ease(at * 8) * (1 - ease((at - DRUMMED - DRUM.fall + 0.1) * 10));
      pose[`${key}f`] = share;
      pose[`${key}e`] = share * 0.3;
    }
    pose.twist += beat > 0 && beat < DRUM.beats ? up * 9 * Math.cos((beat * Math.PI) / 2) : 0;
  }

  #onChest(pose: Posture, x: number, y: number, z: number): Vector3 {
    const hips = turnBy(pose.roll, pose.yaw, pose.pitch);
    const chest = turnBy(pose.tilt, pose.twist, pose.bend);
    return new Vector3(x, y, z)
      .sub(this.#chest)
      .applyQuaternion(chest)
      .add(this.#chest)
      .sub(this.#hips)
      .applyQuaternion(hips)
      .add(this.#hips)
      .add(new Vector3(pose.surge, pose.sink, pose.sway));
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
    const { x: cock, y: look, z: nod } = head.add(this.#snap);
    turnBy(cock * 0.4, look * 0.45, nod * 0.45, bones.neck!.quaternion);
    turnBy(cock * 0.6, look * 0.55, nod * 0.55, bones.head!.quaternion);
    turnBy(0, 0, -clamp(this.#jaw.to(pose.gape, secs), -3, 48), bones.jaw!.quaternion);
    const { at, turn } = this.#rig.place("head");
    this.#mouth
      .set(...MOUTH)
      .applyQuaternion(turn)
      .add(at);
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
      this.#foot(this.#legs[i]!, flank, pose, stance, plants[i + 2]!, aloft);
      this.#hand(this.#arms[i]!, flank, pose, stance, plants[i]!, aloft, secs);
    });
    for (const ram of this.#rams) ram.aim();
  }

  #foot(limb: Limb, { s }: Flank, pose: Posture, stance: Stance, plant: Plant, aloft: boolean) {
    const loose = aloft ? 1 : clamp(pose.fw, 0, 1);
    const goal = inward(stance, plant.at, new Vector3());
    goal.y += ANKLE;
    const split = s * pose.fs;
    const free = new Vector3(pose.fx + FOOT.x + s * 0.8 + split * 4.6, pose.fy, s * FOOT.z);
    free.y += ANKLE + Math.max(0, split) * 4.4;
    goal.lerp(free, loose);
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
    secs: number,
  ): void {
    const { bones } = this.#rig;
    const share = aloft ? 1 : clamp(pose[`${key}w`], 0, 1);
    const goal = inward(stance, plant.at, new Vector3());
    goal.y += WRIST;
    goal.lerp(new Vector3(pose[`${key}x`], pose[`${key}y`], pose[`${key}z`]), share);
    if (this.#scene === "eat") {
      const over = ease((this.#at - 1.16) / 0.36) * (1 - ease((this.#at - 2.44) / 0.2));
      const fed = ease((this.#at - 1.94) / 0.4);
      const out = new Vector3(0, 0, s * mix(5, 3.4, fed));
      out.applyQuaternion(this.#rig.place("chest").turn).add(this.#mouth);
      goal.lerp(out.setY(out.y + mix(5, 0, fed)), over);
    }
    goal.y = Math.max(goal.y, WRIST - stance.lift / stance.size);
    const drift = this.#drift[side];
    const lag = share * Math.max(this.#limp, this.#scene === "thrown" ? 0.8 : 0);
    const held = outward(stance, goal, new Vector3());
    drift.lerp(held, lag > 0.01 ? 1 - Math.exp(-secs * mix(90, 11, lag)) : 1);
    inward(stance, drift, goal);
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
    const whips = this.#whip.value;
    this.#boxes.forEach(({ name, away }, i) => {
      const bone = bones[name]!;
      const by = rattle * (i % 2 ? -1 : 1) * (0.6 + (i % 4) * 0.2);
      const far = Math.abs(by) * 0.24 + burst * (2.4 + (i % 4) * 0.9);
      bone.position.addScaledVector(away, far);
      const gone = (this.#swallowed - i * 0.03) / 0.22;
      if (gone > 0 && gone < 1)
        bone.position.addScaledVector(away, 1.7 * Math.sin(Math.PI * gone) * (1 - gone * 0.4));
      const spin = burst * (i % 2 ? -1 : 1);
      turnBy(
        by * 2.4 + spin * 14 + whips.x * 0.06,
        spin * 11 - this.#turning * 4,
        by * 1.8 + burst * 9 + whips.z * 0.06,
        bone.quaternion,
      );
    });
    this.#crated(pose);
    this.#gnaws();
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

  #gnaws(): void {
    const bone = this.#rig.bones.morsel!;
    const at = this.#at;
    bone.scale.setScalar(HIDDEN);
    if (this.#scene !== "eat" || at < 1 || at > 2.44) return;
    const middle = new Vector3();
    for (const { side } of SIDES) {
      const hand = this.#rig.place("hand" + side);
      middle.add(new Vector3(...PALM).applyQuaternion(hand.turn).add(hand.at));
    }
    const fed = ease((at - 2.08) / 0.34);
    bone.position.copy(middle.multiplyScalar(0.5).lerp(this.#mouth, fed));
    const wrench = Math.sin(clamp((at - 1) * 2, 0, 1) * Math.PI);
    bone.quaternion
      .copy(this.#rig.place("chest").turn)
      .multiply(turnBy(wrench * 16, wrench * -12, wrench * 18 - fed * 30));
    bone.scale.setScalar(1.75 * ease((at - 1) / 0.05) * (1 - 0.72 * fed));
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
    const at = this.#rig.spot(STACKS[this.#roll() > 0.5 ? 0 : 1], new Vector3());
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

  #tears(stance: Stance): void {
    const { size, face } = stance;
    const at = (into: Vector3) => outward(stance, into, new Vector3());
    const [dirX, dirZ] = [-Math.cos(face), -Math.sin(face)];
    if (this.#passed(1)) {
      this.#rattle.kick(4);
      for (const name of ["fistR", "fistL"]) {
        const { x, y, z } = this.#rig.spot(name, new Vector3());
        this.#effects.puff({
          x,
          y,
          z,
          size: 5 * size,
          driftX: dirX * 8,
          driftZ: dirZ * 8,
          secs: 1,
        });
      }
    }
    if (this.#passed(1.16)) {
      const { x, y, z } = at(this.#rig.bones.morsel!.position);
      const way = { x, y, z, dirX: dirX * 0.7, dirY: 0.5, dirZ: dirZ * 0.7, spread: 0.9 };
      this.#effects.rubble({ ...way, speed: 27, count: 16, size: 1.3 * size });
      this.#effects.glass({ ...way, speed: 30, count: 26, size });
      this.#effects.puff({
        x,
        y,
        z,
        size: 9 * size,
        driftX: dirX * 14,
        driftZ: dirZ * 14,
        secs: 1.6,
      });
      this.#effects.thud(x, z, 1.8 * size);
      this.#rattle.kick(9);
    }
    if (this.#at > 1.16 && this.#at < 2.7) {
      const from = at(this.#at < 2.1 ? this.#rig.bones.morsel!.position : this.#mouth);
      this.#effects.crumbs({ x: from.x, y: from.y - 2 * size, z: from.z, power: size });
    }
    if (this.#passed(2.3)) {
      const { x, y, z } = at(this.#mouth);
      this.#effects.rubble({
        x,
        y,
        z,
        dirY: -0.3,
        spread: 1,
        speed: 9,
        count: 7,
        size: 0.7 * size,
      });
      this.#effects.puff({ x, y, z, size: 3.4 * size, driftY: -6, secs: 0.9 });
      this.#swallowed = -0.05;
    }
    if (this.#passed(2.52)) this.#thump = 0;
  }

  #sparks(stance: Stance, secs: number): void {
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
      for (const key of keys) this.#sweeps(key === "r" ? "R" : "L", size);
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
    if (this.#scene === "eat") this.#tears(stance);
    if (this.#thump < 0.5 && this.#thump >= 0.2 && this.#thump - secs < 0.2) {
      this.#rattle.kick(6);
      this.#effects.thud(stance.x, stance.z, 0.9 * size);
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

  #sweeps(side: Flank["side"], size: number): void {
    const spot = (name: string) => this.#rig.spot(name + side, new Vector3());
    this.#effects.sweep(this.#swings[side], {
      at: spot("fist"),
      wide: 3.3 * size,
      team: this.#rig.team,
      lamps: [spot("cuff"), spot("knob")],
    });
  }

  #porters(): Hoarding {
    const size = () => this.#rig.object.scale.x;
    const dust = ({ x, z }: Vector3, wide: number) =>
      this.#effects.puff({ x, y: 1, z, size: wide * size(), secs: 1.5, tone: "earth" });
    return {
      risen: (at) => {
        dust(at, 5);
        const { x, z } = at;
        this.#effects.rubble({ x, y: 1, z, speed: 22, count: 4, size: size(), spread: 0.8 });
        this.#effects.scar({ x, z, size: 5 * size(), kind: "crack" });
      },
      locked: ({ x, y, z }) => {
        this.#rattle.kick(5);
        this.#effects.sparks({ x, y, z, dirY: 0.6, spread: 1.3, speed: 30, count: 9, size: 1.2 });
        this.#effects.thud(x, z, 0.7 * size());
      },
      dropped: (at) => {
        dust(at, 6);
        this.#effects.thud(at.x, at.z, 0.8 * size());
      },
    };
  }

  #heaves(stance: Stance, secs: number): void {
    const at = this.#at;
    const pulls = this.#scene === "ult" && at < 2.05;
    if (!pulls) this.#hoard.drop(stance);
    const { windup, hold = 0 } = actionOf("futo", "ult", 0);
    const elapsed = at < 1 ? at * windup : windup + (at - 1) * hold;
    this.#hoard.step(stance, elapsed, secs);
    if (!pulls || at > 1.3) return;
    const { size } = stance;
    this.#effects.gather(this.#hoard, {
      to: this.#rig.spot("chest", new Vector3()),
      reach: 40 * size,
      power: ease(at / 0.9) * (1 - ease((at - 1) / 0.3)),
    });
  }

  #quakes({ x, z, size }: Stance): void {
    this.#effects.shock(x, 0, z, 36 * size);
    this.#effects.scar({ x, z, size: 27 * size, kind: "crater" });
    this.#effects.thud(x, z, 6 * size);
    for (let i = 0; i < 6; i++) {
      const face = this.#face + ((i + 0.5) / 6) * TAU + this.#roll(-0.2, 0.2);
      const [c, s] = [Math.cos(face) * 11 * size, Math.sin(face) * 11 * size];
      const long = this.#roll(17, 27) * size;
      this.#effects.peel({ x: x + c, z: z + s, face, long, wide: 8 * size, secs: 0.3 });
    }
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

  #floods(): number {
    const steps = [0.08, 0.22, 0.34, 0.5, 0.62, 0.8];
    const lit = steps.filter((at) => this.#at > at).length / steps.length;
    return 3.4 * lit * (1 - ease((this.#at - 2.05) / 0.6));
  }

  #lamps({ fallen }: Stance): void {
    const failing = Math.sin(fallen * 61) + Math.sin(fallen * 37) > fallen * 2.4 - 0.6;
    const roar = this.#roar < 0.9 ? 0.8 : 0;
    const all = this.#scene === "ult" ? this.#floods() : 0;
    this.#rig.coat.bright.value =
      this.#scene === "dead"
        ? Number(failing && fallen < 1.3)
        : this.#scene === "stun"
          ? 0.6 + 0.4 * Math.sign(Math.sin(this.#clock * 47))
          : 1 + this.#proud * 0.5 + roar + all;
  }
}

export const futo: Mover = (rig, effects) => new Silverback(rig, effects);
