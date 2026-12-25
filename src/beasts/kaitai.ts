import { Euler, Quaternion, Vector3 } from "three/webgpu";
import {
  level,
  Pendulum,
  Piston,
  reach,
  score,
  Settle,
  Spring,
  Stride,
  Swing,
  track,
} from "#/cast/index.ts";
import type { Key, Limb, Rig, Step } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { chase, clamp, ease, mix, TAU, wrapTurn } from "#/math.ts";
import { actionOf, kitOf } from "#/heroes/index.ts";
import { lotsNear, MARK, nearestIn } from "#/rules/index.ts";
import type { Lot } from "#/rules/index.ts";
import type { Motion, Mover } from "./motion.ts";
import { Playhead } from "./playhead.ts";
import type { Scene } from "./playhead.ts";
import { inward } from "./space.ts";
import type { Stance } from "./stance.ts";

const CALM = {
  x: 0,
  y: 0,
  z: 0,
  pitch: 0,
  roll: 0,
  yaw: 0,
  jack: 0,
  bow: 0,
  tilt: 0,
  waist: 0,
  neck: 0,
  nape: 0,
  look: 0,
  nod: 0,
  cock: 0,
  jaw: 0,
  snout: 0,
  tail: 0,
  curl: 0,
  whip: 0,
  paws: 0,
  dig: 0,
  scoop: 0,
  fins: 0,
  aim: 0,
  far: 0,
  show: 0,
  stretch: 0,
  girth: 0,
  loose: 0,
};
type Posture = typeof CALM;
type Moves = Partial<Record<keyof Posture, string>>;

const CRUSH: Moves = {
  x: "0:0 0.09:-2.4:out 0.2:2.8:in 0.3:1.4 0.42:0",
  y: "0:0 0.09:1.5:out 0.2:-0.4:in 0.27:-1.1 0.42:0",
  pitch: "0:0 0.09:0.16:out 0.2:-0.05:in 0.27:-0.08 0.42:0",
  waist: "0:0 0.09:-0.34:out 0.2:0.14:in 0.29:0.34 0.42:0",
  tilt: "0:0 0.09:-0.1 0.2:0.08 0.42:0",
  neck: "0:0 0.09:0.42:out 0.2:-0.16:in 0.27:-0.22 0.42:0",
  nape: "0:0 0.09:0.1 0.2:0.05:in 0.42:0",
  nod: "0:0 0.09:0.5:out 0.2:-0.3:in 0.27:-0.42 0.42:0",
  cock: "0:0 0.09:-0.45 0.18:0.75 0.28:0.8 0.42:0",
  look: "0:0 0.09:-0.5:out 0.2:0.04:in 0.27:0.42 0.34:0.12 0.42:0",
  jaw: "0:0 0.09:1.0:out 0.165:1.05 0.2:-0.45:in 0.33:-0.45 0.42:0",
  snout: "0:0 0.09:0.46:out 0.165:0.5 0.2:0:in 0.42:0",
  tail: "0:0 0.09:0.14 0.2:0.02 0.3:0.06 0.42:0",
  whip: "0:0 0.09:0.3 0.24:-0.4 0.42:0",
  paws: "0:0 0.1:0.9 0.2:-0.4 0.42:0",
};

const RIP: Moves = {
  x: "0:0 0.09:-2.4:out 0.2:2.0:in 0.26:1.7 0.35:-1.0 0.44:0",
  y: "0:0 0.09:-2.6:out 0.2:-2.2:in 0.26:-1.8 0.35:1.7 0.44:0",
  pitch: "0:0 0.09:-0.2:out 0.2:-0.14:in 0.26:-0.1 0.35:0.24 0.44:0",
  waist: "0:0 0.09:0.36:out 0.2:-0.06:in 0.26:-0.14 0.35:-0.34 0.44:0",
  tilt: "0:0 0.09:0.1 0.2:-0.08 0.44:0",
  neck: "0:0 0.09:-0.5:out 0.2:-0.5:in 0.26:-0.42 0.35:0.3 0.44:0",
  nod: "0:0 0.09:-0.3:out 0.2:-0.02:in 0.26:0.12 0.35:0.62 0.44:0",
  cock: "0:0 0.09:0.5 0.16:-0.7 0.27:-0.95 0.36:-0.4 0.44:0",
  look: "0:0 0.09:0.5:out 0.2:-0.06:in 0.26:-0.16 0.34:-0.46 0.44:0",
  jaw: "0:0 0.09:0.95:out 0.165:1.05 0.2:-0.45:in 0.36:-0.45 0.44:0",
  snout: "0:0 0.09:0.4:out 0.165:0.5 0.2:0:in 0.44:0",
  tail: "0:0 0.09:0.16 0.2:0.12 0.33:-0.02 0.44:0",
  whip: "0:0 0.09:-0.3 0.24:0.4 0.44:0",
  paws: "0:0 0.1:-0.4 0.2:1.0 0.44:0",
};

const LASH: Moves = {
  y: "0:0 0.16:-2.2:out 0.25:-2.4 0.36:1.8 0.56:2.2 0.7:-1.6:in 0.9:0",
  pitch: "0:0 0.16:-0.06 0.4:0.14 0.58:0.12 0.86:0",
  roll: "0:0 0.22:-0.14 0.46:0.14 0.62:0.08 0.9:0",
  yaw: "0:0 0.16:0.5:out 0.25:0.62 0.46:-3.15:in 0.58:-3.75 0.96:-6.2832",
  waist: "0:0 0.16:0.4:out 0.25:0.45 0.38:-0.3 0.5:0.1 0.9:0",
  neck: "0:0 0.2:0.24 0.56:0.24 0.9:0",
  look: "0:0 0.16:-0.4 0.25:-0.45 0.4:-0.7 0.56:-0.5 0.9:0",
  jaw: "0:0 0.2:0.5 0.46:0.95 0.62:0.4 0.9:0",
  tail: "0:0 0.2:0.1 0.26:0.14 0.46:-0.62:in 0.58:-0.55 0.9:0",
  whip: "0:0 0.16:-0.6:out 0.25:-0.8 0.37:-0.9 0.48:0.5:in 0.6:0.7 0.9:0",
  curl: "0:0 0.2:0.1 0.46:-0.06 0.9:0",
};

const SNATCH: Moves = {
  x: "0:0 0.2:-3.4:out 0.36:-4.0 0.5:2.4:in 0.6:1.2 0.78:-3.0 0.94:0.8 1.15:0",
  y: "0:0 0.2:-2.6:out 0.36:-3.0 0.5:-1.6 0.78:-3.0 0.96:0.3 1.15:0",
  pitch: "0:0 0.2:0.12 0.36:0.14 0.5:-0.13:in 0.62:-0.08 0.78:0.15 1.15:0",
  neck: "0:0 0.2:0.42:out 0.36:0.46 0.49:-0.36:in 0.68:-0.3 0.8:0.3 1.15:0",
  nod: "0:0 0.2:0.3 0.48:0 0.8:0.3 1.15:0",
  jaw: "0:0 0.16:1.0:out 0.47:1.08 0.505:-0.45:in 0.92:-0.45 1.15:0",
  snout: "0:0 0.16:0.4:out 0.47:0.45 0.505:0:in 1.15:0",
  aim: "0:0 0.2:0 0.32:1 0.78:1 0.94:0",
  far: "0:0 0.35:0 0.5:1:in 0.54:1 0.8:0",
  tail: "0:0 0.2:-0.15 0.52:0.34 0.78:-0.2 1.15:0",
  whip: "0:0 0.2:0.2 0.52:-0.2 0.8:0.15 1.15:0",
  paws: "0:0 0.2:0.7 0.5:-0.5 0.78:0.5 1.15:0",
};

const SPIN: Moves = {
  y: "0:0 0.3:-2.8:out 0.48:-2.2 1.74:-2.2 1.9:-3.0 2.15:0",
  jack: "0:0 0.3:-0.5 0.5:2.3:out 1.7:2.3 1.86:-0.5:in 2.1:0",
  waist: "0:0 0.3:-0.85:out 0.42:-0.95 0.62:0.7:in 1.7:11.866:even 1.95:12.866:out 2.25:12.566",
  neck: "0:0 0.3:0.1 0.54:-0.62 1.68:-0.62 1.95:0.2 2.2:0",
  nape: "0:0 0.54:0.1 1.68:0.1 2.2:0",
  jaw: "0:0 0.3:0.2 0.58:0.8 1.64:0.7 1.95:0.1 2.2:0",
  tail: "0:0 0.3:0.1 0.54:-0.12 1.68:-0.1 1.9:0.25 2.2:0",
  curl: "0:0 0.54:0.16 1.68:0.16 2.2:0",
  paws: "0:0 0.3:0.3 0.58:1.0 1.68:0.9 2.2:0",
  scoop: "0:0 0.58:-0.8 1.68:-0.8 2.2:0",
};

const BLAST: Moves = {
  x: "0:0 0.16:-1.6:out 0.9:-2.6 1.05:-3.6 1.14:-4.4 1.21:3.4:in 1.32:1.0 1.6:-1.6 1.95:0",
  y: "0:0 0.16:-1.8:out 0.9:0.6 1.05:-2.4:in 1.14:-4.6 1.21:-0.6:in 1.6:-1.6 1.75:-3.4 1.95:-2",
  pitch:
    "0:0 0.16:0.06 0.5:0.2 0.95:0.26 1.05:0.06:in 1.14:0.1 1.21:-0.16:in 1.6:-0.12 1.75:-0.06 1.95:0",
  neck: "0:0 0.16:0.2 0.9:0.42 1.05:0.1 1.14:0.36 1.21:-0.42:in 1.6:-0.36 1.95:-0.3",
  nod: "0:0 0.3:0.3 0.9:0.42 1.05:-0.2:in 1.14:0.3 1.21:-0.06:in 1.6:0 1.95:-0.2",
  show: "0:0 0.3:0.6 1.0:0.6 1.14:0.3 1.2:0 1.95:0",
  jaw: "0:0 0.2:0.9:out 0.95:1.15 1.01:-0.4:in 1.14:-0.4 1.2:1.2:out 1.58:1.15 1.7:0.4 1.95:0.55",
  snout: "0:0 0.2:0.4:out 0.95:0.5 1.01:0:in 1.14:0 1.2:0.5:out 1.58:0.45 1.75:0.1 1.95:0",
  tail: "0:0 0.5:0.5 0.95:0.75 1.06:-0.5:in 1.14:-0.7 1.22:0.6:in 1.6:0.4 1.95:-0.4",
  paws: "0:0 0.2:1.2:out 0.95:1.4 1.06:-0.5:in 1.21:1.3:in 1.6:1.0 1.95:-0.6",
  fins: "0:0 0.3:0.6 1.0:1.2 1.6:1.0 1.95:-1",
  girth: "0:0 0.16:0 1.0:0.09 1.06:0.11 1.14:0.12 1.22:-0.03:in 1.95:-0.05",
};

const CHOMP: Moves = {
  x: "0:0 0.13:-2.6:out 0.28:0.6:in 0.35:0.3 0.5:-2.6:out 0.55:-3.0 0.63:-0.6 0.92:0",
  y: "0:0 0.13:-2.4:out 0.28:1.4:in 0.36:0.4 0.5:-2.9:out 0.55:-3.1 0.63:1.2:out 0.92:0.4",
  z: "0:0 0.13:0.6 0.28:-1.2:in 0.52:-1.4 0.62:0:out 0.92:0",
  pitch: "0:0 0.13:0 0.28:0.24:in 0.5:0.04 0.55:0.08 0.63:0.22:out 0.8:0.18 0.92:0.06",
  roll: "0:0 0.3:0 0.36:0.1 0.42:-0.12 0.48:0.12 0.55:0 0.92:0",
  yaw: "0:0 0.13:-0.12 0.28:0.34:in 0.52:0.3 0.62:0.1:out 0.92:0",
  waist: "0:0 0.3:0 0.36:0.2 0.42:-0.24 0.48:0.24 0.55:-0.12 0.64:0.25:out 0.82:0.2 0.92:0.1",
  neck: "0:0 0.13:0.5:out 0.28:0.1:in 0.54:0 0.62:0.55:out 0.92:0.5",
  nod: "0:0 0.13:0.35:out 0.28:0:in 0.54:0 0.62:0.88:out 0.67:0.7 0.71:0.92 0.76:0.86 0.92:0.7",
  cock: "0:0 0.3:0 0.36:0.45 0.42:-0.5 0.48:0.55 0.56:0 0.92:0",
  show: "0:0 0.54:0 0.63:1:out 0.92:1",
  stretch: "0:0 0.54:0 0.66:4.6:out 0.8:4.6 0.92:3.6",
  jaw: "0:0 0.13:1.15:out 0.25:1.2 0.29:0.62:in 0.58:0.66 0.635:1.0:out 0.67:0.3:in 0.715:0.72:out 0.745:-0.4:in 0.92:0",
  snout:
    "0:0 0.13:0.5:out 0.25:0.5 0.29:0.22:in 0.58:0.22 0.635:0.4:out 0.67:0.1:in 0.715:0.3 0.745:0:in 0.92:0",
  aim: "0:0 0.14:0 0.26:1 0.54:1 0.58:0:out 0.92:0",
  far: "0:1 0.92:1",
  tail: "0:0 0.13:0.1 0.28:-0.25:in 0.5:0.1 0.63:0.36 0.92:0.2",
  whip: "0:0 0.3:0 0.36:0.5 0.42:-0.6 0.48:0.6 0.6:-0.2 0.92:0",
  paws: "0:0 0.13:0.9 0.28:-0.6:in 0.5:1.1 0.66:0.3 0.92:0",
};
const CRUNCHES = [0.67, 0.745] as const;
const BITTEN = { from: 13.5, high: 21, least: 5, share: 0.8, aside: 5, most: 9 } as const;
const BRACED = score("0:0 0.1:0 0.28:1 0.56:1 0.9:0");
const FACED = { side: 1.15, least: -0.5, most: 1.45 } as const;
const HELD_BIG = score("0:0 0.27:0 0.295:1:out 0.667:1 0.68:0.66 0.742:0.62 0.755:0");
const GRIPS = [
  ["upper", new Vector3(4.7, -2.1, 0)],
  ["jaw", new Vector3(5.5, 0.4, 0)],
] as const;
const CARVED = new Quaternion().setFromEuler(new Euler(0.34, 0.42, 0.12));
const GAPED = 0.95;

const SNAP: Moves = {
  jaw: "0:0 0.07:0.95:out 0.12:1.0 0.16:-0.2:in 0.26:0",
  snout: "0:0 0.07:0.4:out 0.12:0.4 0.16:0:in",
  neck: "0:0 0.09:-0.3:out 0.17:0.05 0.27:0.2 0.42:0",
  nod: "0:0 0.09:-0.2:out 0.17:0.1:in 0.27:0.3 0.42:0",
  y: "0:0 0.1:-0.6 0.26:0.3 0.42:0",
};
const SWALLOW: Moves = {
  neck: "0:0.5 0.3:0.5 0.5:0.3 0.68:0",
  nod: "0:0.7 0.3:0.66 0.46:0.4 0.54:0.1 0.68:0",
  show: "0:1 0.44:0.9 0.68:0",
  stretch: "0:3.6 0.3:3.6 0.52:1.2 0.64:0",
  y: "0:0.4 0.34:0.6 0.5:-1.4:in 0.68:0",
  bow: "0:0 0.4:0 0.5:0.1:in 0.68:0",
};
const ROAR: Moves = {
  y: "0:0 0.16:-2.4:out 0.36:1.6:out 0.9:1.3 1.25:0",
  x: "0:0 0.16:-1.2 0.4:1.2 0.9:0.8 1.25:0",
  pitch: "0:0 0.16:-0.08 0.36:0.2:out 0.9:0.18 1.25:0",
  bow: "0:0 0.16:-0.05 0.36:0.14:out 0.9:0.12 1.25:0",
  neck: "0:0 0.16:-0.3:out 0.36:0.42:out 0.95:0.36 1.25:0",
  nod: "0:0 0.16:-0.3:out 0.36:0.66:out 0.95:0.56 1.25:0",
  show: "0:0 0.16:0 0.36:0.9:out 0.95:0.9 1.25:0",
  jaw: "0:0 0.16:-0.3 0.34:1.1:out 0.95:1.0 1.12:-0.2:in 1.25:0",
  snout: "0:0 0.2:0 0.36:0.45:out 0.95:0.4 1.1:0",
  tail: "0:0 0.16:-0.2 0.4:0.55 0.95:0.4 1.25:0",
  paws: "0:0 0.16:-0.4 0.36:1.2:out 0.95:1.0 1.25:0",
  fins: "0:0 0.3:0.2 0.42:1.2:out 0.95:1.0 1.25:0",
};
const SAG: Moves = {
  y: "0:-2 0.5:-2.6 1.3:-1.6 2.1:0",
  neck: "0:-0.3 0.4:-0.5 1.3:-0.4 2.1:0",
  nod: "0:-0.2 0.4:-0.34 1.3:-0.24 2.1:0",
  jaw: "0:0.55 0.5:0.62 1.4:0.4 2.1:0",
  tail: "0:-0.4 0.5:-0.6 1.4:-0.4 2.1:0",
  paws: "0:-0.6 0.4:-0.8 1.5:-0.5 2.1:0",
  fins: "0:-1 0.4:-1.3 1.5:-0.9 2.1:0",
  girth: "0:-0.05 0.8:-0.06 2.1:0",
};
const THROAT = [
  ["head", new Vector3(0.6, -1.2, 0)],
  ["nape", new Vector3(-0.2, 0, 0)],
  ["neck", new Vector3(0, 0, 0)],
  ["torso", new Vector3(4.6, -1.6, 0)],
] as const;
const DOWN = {
  secs: 0.56,
  run: score("0:0 0.62:1 0.8:2 1:3"),
  wide: score("0:0 0.14:1:out 0.72:1 1:0.1"),
} as const;
const DINES = { least: 0.4, whole: 90, spills: 0.32 } as const;

const POUNCE: Moves = {
  y: "0:0 0.09:-4.8:out 0.18:0.4:in 0.6:0 0.72:-0.4 0.77:-5.6:out 0.88:-3.4",
  pitch: "0:0 0.09:-0.16 0.2:0.34 0.44:0.08 0.7:-0.1 0.77:-0.2:out 0.88:-0.1",
  neck: "0:0 0.09:0.2 0.24:-0.35 0.6:-0.3 0.77:-0.5 0.88:-0.2",
  jaw: "0:0 0.09:0.05 0.3:0.8 0.68:0.9 0.77:0.1:in 0.88:0.25",
  snout: "0:0 0.3:0.3 0.68:0.35 0.77:0:in",
  tail: "0:0 0.09:0.2 0.24:-0.35 0.5:0.1 0.66:0.3 0.76:-0.3:in 0.88:-0.1",
  curl: "0:0 0.24:-0.15 0.6:0.15 0.78:-0.25 0.88:0",
  paws: "0:0 0.2:0.9 0.7:1.1 0.78:-0.6 0.88:0",
};

const TUMBLE: Moves = {
  loose: "0:0 0.08:1 9:1",
  y: "0:0 0.12:1.5 9:1.5",
  jaw: "0:0 0.06:0.9:out 9:0.7",
  neck: "0:0 0.08:0.5:out 0.4:-0.3 9:-0.3",
  tail: "0:0 0.1:-0.7:out 0.45:0.5 9:0.5",
  curl: "0:0 0.12:-0.6 0.5:0.6 9:0.6",
  paws: "0:0 0.1:1.2 9:1.2",
};

const FLOORED: Moves = {
  loose: "0:1 0.16:1 0.34:0 9:0",
  x: "0:0 0.4:0 0.75:0",
  y: "0:-6.4 0.06:-8.6:in 0.13:-7.6:out 0.2:-8.5:in 0.42:-7.8 0.58:-4.8 0.76:-1.0 0.9:0",
  roll: "0:0.7 0.08:1.12:in 0.16:1.0 0.26:1.04 0.46:0.36 0.7:-0.08 0.9:0",
  pitch: "0:0.1 0.12:-0.06 0.5:0.12 0.75:-0.08 0.9:0",
  neck: "0:-0.2 0.1:-0.7 0.34:-0.5 0.6:0.3 0.9:0",
  nod: "0:0 0.12:-0.5 0.4:0.2 0.9:0",
  jaw: "0:0.6 0.09:0.1:in 0.2:0.5 0.4:0.15 0.62:0.7 0.9:0",
  tail: "0:0.3 0.12:-0.4:in 0.4:0.1 0.62:0.35 0.9:0",
  paws: "0:1 0.12:0.2 0.42:0.9 0.9:0",
};

const RUIN: Moves = {
  y: "0:0 0.12:0.7 0.3:-1.6 0.44:-1.2 0.92:-9.0:in 1.04:-8.3:out 1.18:-9.0:in 2.4:-9.5",
  x: "0:0 0.12:-1.2 0.92:1.4 2.4:1.6",
  pitch: "0:0 0.12:0.2:out 0.4:0.06 0.92:-0.16:in 1.06:-0.1 2.4:-0.18",
  roll: "0:0 0.4:0.1 0.92:-0.06 1.5:-0.14 2.4:-0.17",
  bow: "0:0 0.6:0.05 0.96:-0.2:in 2.4:-0.24",
  neck: "0:0 0.14:0.6:out 0.5:0.35 1.12:-1.06:in 1.24:-0.96:out 1.38:-1.08:in 2.4:-1.12",
  nape: "0:0 0.5:0.1 1.12:0.5:in 2.4:0.42",
  nod: "0:0 0.14:0.9:out 0.6:0.5 1.12:-0.06:in 2.4:-0.04",
  cock: "0:0 0.5:0.2 1.12:0.1 1.6:0.24 2.4:0.26",
  jaw: "0:0 0.14:1.1:out 0.6:0.8 1.1:0.55 1.17:0.05:in 1.3:0.5:out 1.44:0.04:in 1.54:0.2:out 1.66:0.04:in 3:0.04",
  tail: "0:0 0.14:0.6:out 0.5:0.4 1.0:-1.7:in 1.12:-1.4 1.4:-1.8 2.4:-1.9",
  curl: "0:0 0.3:0.3 1.05:-0.2:in 2.4:-0.2",
  paws: "0:0 0.2:1.3 0.9:-0.2 2.4:-0.7",
  fins: "0:0 0.9:-1.2 2.4:-1.6",
};

const scored = (moves: Moves) =>
  new Map(Object.entries(moves).map(([name, text]) => [name as keyof Posture, score(text)]));

const DEEDS = {
  attack0: scored(CRUSH),
  attack1: scored(RIP),
  attack2: scored(LASH),
  a: scored(SNATCH),
  b: scored(SPIN),
  ult: scored(BLAST),
  leap: scored(POUNCE),
  eat: scored(CHOMP),
  flung: scored(TUMBLE),
  down: scored(FLOORED),
  dead: scored(RUIN),
};
const ASIDES = {
  snap: { moves: scored(SNAP), lasts: 0.42 },
  swallow: { moves: scored(SWALLOW), lasts: 0.68 },
  roar: { moves: scored(ROAR), lasts: 1.25 },
  sag: { moves: scored(SAG), lasts: 2.1 },
} as const;

const SIDEWAYS: ReadonlySet<string> = new Set([
  "z",
  "roll",
  "yaw",
  "tilt",
  "waist",
  "look",
  "cock",
  "whip",
]);
const REEL = score("0:1 0.07:1.14:out 0.25:1.02 0.44:0.1 0.56:-0.14 0.78:0");
const HELD = 0.25;
const JOLTED: Partial<Posture> = { y: -1, jaw: 0.8, paws: 0.9 };
const SHOVED: Partial<Posture> = { x: -2.4, pitch: 0.17, bow: 0.16, neck: 0.4, nod: 0.95 };
const DRIVEN: Partial<Posture> = { x: 2.6, pitch: -0.2, bow: -0.1, neck: 0.5, nod: 0.5, curl: 0.3 };
const SWATTED: Partial<Posture> = {
  z: 2.6,
  roll: 0.24,
  tilt: 0.1,
  waist: -0.26,
  look: -0.75,
  cock: 0.4,
};
const WRUNG: Partial<Posture> = { z: 0.8, roll: 0.08, waist: 0.24, look: 0.5, cock: 0.5 };

const LEGS = (["R", "L"] as const).map((side): Limb & { side: string } => ({
  side,
  upper: "thigh" + side,
  lower: "shin" + side,
  end: "hock" + side,
  bend: new Vector3(1, 0, 0),
}));
const AHEAD = new Vector3(1, 0, 0);
const HEEL = -2.6;
const TOE = 4.4;
const PIN = 1.8;
const SHANK = 3.58;
const SHANK_REST = 2.2669;
const PITCH = 0.585;
const ROUND = 0.931;
const MOUTH = 7.6;
const STACKS = [
  [1.1, 7.6, 3.6],
  [0.7, 7.9, -3.8],
  [-0.9, 8.5, 4.6],
  [-1.4, 8.8, -4.9],
  [-2.7, 8.7, 5.7],
  [-4.5, 7.9, -6.4],
  [-4, 7.5, 6.3],
] as const;
const TAIL_LAG = [0.42, 0.34, 0.3] as const;
const MAW = { at: new Vector3(4.7, -1.6, 0), wide: 2.3 } as const;
const HEADLIGHTS = [new Vector3(4.9, 1.9, -3.1), new Vector3(4.3, 1.8, 2.9)] as const;
const BOB = { wide: 2.15, lamps: [new Vector3(0, 0.4, 0.7), new Vector3(0, 0.4, -0.7)] } as const;
const SWUNG: {
  readonly [part in "maw" | "ball"]: Partial<Record<Scene, readonly [number, number]>>;
} = {
  maw: {
    attack0: [0.1, 0.24],
    attack1: [0.1, 0.36],
    a: [0.37, 0.8],
    b: [0.46, 1.75],
    eat: [0.15, 0.3],
  },
  ball: { attack2: [0.27, 0.63], b: [0.46, 1.75] },
};
const RAMS = [
  ["quadR", "quadRodR"],
  ["quadL", "quadRodL"],
  ["hamR", "hamRodR"],
  ["hamL", "hamRodL"],
  ["calfR", "calfRodR"],
  ["calfL", "calfRodL"],
  ["wagR", "wagRodR"],
  ["wagL", "wagRodL"],
  ["bite", "biteRod"],
  ["throat", "throatRod"],
  ["hoist", "hoistRod"],
] as const;
const ULT = {
  opens: 0.16,
  shuts: 0.98,
  spits: 0.99,
  fires: 1.16,
  strikes: 1.26,
  dies: 1.6,
} as const;
const DRAWN = 38;
const { wide: WIDE } = kitOf("kaitai").ult.area!;
const FURNACE = {
  mouth: score("0:0 0.2:0 0.4:0.35 0.96:1 1.01:0.8:in 1.14:0.9 1.2:1.5:out 1.56:1.25 1.78:0"),
  full: score("0:1 1.16:1 1.23:0:in"),
  shudder: score("0:0 0.2:0 0.97:1 1.02:0.3 1.14:1 1.2:0.6 1.6:0"),
  belly: score("0:0 0.14:0 0.3:0.4 0.95:1 1.2:1.15 1.5:0.8 1.95:0"),
  throat: new Vector3(4.6, -1.3, 0),
  doors: [
    ["grateR", new Vector3(3.25, -1.7, 5.1)],
    ["grateL", new Vector3(3.25, -1.7, -5.1)],
  ],
} as const;
const PILLAR = Array.from({ length: 7 }, (_, i) => {
  const share = (i + 0.6) / 7;
  return { share, at: mix(ULT.fires, ULT.strikes, share) };
});
const TORRENT = {
  every: 520,
  speed: 165,
  sparks: 2,
  hot: 9,
  stones: 0.14,
  wide: [1.2, 6.5],
} as const;
const FRAME = 1 / 60;
const GLARE = [4, 13] as const;
const PLUMES = [0.06, 0.34, 0.7] as const;
const CHARGES = [
  [0.36, -0.62],
  [0.4, 0.58],
  [0.62, -0.74],
  [0.66, 0.7],
  [0.9, -0.86],
  [0.94, -0.42],
  [0.93, 0.46],
  [0.88, 0.88],
].map(([far = 0, turn = 0]) => ({ far, turn, at: ULT.strikes + far * 0.03 }));
const VENTS = [
  ["neck", new Vector3(1.4, 1.6, 1.4)],
  ["neck", new Vector3(1.4, 1.6, -1.4)],
  ["torso", new Vector3(1.1, 7.6, 3.6)],
  ["torso", new Vector3(-2.7, 8.7, -5.7)],
  ["torso", new Vector3(4.6, 0.4, 5)],
  ["torso", new Vector3(4.6, 0.4, -5)],
  ["thighR", new Vector3(0, 0, 2.4)],
  ["thighL", new Vector3(0, 0, -2.4)],
  ["shinR", new Vector3(0, 0, 1.6)],
  ["shinL", new Vector3(0, 0, -1.6)],
  ["tail1", new Vector3(-2, 2, 0)],
  ["upper", new Vector3(4.7, -1.6, 0)],
] as const;
const COOLS = 1.7;
const WHIMS = [
  [0, 0, 0],
  [0.7, 0.5, -0.5],
  [-0.35, -0.4, 0.7],
  [0.35, -0.7, 0.3],
  [0.1, 0.6, -0.8],
] as const;

interface Aside {
  moves: ReadonlyMap<keyof Posture, readonly Key[]>;
  at: number;
  lasts: number;
}

interface Paw {
  bones: readonly [string, string, string];
  sway: string;
  goal: readonly [number, number, number];
  swing: Swing;
  wait: number;
}

const spotOf = ({ x, y, z }: Vector3) => ({ x, y, z });
const bent = new Euler();
const spun = new Quaternion();

class Kaitai implements Motion {
  readonly #rig: Rig;
  readonly #effects: Effects;
  readonly #stride = new Stride(
    [
      { name: "R", x: 1.1, z: 5.9 },
      { name: "L", x: 1.1, z: -5.9 },
    ],
    {
      long: (speed) => 9 + speed * 0.8,
      duty: (speed) => clamp(0.68 - speed * 0.0076, 0.34, 0.66),
      lift: 4.4,
      wake: 7,
      tuck: 0.72,
      trail: 1.7,
      leash: 9.8,
      pivot: 4.6,
    },
  );
  readonly #head = new Playhead();
  readonly #rams: readonly Piston[];
  readonly #ball = new Pendulum();
  readonly #ease = new Settle<Posture>(0.045, ["yaw", "waist"]);
  readonly #sink = new Spring(95, 0.42);
  readonly #rock = new Swing(75, 0.3);
  readonly #snap = new Swing(130, 0.3);
  readonly #lag = new Spring(16, 1);
  readonly #lean = new Spring(60, 0.6);
  readonly #proud = new Spring(22, 0.7);
  readonly #wary = new Spring(46, 0.8);
  readonly #run = new Spring(70, 1);
  readonly #gaze = new Swing(240, 0.75);
  readonly #sides = [new Spring(60, 0.3), new Spring(46, 0.26), new Spring(38, 0.22)];
  readonly #ups = [new Spring(70, 0.32), new Spring(54, 0.28), new Spring(44, 0.24)];
  readonly #belts = new Map([
    ["R", 0],
    ["L", 0],
  ]);
  readonly #paws: readonly Paw[];
  readonly #look = new Vector3();
  readonly #sight = new Vector3();
  readonly #near = new Vector3();
  readonly #bite = new Vector3();
  readonly #blow = { ahead: 0, aside: 0, force: 0, twist: 1, age: 9 };
  readonly #gullet = { at: 1, wide: 1 };
  #asides: Aside[] = [];
  #free = 1;
  #stoked = 0;
  #hot = 0;
  #jet = 0;
  #spill = 0;
  #rocked = 0;
  #view = 1;
  #long = 0;
  #whole = 1;
  #scene: Scene = "calm";
  #secs = 0;
  #size = 1;
  #face: number | undefined;
  #turn = 0;
  #scan = 0;
  #hunts = 1;
  #leak = 3;
  #slack = 0;
  #smoke = 0;
  #roll = 11;
  #tumble = 0;
  #aloft = false;
  #high = 0;
  #alert = 0;

  constructor(rig: Rig, effects: Effects) {
    this.#rig = rig;
    this.#effects = effects;
    this.#rams = RAMS.map(([barrel, rod]) => new Piston(rig, barrel, rod));
    this.#paws = ["R", "L"].map((side) => ({
      bones: ["arm" + side, "stick" + side, "bucket" + side],
      sway: side,
      goal: WHIMS[0],
      swing: new Swing(52, 0.42),
      wait: 1,
    }));
  }

  reset(): void {
    this.#stride.reset();
    this.#ball.reset();
    this.#ease.reset();
    this.#face = undefined;
    this.#head.stop();
  }

  flinch(face: number, power: number): void {
    const way = wrapTurn(face - (this.#face ?? face));
    const [ahead, aside] = [Math.cos(way), Math.sin(way)];
    const force = Math.min(1, power / 62) + clamp((power - 62) / 150, 0, 0.9);
    const blow = this.#blow;
    if (force < blow.force * track(blow.age, REEL)) return;
    Object.assign(blow, { ahead, aside, force, twist: -blow.twist, age: 0 });
    this.#rock.kick(-ahead * force, aside * force * 0.6, aside * force);
    this.#snap.kick(ahead * force * 4, aside * force * 5, aside * force * 3);
    this.#ups.forEach((spring, i) => {
      spring.value += force * (ahead > 0 ? 0.2 : 0.07);
      spring.kick(force * (1.4 + i));
    });
    this.#sides.forEach((spring, i) => {
      spring.value = clamp(spring.value - aside * force * (0.2 + i * 0.06), -0.85, 0.85);
    });
    if (force > 1.1) this.#staggers(face, aside);
  }

  gulp(mass: number): void {
    if (this.#head.scene === "eat") return;
    if (this.#asides.every(({ at }) => at > 0.2)) this.#adds("snap");
    this.#spill = DINES.spills;
    this.#swallows(DINES.least + (1 - DINES.least) * clamp(mass / DINES.whole, 0, 1), -0.18);
  }

  swell(): void {
    this.#adds("roar");
  }

  #adds(name: keyof typeof ASIDES): void {
    this.#asides.push({ ...ASIDES[name], at: 0 });
  }

  #swallows(wide: number, at: number): void {
    Object.assign(this.#gullet, { wide, at });
  }

  #staggers(face: number, aside: number): void {
    const step = this.#stride.steps[aside > 0.4 || (aside > -0.4 && this.#blow.twist > 0) ? 0 : 1]!;
    if (step.swing > 0) return;
    step.at.x += Math.cos(face) * 3.8 * this.#size;
    step.at.z += Math.sin(face) * 3.8 * this.#size;
    step.face += this.#blow.twist * 0.35;
  }

  pose(stance: Stance, secs: number): void {
    this.#secs += secs;
    this.#size = stance.size;
    this.#head.play(stance, secs);
    this.#faces(stance);
    const speed = Math.hypot(stance.vx, stance.vz) / stance.size;
    this.#turned(stance, secs);
    const steps = this.#stepped(stance, secs);
    const posture = this.#posture(stance, speed, secs);
    this.#body(posture, secs);
    this.#neck(stance, posture);
    this.#tail(stance, posture, secs);
    this.#hands(posture, secs);
    this.#legs(stance, posture, steps, secs);
    for (const ram of this.#rams) ram.aim();
    this.#furnace(stance);
    this.#mouthful(posture);
    this.#swallowed(secs);
    this.#hang(stance, secs);
    this.#cloth(speed);
    this.#breathes(stance, speed, secs);
    this.#cools(stance, secs);
    this.#streaks(stance);
    this.#spills(stance, secs);
    this.#deeds(stance, secs);
    this.#lamps(stance);
  }

  #faces(stance: Stance): void {
    const { scene } = this.#head;
    if (scene !== this.#scene) {
      this.#view = inward(stance, stance.eye, this.#near).z < 0 ? -1 : 1;
      this.#long = actionOf("kaitai", "ult", 0, stance.size).reach;
      this.#whole = stance.size;
    }
    this.#scene = scene;
  }

  #dice(): number {
    this.#roll = (Math.imul(this.#roll, 1664525) + 1013904223) | 0;
    return (this.#roll >>> 8) / 16777216;
  }

  #turned({ face }: Stance, secs: number): void {
    const gone = wrapTurn(face - (this.#face ?? face));
    this.#face = face;
    if (secs > 0) this.#turn = chase(this.#turn, gone / secs, 14, secs);
  }

  #stepped(stance: Stance, secs: number): readonly Step[] {
    const { size, lift } = stance;
    const scene = this.#head.scene;
    const flying = lift > 0.5 || scene === "flung" || (scene === "down" && this.#head.at < 0.16);
    const yaw = scene === "attack2" ? track(this.#head.at, DEEDS.attack2.get("yaw")!) : 0;
    const walker = { ...stance, face: stance.face + yaw * this.#view + this.#turn * 0.1 };
    if (flying) {
      this.#aloft = true;
      return this.#stride.steps;
    }
    if (this.#aloft) {
      this.#aloft = false;
      this.#stride.stand(walker, size);
      if (scene !== "down") this.#sink.kick(-26);
    } else if (this.#stride.going || this.#blow.age > HELD * this.#blow.force)
      this.#stride.step(walker, size, secs);
    for (const step of this.#stride.steps) if (step.struck) this.#trod(stance, step);
    return this.#stride.steps;
  }

  #trod(stance: Stance, { at }: Step): void {
    const { size, vx, vz } = stance;
    const speed = Math.hypot(vx, vz) / size;
    const heavy = clamp(0.45 + speed / 60, 0.45, 1.3) * size;
    this.#sink.kick(-4.5 * heavy);
    this.#ups.forEach((spring, i) => {
      spring.kick(-0.1 * heavy * (1 + i * 0.4));
    });
    this.#effects.puff({
      x: at.x,
      y: 0.6,
      z: at.z,
      size: 6.5 * heavy,
      driftX: -vx * 0.12,
      driftY: 1.5,
      driftZ: -vz * 0.12,
      secs: 1.3,
      tone: "earth",
    });
    this.#effects.thud(at.x, at.z, heavy);
    if (speed > 30) this.#effects.scar({ x: at.x, z: at.z, size: 5.5 * size, kind: "crack" });
  }

  #posture(stance: Stance, speed: number, secs: number): Posture {
    const { full, vx, vz, face } = stance;
    const pose: Posture = { ...CALM };
    const weak = clamp((0.5 - full) * 2.4, 0, 1);
    const proud = this.#proud.to(full >= 0.75 ? 1 : 0, secs);
    const run = this.#run.to(clamp(speed / 40, 0, 1.15), secs);
    const breath = Math.sin(this.#secs * 2.1);
    const { phase } = this.#stride;
    const duty = clamp(0.68 - speed * 0.0076, 0.34, 0.66);
    const once = (phase - duty / 2) * TAU;
    const going = Math.min(1, run * 1.2);
    const wary = this.#guards(stance, secs);
    pose.y = -0.5 + breath * 0.14 + mix(proud - weak * 1.7, 1.9, wary);
    pose.y += going * (-1.0 - 0.8 * Math.cos(once * 2));
    pose.z = going * 0.75 * Math.cos(once);
    pose.pitch = -0.1 * run + going * 0.025 * Math.cos(once * 2 + 0.7);
    pose.roll = going * -0.035 * Math.cos(once);
    pose.yaw = going * -0.12 * Math.cos(phase * TAU);
    pose.tilt = going * 0.075 * Math.cos(once);
    pose.waist = going * 0.17 * Math.cos(phase * TAU);
    pose.bow = mix(proud * 0.13 - weak * 0.08, 0.27, wary) + breath * 0.01;
    pose.neck = mix(proud * 0.32 - weak * 0.34, 0.5, wary) - run * (0.02 + proud * 0.14);
    pose.neck += going * 0.11 * Math.sin(once * 2 + 0.4) + breath * 0.012;
    pose.nape = -proud * 0.1;
    pose.nod = proud * 0.06 - weak * 0.12;
    pose.waist += wary * 0.12 * Math.sin(this.#secs * 1.9);
    pose.look = wary * 0.24 * Math.sin(this.#secs * 1.9 + 0.7);
    pose.tail = mix(proud * (0.3 - run * 0.22) - weak * 0.22, 0.44, wary);
    pose.tail += going * 0.06 * Math.cos(once * 2 + 1.6);
    pose.curl = proud * 0.2 + going * 0.06 * Math.cos(once * 2 + 0.5);
    pose.whip =
      going * 0.3 * Math.sin(phase * TAU + 0.5) + (1 - going) * 0.12 * Math.sin(this.#secs * 0.9);
    pose.jaw = 0.05 + run * 0.14 + Math.max(proud, wary) * (0.26 + 0.08 * breath);
    pose.snout = proud * 0.09;
    pose.paws = run * 0.45 + going * 0.12 * Math.sin(once * 2);
    pose.fins = proud;
    const ahead = (vx * Math.cos(face) + vz * Math.sin(face)) / stance.size;
    const rush = clamp(ahead - this.#lag.to(ahead, secs), -40, 40);
    const lean = this.#lean.to(rush, secs);
    pose.pitch += clamp(lean * -0.0085, -0.24, 0.2);
    pose.y -= Math.abs(lean) * 0.045;
    pose.x += clamp(lean * -0.07, -1.8, 1.8);
    pose.roll += clamp(this.#turn * speed * 0.0021, -0.3, 0.3);
    const turning = clamp(this.#turn / 7, -1.2, 1.2);
    pose.look += turning * 0.7;
    pose.waist += turning * 0.36;
    pose.yaw -= turning * 0.26;
    pose.roll += turning * 0.1 * (1 - going);
    pose.y -= Math.abs(turning) * 1.1;
    this.#scans(stance, pose, 1 - Math.min(1, run * 0.6), secs);
    this.#leaks(pose, secs);
    const { scene } = this.#head;
    if (scene === "stun") this.#dazed(pose);
    else if (scene === "held") this.#struggles(pose);
    else if (scene === "eat") this.#devours(stance, pose);
    else if (scene === "ult") this.#inhales(stance, pose);
    else if (scene !== "calm") this.#acts(pose, DEEDS[scene]);
    this.#lends(pose, scene, secs);
    pose.look += pose.show * this.#shows(inward(stance, stance.eye, this.#near));
    return this.#reels(this.#ease.into(pose, scene, secs), stance, secs);
  }

  #lends(pose: Posture, scene: Scene, secs: number): void {
    this.#free = chase(this.#free, scene === "calm" ? 1 : 0, 16, secs);
    this.#asides = this.#asides.filter((aside) => (aside.at += secs) < aside.lasts);
    for (const { moves, at } of this.#asides)
      for (const [key, keys] of moves) pose[key] += track(at, keys) * this.#free;
  }

  #devours(stance: Stance, pose: Posture): void {
    pose.jaw *= 1 - ease(this.#head.at * 9);
    this.#acts(pose, DEEDS.eat);
    pose.x += clamp(this.#bites(stance).x - BITTEN.from, -4, 4) * track(this.#head.at, BRACED);
  }

  #inhales({ size }: Stance, pose: Posture): void {
    const { at } = this.#head;
    this.#acts(pose, DEEDS.ult);
    pose.girth += Math.max(0, this.#whole / size - 1) * track(at, FURNACE.full);
    const shudder = track(at, FURNACE.shudder);
    pose.roll += shudder * 0.035 * Math.sin(this.#secs * 67);
    pose.pitch += shudder * 0.02 * Math.sin(this.#secs * 79);
    pose.cock += shudder * 0.16 * Math.sin(this.#secs * 61);
    pose.jaw += shudder * 0.09 * Math.sin(this.#secs * 73);
  }

  #bites(stance: Stance): Vector3 {
    const { aimX, aimZ, face, size } = stance;
    const gap = (lot: Lot) => nearestIn(lot, aimX, aimZ).far;
    const [lot] = lotsNear(aimX, aimZ, 4).toSorted((one, two) => gap(one) - gap(two));
    const aside = BITTEN.aside * size * this.#view;
    const [x, z] = [aimX - Math.sin(face) * aside, aimZ + Math.cos(face) * aside];
    const at = lot ? nearestIn(lot, x, z) : { x, z };
    const roof = (lot?.h ?? Infinity) * BITTEN.share;
    const y = Math.min(BITTEN.high * size, Math.max(BITTEN.least, roof));
    return inward(stance, new Vector3(at.x, y, at.z), this.#bite);
  }

  #shows({ x, z }: Vector3): number {
    const { side, least, most } = FACED;
    return this.#view * clamp(Math.abs(Math.atan2(z, x)) - side, least, most);
  }

  #reels(pose: Posture, { marks }: Stance, secs: number): Posture {
    const blow = this.#blow;
    blow.age += secs;
    const { scene, at } = this.#head;
    const loose =
      scene === "flung" ? 1 - ease(at * 3) : scene === "down" || scene === "dead" ? 0 : 1;
    const much = blow.force * loose * (marks & MARK.steel ? 0.35 : 1) * track(blow.age, REEL);
    this.#rocked = blow.ahead * much;
    if (much === 0) return pose;
    const shoved = Math.max(0, -blow.ahead) * much;
    const shares: readonly (readonly [Partial<Posture>, number])[] = [
      [JOLTED, much],
      [SHOVED, shoved],
      [WRUNG, shoved * blow.twist],
      [DRIVEN, Math.max(0, blow.ahead) * much],
      [SWATTED, blow.aside * much],
    ];
    for (const [bends, share] of shares)
      for (const key in bends) pose[key as keyof Posture] += bends[key as keyof Posture]! * share;
    return pose;
  }

  #guards({ x, z, prey, size }: Stance, secs: number): number {
    const { scene } = this.#head;
    const near = prey ? Math.hypot(prey.x - x, prey.z - z) / size : Infinity;
    const fights = scene !== "calm" && scene !== "ult" && scene !== "leap" && scene !== "stun";
    this.#alert = near < 48 || fights ? 1.2 : Math.max(0, this.#alert - secs);
    return this.#wary.to(this.#alert > 0 ? 1 : 0, secs);
  }

  #acts(pose: Posture, moves: ReadonlyMap<keyof Posture, readonly Key[]>): void {
    const dead =
      this.#head.scene === "dead" || this.#head.scene === "down" || this.#head.scene === "flung";
    const calm = dead ? 1 - ease(this.#head.at * 5) : 1 - 0.35 * ease(this.#head.at * 8);
    for (const name in pose) {
      const key = name as keyof Posture;
      const keys = moves.get(key);
      if (dead || key === "neck" || key === "nod" || key === "whip") pose[key] *= calm;
      if (keys) pose[key] += track(this.#head.at, keys) * (SIDEWAYS.has(key) ? this.#view : 1);
    }
  }

  #dazed(pose: Posture): void {
    const at = this.#head.at;
    const dip = ease(at * 9) * (1 - ease((at - 0.3) * 4));
    pose.neck -= dip * 0.45;
    pose.nod -= dip * 0.35;
    pose.look += dip * 0.5 * Math.sin(at * 15);
    pose.cock += dip * 0.4 * Math.cos(at * 13);
    pose.roll += dip * 0.09 * Math.sin(at * 11);
    pose.y -= dip * 1.6;
    pose.jaw += dip * 0.4;
    pose.tail -= dip * 0.35;
  }

  #struggles(pose: Posture): void {
    const at = this.#secs;
    pose.pitch += 0.16 + 0.1 * Math.sin(at * 17);
    pose.roll += 0.16 * Math.sin(at * 13);
    pose.neck += 0.3 * Math.sin(at * 11);
    pose.look += 0.5 * Math.sin(at * 9);
    pose.jaw += 0.45 + 0.4 * Math.sin(at * 19);
    pose.whip += 0.9 * Math.sin(at * 10);
    pose.tail += 0.4;
    pose.paws += 0.8 * Math.sin(at * 21);
    pose.y -= 1.6 + 0.6 * Math.sin(at * 14);
  }

  #scans(stance: Stance, pose: Posture, free: number, secs: number): void {
    this.#scan -= secs;
    const { prey } = stance;
    if (this.#scan <= 0) {
      const seen = (this.#hunts *= -1) > 0;
      this.#scan = (seen ? 1.4 : 0.8) + this.#dice();
      this.#look.set(
        (seen ? 0.62 : -0.5) * (1 + this.#dice() * 0.5),
        (this.#dice() - 0.45) * 0.36 * free,
        (this.#dice() - 0.5) * 0.5 * free,
      );
    }
    this.#sight.lerp(this.#look, 1 - Math.exp(-3.4 * secs));
    const goal = this.#near.copy(this.#sight);
    if (prey) {
      const at = inward(stance, prey, new Vector3());
      goal.x = clamp(Math.atan2(at.z, Math.max(4, at.x)), -0.7, 0.7) * 0.8;
      goal.y = clamp((at.y - 17) / Math.max(14, Math.hypot(at.x, at.z)), -0.3, 0.3);
      goal.z *= 0.4;
    }
    const { x, y, z } = this.#gaze.to(goal.x, goal.y, goal.z, secs);
    pose.look += x;
    pose.nod += y;
    pose.cock += z;
  }

  #leaks(pose: Posture, secs: number): void {
    this.#leak -= secs;
    if (this.#leak < 0) {
      this.#slack += secs * 0.26;
      if (this.#leak < -0.9) {
        this.#leak = 2.5 + this.#dice() * 4;
        this.#snap.kick(0.8, 0, 0);
        this.#slack = 0;
      }
    } else this.#slack = chase(this.#slack, 0, 9, secs);
    pose.jaw += this.#slack;
  }

  #bend(name: string, pitch: number, yaw: number, roll: number): void {
    this.#rig.bones[name]!.quaternion.setFromEuler(bent.set(roll, -yaw, pitch, "YZX"));
  }

  #body(pose: Posture, secs: number): void {
    const { bones } = this.#rig;
    const rock = this.#rock.to(0, 0, 0, secs);
    const sink = clamp(this.#sink.to(0, secs), -5, 3);
    const shiver = Math.sin(this.#secs * 71) * 0.02 + Math.sin(this.#secs * 53) * 0.014;
    if (this.#head.scene === "flung") this.#tumble += secs * 5.2;
    else this.#tumble = this.#head.scene === "down" ? this.#tumble : 0;
    const flip = this.#head.scene === "flung" ? this.#tumble : 0;
    bones.hips!.position.x += pose.x;
    bones.hips!.position.y += pose.y + sink;
    bones.hips!.position.z += pose.z;
    this.#bend(
      "hips",
      pose.pitch + rock.x * 0.6 - Math.sin(flip) * 0.55,
      pose.yaw + rock.y,
      pose.roll + rock.z + Math.sin(flip * 0.8) * 0.5,
    );
    bones.torso!.position.y += pose.jack + shiver;
    bones.torso!.scale.setScalar(1 + pose.girth);
    this.#bend(
      "torso",
      pose.bow + rock.x * 0.4,
      pose.waist + rock.y * 0.5,
      pose.tilt + rock.z * 0.5,
    );
    for (const [name, share] of [
      ["finA", 0.3],
      ["finB", 0.36],
      ["finC", 0.4],
      ["finD", 0.44],
    ] as const)
      bones[name]!.rotation.z = -share * pose.fins + shiver * 0.6 * pose.fins;
  }

  #neck(stance: Stance, pose: Posture): void {
    const { bones } = this.#rig;
    const snap = this.#snap.value;
    const steady = this.#head.scene === "attack2" || this.#head.scene === "b" ? 0 : 1;
    const look = pose.look - steady * wrapTurn(pose.yaw + pose.waist) * 0.8;
    this.#bend("neck", pose.neck + snap.x * 0.02, look * 0.34, pose.cock * 0.12);
    this.#bend("nape", pose.nape, look * 0.26, pose.cock * 0.2);
    const held = pose.pitch + pose.bow + pose.neck + pose.nape;
    const nod = pose.nod - held * 0.9 + snap.x * 0.04;
    this.#bend(
      "head",
      nod,
      look * 0.4 + snap.y * 0.03,
      pose.cock * 0.68 - pose.roll * 0.8 - pose.tilt * 0.8,
    );
    bones.upper!.rotation.z = pose.snout;
    bones.jaw!.rotation.z = -clamp(pose.jaw + Math.abs(snap.x) * 0.02, 0, 1.25);
    this.#stretches(pose.stretch + (pose.aim > 0 ? this.#extends(stance, pose) : 0));
  }

  #stretches(far: number): void {
    const { bones } = this.#rig;
    const each = far / 4;
    const long = Math.max(1, (each + 0.6) / 3.0);
    bones.reach1!.position.x += each;
    bones.reach1!.scale.x = long;
    for (const name of ["reach2", "reach3", "reach4"]) bones[name]!.position.x += each / long;
    bones.head!.scale.x = 1 / long;
  }

  #extends(stance: Stance, pose: Posture): number {
    const rig = this.#rig;
    const from = rig.place("nape").at;
    const eats = this.#head.scene === "eat";
    const goal = new Vector3(78 / stance.size, 14, 0);
    if (eats) goal.copy(this.#bite);
    else if (stance.prey) inward(stance, stance.prey, goal);
    const way = goal.sub(from);
    const need = Math.max(0, way.length() - MOUTH + (eats ? 2 : -4));
    const live = this.#head.at > 0.5 && stance.prey ? 1 : pose.far;
    const far = Math.min(need * live, eats ? BITTEN.most : 70);
    const turn = new Quaternion().setFromUnitVectors(AHEAD, way.normalize());
    const { turn: held } = rig.place("nape");
    level(rig, "nape", held.slerp(turn, pose.aim));
    this.#bend("head", pose.nod * (1 - pose.aim), 0, pose.cock);
    return far * pose.aim;
  }

  #tail(_: Stance, pose: Posture, secs: number): void {
    const { bones } = this.#rig;
    const spin = this.#head.scene === "b" ? 0.5 : 1;
    const gone = this.#turn * secs * spin;
    const yaw = this.#head.scene === "b" ? 0.2 : 0;
    ["tail1", "tail2", "tail3"].forEach((name, i) => {
      const side = this.#sides[i]!;
      side.value = clamp(side.value + gone * TAIL_LAG[i]!, -0.85, 0.85);
      side.to(pose.whip * (0.3 + i * 0.05) + yaw, secs);
      const up = this.#ups[i]!.to(pose.tail * (0.46 - i * 0.08) + pose.curl * i * 0.42, secs);
      bones[name]!.quaternion.setFromEuler(bent.set(0, side.value, -up, "YZX"));
    });
  }

  #hands(pose: Posture, secs: number): void {
    const { bones } = this.#rig;
    const busy = this.#head.scene !== "calm";
    this.#paws.forEach((paw, i) => {
      paw.wait -= secs;
      if (paw.wait <= 0) {
        paw.wait = 0.4 + this.#dice() * 2.2;
        paw.goal = WHIMS[Math.floor(this.#dice() * WHIMS.length)]!;
      }
      const free = busy ? 0.15 : 1;
      const [raise, stick, scoop] = paw.goal;
      const [arm, fore, hand] = paw.bones;
      const { x, y, z } = paw.swing.to(
        raise * free + pose.paws * (0.8 + i * 0.12),
        stick * free + pose.dig,
        scoop * free + pose.scoop,
        secs,
      );
      const away = (i ? -1 : 1) * (0.12 + 0.18 * Math.sin(this.#secs * (1.3 + i * 0.4)) * free);
      this.#bend(arm, x * 0.75, away, 0);
      bones[fore]!.rotation.z = y * 0.8;
      bones[hand]!.rotation.z = z * 0.9;
    });
  }

  #legs(stance: Stance, pose: Posture, steps: readonly Step[], secs: number): void {
    const { size, face, lift } = stance;
    const scene = this.#head.scene;
    const kicking = this.#view > 0 ? 0 : 1;
    const low = Math.max(0, -this.#rig.bones.hips!.position.y + 12.6);
    LEGS.forEach((limb, i) => {
      const step = steps[i]!;
      const at = inward(stance, step.at, this.#near);
      let yaw = wrapTurn(step.face - face);
      let heel = 0;
      let fold = SHANK_REST + low * 0.05;
      if (step.swing > 0) {
        heel = track(step.swing, [
          [0, 0.7],
          [0.3, 1.25],
          [0.72, 0.1],
          [0.9, -0.22],
          [1, 0],
        ]);
        fold = track(step.swing, [
          [0, 1.4],
          [0.32, 0.85],
          [0.75, 1.9],
          [1, 2.2],
        ]);
      } else if (this.#stride.going) {
        const push = ease((step.stay - 0.5) * 2);
        heel = push * 0.7;
        fold = mix(2.2, 1.4, ease((step.stay - 0.25) * 1.33));
      }
      if (lift > 0.5 || scene === "flung" || scene === "down" || pose.loose > 0) {
        const air = this.#aerial(scene, i);
        const loose = scene === "leap" || (scene === "held" && lift > 0.5) ? 1 : pose.loose;
        at.lerp(air.at, loose);
        yaw *= 1 - loose;
        heel = mix(heel, air.heel, loose);
        fold = mix(fold, air.fold, loose);
      } else if (scene === "attack2" && i === kicking) {
        const up = track(this.#head.at, [
          [0.12, 0],
          [0.27, 3.4],
          [0.5, 3.0],
          [0.62, 0, "in"],
        ]);
        at.y = Math.max(at.y, up);
        heel = up * 0.12;
      }
      if (step.swing === 0) heel += this.#rocked * 0.24;
      this.#leg(limb, i, at, yaw, heel, fold, pose);
      this.#belt(limb.side, step, stance, secs);
    });
    if (scene === "attack2" && this.#head.hits(0.62))
      this.#stamps(stance, steps[kicking]!.at, 8 * size);
  }

  #aerial(scene: Scene, i: number): { at: Vector3; heel: number; fold: number } {
    const side = i ? -1 : 1;
    const t = this.#head.at - i * 0.035;
    if (scene === "leap") {
      const x = track(t, [
        [0.08, -4.5],
        [0.3, -2.5],
        [0.52, 5.5],
        [0.72, 4.2 - i * 2.4],
      ]);
      const y = track(t, [
        [0.08, -1.0],
        [0.28, 5.0],
        [0.54, 4.2],
        [0.72, 0],
      ]);
      return {
        at: new Vector3(x, y, side * 5.5),
        heel: track(t, [
          [0.08, 1.1],
          [0.3, 1.0],
          [0.56, -0.35],
          [0.72, -0.1],
        ]),
        fold: track(t, [
          [0.08, 1.2],
          [0.3, 1.0],
          [0.56, 2.1],
          [0.72, 2.25],
        ]),
      };
    }
    const kick = Math.sin(this.#secs * 9 + i * 2.4);
    const away = this.#head.scene === "down" ? 1 : 0;
    return {
      at: new Vector3(
        3.5 + kick * 3 - i * 4,
        5.5 - away * 1.5 + side * away * 2.5 + kick * 1.6,
        side * (6.3 + away * 1.6),
      ),
      heel: 0.5 + kick * 0.3,
      fold: 1.6,
    };
  }

  #leg(
    limb: Limb & { side: string },
    i: number,
    at: Vector3,
    yaw: number,
    heel: number,
    fold: number,
    pose: Posture,
  ): void {
    const rig = this.#rig;
    const pivot = heel >= 0 ? TOE : HEEL;
    const [c, s] = [Math.cos(heel), Math.sin(heel)];
    const [ahead, up] = [pivot - pivot * c + PIN * s, pivot * s + PIN * c];
    const hockX = ahead + SHANK * Math.cos(fold);
    const hockY = up + SHANK * Math.sin(fold);
    const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
    const goal = new Vector3(at.x + hockX * cy, at.y + hockY, at.z + hockX * sy);
    const out = (i ? -1 : 1) * (0.12 + pose.loose * 0.2 + Math.max(0, -pose.y - 5) * 0.09);
    const side = new Vector3(Math.cos(yaw * 0.5 + out), 0.12, Math.sin(yaw * 0.5 + out));
    reach(rig, limb, goal, side);
    level(rig, limb.end, spun.setFromEuler(bent.set(0, -yaw, fold - SHANK_REST, "YZX")).clone());
    level(rig, "foot" + limb.side, spun.setFromEuler(bent.set(0, -yaw, -heel, "YZX")).clone());
  }

  #belt(side: string, step: Step, stance: Stance, secs: number): void {
    const { bones } = this.#rig;
    const digs = this.#stride.going && step.swing <= 0 ? 7 + ease(step.stay * 2 - 1) * 16 : 0;
    const spins = step.swing > 0 ? 18 * (1 - step.swing) : 0;
    const gone = (this.#belts.get(side) ?? 0) + step.slid + (digs + spins) * secs;
    this.#belts.set(side, gone);
    const along = gone - Math.floor(gone / PITCH) * PITCH;
    bones["over" + side]!.position.x += along;
    bones["under" + side]!.position.x -= along;
    bones["fore" + side]!.rotation.z = -along / ROUND;
    bones["hind" + side]!.rotation.z = -along / ROUND;
    const quick = Math.abs(step.slid) / Math.max(secs, 1 / 240);
    if (quick < 9 || step.swing > 0 || this.#dice() > secs * 22) return;
    const back = -Math.sign(step.slid) * 3 * stance.size;
    this.#effects.puff({
      x: step.at.x + Math.cos(step.face) * back,
      y: 0.5,
      z: step.at.z + Math.sin(step.face) * back,
      size: 5 * stance.size,
      driftX: Math.cos(step.face) * back * 2,
      driftZ: Math.sin(step.face) * back * 2,
      secs: 1.2,
      tone: "earth",
    });
    this.#effects.scar({
      x: step.at.x,
      z: step.at.z,
      size: 4 * stance.size,
      face: step.face,
      kind: "drag",
    });
  }

  #stamps({ size }: Stance, at: Vector3, wide: number): void {
    this.#effects.puff({ x: at.x, y: 1, z: at.z, size: wide, secs: 1.6, tone: "earth" });
    this.#effects.scar({ x: at.x, z: at.z, size: wide, kind: "crack" });
    this.#effects.thud(at.x, at.z, 2.4 * size);
    this.#sink.kick(-14);
  }

  #furnace({ parts }: Stance): void {
    const { bones } = this.#rig;
    const { scene, at } = this.#head;
    const live = scene === "ult";
    const flicker = 1 + 0.07 * Math.sin(this.#secs * 47) + 0.05 * Math.sin(this.#secs * 83);
    const hot = live ? track(at, FURNACE.mouth) * flicker : 0;
    bones.ember!.scale.setScalar(Math.max(0.0001, hot));
    if (hot > 0) {
      bones.ember!.position.copy(this.#within("head", FURNACE.throat));
      bones.ember!.quaternion.copy(this.#rig.place("head").turn);
    }
    const open = live ? track(at, FURNACE.belly) : 0;
    FURNACE.doors.forEach(([name, spot], i) => {
      const bone = bones[name]!;
      const held = parts > (i ? 1 : 3) ? open : 0;
      bone.scale.setScalar(held > 0 ? 1 : 0.0001);
      if (held === 0) return;
      const out = this.#near.copy(spot);
      out.z *= 0.86 + 0.14 * Math.min(1, held * 2.5);
      bone.position.copy(this.#within("torso", out));
      bone.quaternion.copy(this.#rig.place("torso").turn);
    });
  }

  #blasts(stance: Stance, secs: number): void {
    const { x, z, face, size } = stance;
    const { at } = this.#head;
    const effects = this.#effects;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const long = this.#long;
    const root = Math.sqrt(size);
    const mouth = this.#rig.bones.upper!.localToWorld(MAW.at.clone());
    if (this.#head.within(ULT.opens, ULT.shuts)) {
      const power = ease((at - ULT.opens) / 0.7);
      effects.gather(this.#rig, { to: mouth, reach: DRAWN * size, power: 0.12 + 0.88 * power });
      if (this.#head.every(0.05))
        effects.flash(mouth.x, mouth.y, mouth.z, mix(...GLARE, power) * size * ease(power * 3));
    }
    STACKS.toReversed().forEach((spot, i) => {
      if (!this.#head.hits(ULT.spits + i * 0.024)) return;
      const top = this.#rig.bones.torso!.localToWorld(new Vector3(...spot));
      effects.fire({ x: top.x, y: top.y + size, z: top.z, size: 5 * size, secs: 0.6 });
    });
    if (this.#head.hits(ULT.fires)) {
      effects.flash(mouth.x, mouth.y, mouth.z, 30 * size);
      effects.thud(x, z, 6);
      this.#peels(stance, 0, 10 * size, 14 * root);
      for (const step of this.#stride.steps) this.#stamps(stance, step.at, 9 * size);
    }
    for (const { share, at: when } of PILLAR)
      if (this.#head.hits(when)) this.#flames(stance, mouth, share, mix(10, 22, share) * root);
    if (this.#head.within(ULT.fires, ULT.dies)) this.#torrent(stance, mouth, secs || FRAME);
    if (this.#head.within(ULT.strikes, ULT.dies) && this.#head.every(0.07))
      this.#flames(stance, mouth, 0.05 + 0.25 * this.#dice(), 8 * root);
    if (this.#head.hits(ULT.strikes)) {
      effects.thud(x + c * long * 0.5, z + s * long * 0.5, 5);
      for (const side of [-1, 1]) this.#peels(stance, side * WIDE * 0.6, 16 * size, 9 * root);
    }
    for (const { far, turn, at: when } of CHARGES) {
      if (!this.#head.hits(when)) continue;
      const way = face + turn * WIDE;
      this.#explodes(x + Math.cos(way) * far * long, z + Math.sin(way) * far * long, root);
    }
    if (this.#head.hits(1.55)) this.#hot = COOLS;
    if (this.#head.hits(1.93)) this.#adds("sag");
  }

  #peels({ x, z, face }: Stance, turn: number, from: number, wide: number): void {
    const way = face + turn;
    const [c, s] = [Math.cos(way), Math.sin(way)];
    const long = this.#long * (turn ? 0.9 : 1) - from;
    this.#effects.peel({ x: x + c * from, z: z + s * from, face: way, long, wide, secs: 0.42 });
  }

  #along({ x, z, face, size }: Stance, mouth: Vector3, share: number): Vector3 {
    return new Vector3(
      mix(mouth.x, x + Math.cos(face) * this.#long, share),
      mix(mouth.y, 7 * Math.sqrt(size), ease(share * 1.7)),
      mix(mouth.z, z + Math.sin(face) * this.#long, share),
    );
  }

  #flames(stance: Stance, mouth: Vector3, share: number, size: number): void {
    const { x, y, z } = this.#along(stance, mouth, share);
    this.#effects.fire({ x, y, z, size, secs: 1.1 + 0.5 * share });
  }

  #torrent(stance: Stance, mouth: Vector3, secs: number): void {
    const { face, size } = stance;
    const root = Math.sqrt(size);
    const reached = clamp((this.#head.at - ULT.fires) / (ULT.strikes - ULT.fires), 0.1, 1);
    const way = { dirX: Math.cos(face), dirY: -0.05, dirZ: Math.sin(face) };
    this.#jet += secs * TORRENT.every;
    for (; this.#jet > 1; this.#jet--) {
      const share = reached * this.#dice();
      const round = mix(...TORRENT.wide, share) * root;
      const at = this.#along(stance, mouth, share);
      const turn = this.#dice() * TAU;
      const out = Math.sqrt(this.#dice()) * round;
      const flung = {
        ...way,
        x: at.x - Math.sin(face) * Math.cos(turn) * out,
        y: Math.max(1, at.y + Math.sin(turn) * out),
        z: at.z + Math.cos(face) * Math.cos(turn) * out,
      };
      const { speed, sparks, hot, stones } = TORRENT;
      this.#effects.sparks({ ...flung, spread: 0.1, speed, count: sparks, size: hot * root });
      if (this.#dice() < stones)
        this.#effects.rubble({ ...flung, spread: 0.16, speed: 100, count: 5, size: 1.9 * root });
    }
  }

  #explodes(x: number, z: number, root: number): void {
    const effects = this.#effects;
    effects.rubble({ x, y: 1, z, dirY: 1.2, spread: 0.7, speed: 38, count: 14, size: 1.5 });
    effects.puff({ x, y: 4, z, size: 15 * root, driftY: 12, secs: 2.2 });
    effects.scar({ x, z, size: 12 * root, kind: "scorch" });
    effects.thud(x, z, 1.4);
  }

  #cools({ x, z, size }: Stance, secs: number): void {
    const was = this.#hot;
    this.#hot = Math.max(0, was - secs);
    if (PLUMES.some((at) => was > COOLS - at && this.#hot <= COOLS - at)) {
      const back = this.#rig.bones.torso!.localToWorld(new Vector3(-1.5, 9, 0));
      const wide = Math.max(18, 17 * size);
      this.#effects.puff({ ...spotOf(back), size: wide, driftY: 17, secs: 1.9, tone: "steam" });
    }
    if (was === 0 || Math.floor(was / 0.045) === Math.floor(this.#hot / 0.045)) return;
    const [name, spot] = VENTS[Math.floor(this.#dice() * VENTS.length)]!;
    const at = this.#rig.bones[name]!.localToWorld(spot.clone());
    const fresh = was / COOLS;
    this.#effects.puff({
      x: at.x,
      y: at.y,
      z: at.z,
      size: (3.4 + 3 * fresh) * size,
      driftX: (at.x - x) * 1.6,
      driftY: 9 + 14 * fresh,
      driftZ: (at.z - z) * 1.6,
      secs: 1.1,
      tone: "steam",
    });
  }

  #within(name: string, spot: Vector3): Vector3 {
    const bone = this.#rig.bones[name]!;
    bone.updateWorldMatrix(true, false);
    return this.#rig.object.worldToLocal(bone.localToWorld(spot.clone()));
  }

  #mouthful({ jaw, snout }: Posture): void {
    const rig = this.#rig;
    const bone = rig.bones.morsel!;
    const { scene, at } = this.#head;
    const big = scene === "eat" ? track(at, HELD_BIG) : 0;
    bone.scale.setScalar(Math.max(0.0001, big));
    if (big === 0) return;
    const [above, below] = GRIPS.map(([name, spot]) => this.#within(name, spot)) as [
      Vector3,
      Vector3,
    ];
    bone.position.lerpVectors(above, below, 0.5);
    bone.scale.y = clamp((jaw + snout) / GAPED, 0.3, 1) * big;
    bone.quaternion.copy(rig.place("upper").turn).slerp(rig.place("jaw").turn, 0.5);
    bone.quaternion.multiply(CARVED);
  }

  #swallowed(secs: number): void {
    const gullet = this.#gullet;
    const was = gullet.at;
    gullet.at = Math.min(1, was + secs / DOWN.secs);
    const { at, wide } = gullet;
    const bone = this.#rig.bones.bulge!;
    bone.scale.setScalar(0.0001);
    if (was < 1 && at >= 1) this.#digests(wide);
    if (at <= 0 || at >= 1) return;
    const path = THROAT.map(([name, spot]) => this.#within(name, spot));
    const run = track(at, DOWN.run);
    const nth = Math.min(path.length - 2, Math.floor(run));
    const [from, to] = [path[nth]!, path[nth + 1]!];
    bone.position.lerpVectors(from, to, run - nth);
    bone.quaternion.setFromUnitVectors(AHEAD, to.clone().sub(from).normalize());
    bone.scale.setScalar(Math.max(0.0001, track(at, DOWN.wide) * (0.7 + 0.3 * wide)));
  }

  #digests(wide: number): void {
    this.#sink.kick(-9 * wide);
    this.#rock.kick(0.5 * wide, 0, 0.25 * wide * this.#view);
    this.#stoked = Math.max(this.#stoked, 0.25 + 0.3 * wide);
    this.#smoke = 0;
  }

  #hang(stance: Stance, secs: number): void {
    const { bones, object } = this.#rig;
    const { size } = stance;
    const hook = bones.chain!.getWorldPosition(new Vector3());
    const full = size * bones.torso!.scale.x;
    const long = 4.95 * full;
    const heft = this.#head.scene === "calm" ? { pull: 430, drag: 3.6 } : { pull: 240, drag: 2.7 };
    const at = this.#ball.step(hook, { long, round: 2.1 * full, ...heft }, secs);
    const way = new Vector3().subVectors(at, hook);
    const far = Math.max(way.length(), 0.5);
    way.applyQuaternion(object.quaternion.clone().invert()).normalize();
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), way);
    level(this.#rig, "chain", turn);
    bones.chain!.scale.y = clamp(far / long, 0.4, 1.05);
    bones.ball!.scale.y = 1 / bones.chain!.scale.y;
    this.#pounds(stance, at, secs);
    if (this.#swings("ball"))
      this.#effects.sweep(this.#ball, {
        at,
        wide: BOB.wide * size,
        team: this.#rig.team,
        lamps: BOB.lamps.map((spot) => bones.ball!.localToWorld(spot.clone())),
      });
  }

  #swings(part: keyof typeof SWUNG): boolean {
    const span = SWUNG[part][this.#head.scene];
    return span !== undefined && this.#head.within(...span);
  }

  #streaks({ size }: Stance): void {
    if (!this.#swings("maw")) return;
    const { bones, team } = this.#rig;
    this.#effects.sweep(this.#head, {
      at: bones.upper!.localToWorld(MAW.at.clone()),
      wide: MAW.wide * size,
      team,
      lamps: HEADLIGHTS.map((spot) => bones.head!.localToWorld(spot.clone())),
    });
  }

  #pounds(stance: Stance, at: Vector3, secs: number): void {
    if (secs <= 0) return;
    const { size } = stance;
    const floor = 2.4 * size;
    const fell = (this.#high - at.y) / secs / size;
    if (this.#high > floor && at.y <= floor && fell > 24)
      this.#stamps(stance, at, clamp(fell * 0.09, 5, 11) * size);
    this.#high = at.y;
  }

  #cloth(speed: number): void {
    const { bones } = this.#rig;
    const wind = clamp(0.12 + speed * 0.012, 0, 0.7);
    ["sheetA", "sheetB", "sheetC"].forEach((name, i) => {
      const wave = Math.sin(this.#secs * (5 + speed * 0.12) - i * 1.1) * (0.12 + wind * 0.3);
      bones[name]!.rotation.set(-(wind * (0.35 + i * 0.12) + wave), 0, wave * 0.1);
    });
  }

  #breathes(stance: Stance, speed: number, secs: number): void {
    const { scene, at: since } = this.#head;
    this.#stoked = Math.max(0, this.#stoked - secs);
    const roars = this.#stoked > 0 || (scene === "b" && this.#head.within(0.3, 0.7));
    if ((scene === "dead" && since > 1) || this.#hot > 0) return;
    const every = roars ? 0.035 : speed > 20 ? 0.08 : this.#proud.value > 0.5 ? 0.13 : 0.24;
    this.#smoke -= secs;
    if (this.#smoke > 0) return;
    this.#smoke = every;
    const [x, y, z] = STACKS[Math.floor(this.#dice() * STACKS.length)]!;
    const at = this.#rig.bones.torso!.localToWorld(new Vector3(x, y, z));
    const big = roars ? 7 : speed > 20 ? 4.4 : 3.4;
    this.#effects.puff({
      x: at.x,
      y: at.y,
      z: at.z,
      size: big * stance.size,
      driftX: stance.vx * 0.25,
      driftY: roars ? 26 : 11,
      driftZ: stance.vz * 0.25,
      secs: roars ? 1.9 : 1.5,
      tone: "smoke",
    });
  }

  #deeds(stance: Stance, secs: number): void {
    const { size } = stance;
    const { scene } = this.#head;
    const spot = (name: string) => this.#rig.spot(name, new Vector3());
    if (scene === "attack0" || scene === "attack1") {
      if (this.#head.hits(0.2)) this.#clanks(spot("jaw"), 9);
    } else if (scene === "eat") this.#crumbles(stance);
    else if (scene === "a") {
      if (this.#head.hits(0.5)) this.#clanks(spot("jaw"), 22);
    } else if (scene === "b") {
      if (this.#head.within(0.5, 1.72) && this.#head.every(0.05)) this.#grinds(size);
    } else if (scene === "ult") this.#blasts(stance, secs);
    else if (scene === "down") {
      if (this.#head.hits(0.07)) this.#stamps(stance, spot("chest"), 13 * size);
    } else if (scene === "dead") {
      if (this.#head.hits(0.92)) this.#stamps(stance, spot("chest"), 18 * size);
      if (this.#head.hits(1.16)) this.#stamps(stance, spot("jaw"), 11 * size);
    }
  }

  #spills({ size }: Stance, secs: number): void {
    this.#spill = Math.max(0, this.#spill - secs);
    const chews = this.#head.scene === "eat" && this.#head.within(0.29, 0.9);
    if (!chews && this.#spill === 0) return;
    const { x, y, z } = this.#rig.bones.upper!.localToWorld(MAW.at.clone());
    const crunched = CRUNCHES.some((at) => this.#head.within(at, at + 0.06));
    this.#effects.crumbs({ x, y, z, power: size * (chews ? (crunched ? 2.6 : 1.3) : 0.7) });
  }

  #crumbles({ face, size }: Stance): void {
    const { x, y, z } = this.#rig.spot("jaw", new Vector3());
    const back = { dirX: -Math.cos(face), dirZ: -Math.sin(face) };
    if (this.#head.hits(0.29)) this.#clanks(new Vector3(x, y, z), 12);
    if (this.#head.hits(0.55)) {
      const torn = { x, y, z, ...back, dirY: 0.3, spread: 0.8 };
      this.#effects.rubble({ ...torn, speed: 17, count: 14, size: 1.1 * size });
      this.#effects.glass({ ...torn, speed: 14, count: 16, size: 0.9 });
      this.#effects.puff({ x, y: y - 2 * size, z, size: 6 * size, driftY: -5, secs: 1.4 });
    }
    if (this.#head.hits(CRUNCHES[1])) {
      this.#swallows(1, 0);
      this.#adds("swallow");
    }
    if (CRUNCHES.some((at) => this.#head.hits(at))) {
      this.#effects.rubble({ x, y, z, dirY: 0.2, speed: 8, count: 7, size: 0.8 * size });
      this.#effects.puff({ x, y: y - size, z, size: 2.6 * size, driftY: -9, secs: 0.8 });
    }
  }

  #grinds(size: number): void {
    const { x, y, z } = this.#rig.bones.torso!.getWorldPosition(new Vector3());
    const turn = this.#dice() * TAU;
    const [dirX, dirZ] = [Math.cos(turn), Math.sin(turn)];
    this.#effects.sparks({
      x: x + dirX * 3.6 * size,
      y,
      z: z + dirZ * 3.6 * size,
      dirX,
      dirY: 0.1,
      dirZ,
      spread: 0.45,
      speed: 30,
      count: 5,
      size: 1.1,
    });
  }

  #clanks({ x, y, z }: Vector3, count: number): void {
    this.#effects.sparks({ x, y, z, dirY: 0.5, spread: 1.3, speed: 34, count, size: 1 });
  }

  #lamps({ fallen }: Stance): void {
    const { bright } = this.#rig.coat;
    const { scene } = this.#head;
    if (scene === "dead") {
      const flicker = Math.sin(fallen * 61) + Math.sin(fallen * 37) > fallen * 2.4 - 0.6 ? 1 : 0.05;
      bright.value = fallen > 1.15 ? 0 : flicker;
    } else if (scene === "stun") bright.value = Math.sin(this.#secs * 47) > 0 ? 1 : 0.2;
    else bright.value = 1;
  }
}

export const kaitai: Mover = (rig, effects) => new Kaitai(rig, effects);
