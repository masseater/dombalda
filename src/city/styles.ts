import { int, uniformArray } from "three/tsl";
import { Color, Vector4 } from "three/webgpu";
import { f4 } from "#/render/index.ts";
import type { F1, F4 } from "#/render/index.ts";

type Rect = readonly [x0: number, x1: number, y0: number, y1: number];

export const GLASS = { clear: 0, frosted: 1, shutter: 2, louver: 3, solid: 4, open: 5 } as const;
export const ROOM = {
  dark: 0,
  home: 1,
  office: 2,
  shop: 3,
  corridor: 4,
  hall: 5,
  garage: 6,
} as const;

interface Look {
  a?: Rect;
  b?: Rect;
  panes?: readonly [number, number];
  bar?: number;
  frame?: number;
  recess?: number;
  glass?: keyof typeof GLASS;
  room?: keyof typeof ROOM;
  veil?: number;
  keep?: number;
  over?: number;
  rail?: number;
  band?: readonly [number, number];
  metal?: number;
  lit?: number;
  tint?: number;
  mirror?: number;
}

const SILVER = 0xa9adad;
const BRONZE = 0x5b5048;
const WHITE = 0xe4e4df;
const BLACK = 0x2b2b2c;

const LOOKS = {
  blank: {},
  punch: { a: [0.2, 0.8, 0.95, 2.3], panes: [2, 1], room: "office", veil: 0.5 },
  slim: { a: [0.3, 0.7, 0.6, 2.5], panes: [1, 1], bar: 0.7, metal: BRONZE, room: "office" },
  broad: { a: [0.07, 0.93, 0.85, 2.55], panes: [3, 1], room: "office", veil: 0.5 },
  ribbon: { a: [0, 1, 0.95, 2.6], panes: [2, 1], recess: 0.12, room: "office", veil: 0.45 },
  bands: {
    a: [0, 1, 0.9, 2.75],
    panes: [2, 1],
    recess: 0.08,
    room: "office",
    mirror: 0.2,
    tint: 0x9db4ac,
  },
  curtain: {
    a: [0, 1, 0.04, 0.98],
    panes: [2, 1],
    bar: 0.27,
    frame: 0.06,
    recess: 0.05,
    room: "office",
    metal: SILVER,
    mirror: 0.3,
    tint: 0x8fa9ae,
    veil: 0.3,
    lit: 0.4,
  },
  dark: {
    a: [0.02, 0.98, 0.03, 0.97],
    panes: [1, 1],
    bar: 0.3,
    frame: 0.05,
    recess: 0.1,
    room: "office",
    metal: BLACK,
    mirror: 0.24,
    tint: 0x7f8c8c,
    veil: 0.25,
  },
  fins: {
    a: [0.09, 0.91, 0.03, 0.97],
    panes: [2, 1],
    bar: 0.24,
    recess: 0.35,
    room: "office",
    metal: SILVER,
    mirror: 0.26,
    tint: 0x93aab2,
    veil: 0.3,
    lit: 0.42,
  },
  terrace: {
    a: [0.05, 0.5, 0.06, 2.1],
    b: [0.6, 0.9, 0.06, 2.1],
    panes: [2, 2],
    room: "home",
    over: 1.55,
    rail: 1.12,
    veil: 0.75,
  },
  corridor: {
    a: [0, 1, 1.15, 2.72],
    frame: 0,
    recess: 0.18,
    room: "corridor",
    glass: "open",
    lit: 1,
  },
  small: { a: [0.36, 0.64, 1.15, 2.05], panes: [1, 1], glass: "frosted", room: "home", keep: 0.72 },
  few: { a: [0.3, 0.7, 1, 2.1], panes: [2, 1], room: "home", keep: 0.4, veil: 0.7 },
  stairwell: { a: [0.18, 0.82, 1.25, 2.2], panes: [3, 1], glass: "frosted", room: "hall", lit: 1 },
  shopfront: {
    a: [0.03, 0.97, 0.12, 2.75],
    panes: [4, 1],
    bar: 0.8,
    recess: 0.35,
    room: "shop",
    metal: SILVER,
    lit: 0.75,
    veil: 0,
  },
  shutter: { a: [0.04, 0.96, 0.02, 2.75], frame: 0.08, recess: 0.2, glass: "shutter", lit: 0 },
  lobby: {
    a: [0.02, 0.98, 0.08, 0.86],
    panes: [2, 1],
    bar: 0.74,
    recess: 0.7,
    room: "hall",
    metal: BRONZE,
    lit: 1,
    veil: 0,
    mirror: 0.12,
  },
  pilotis: {
    a: [0.06, 0.94, 0, 0.88],
    frame: 0,
    recess: 0.4,
    room: "garage",
    glass: "open",
    lit: 1,
  },
  homely: {
    a: [0.22, 0.78, 0.95, 2.05],
    panes: [2, 1],
    room: "home",
    keep: 0.8,
    veil: 0.8,
    metal: WHITE,
  },
  garden: {
    a: [0.12, 0.7, 0.35, 2.15],
    b: [0.8, 0.95, 1.2, 1.95],
    panes: [2, 1],
    room: "home",
    keep: 0.92,
    veil: 0.7,
    metal: BRONZE,
    over: 0.65,
  },
  show: {
    a: [0.05, 0.95, 0.5, 3.1],
    panes: [1, 1],
    recess: 0.5,
    room: "shop",
    metal: BRONZE,
    lit: 0.95,
    veil: 0,
  },
  loading: {
    a: [0.08, 0.92, 0.05, 4.4],
    frame: 0.12,
    recess: 0.3,
    glass: "shutter",
    metal: 0x8f979b,
    lit: 0,
  },
  clerestory: { a: [0.08, 0.92, 0.62, 0.84], panes: [4, 1], glass: "frosted", room: "hall" },
  vents: { a: [0.15, 0.85, 0.9, 2.4], frame: 0.05, recess: 0.15, glass: "louver", keep: 0.6 },
  screen: { a: [0, 1, 0, 1], frame: 0.05, recess: 0.2, glass: "louver" },
  flat: {},
} satisfies Record<string, Look>;

export type StyleName = keyof typeof LOOKS;
export const STYLES: Record<StyleName, Look> = LOOKS;

interface Finish {
  seam?: readonly [x: number, y: number];
  gap?: number;
  dark?: number;
  rough?: number;
  metal?: number;
  mottle?: number;
  streak?: number;
  wave?: number;
  chip?: readonly [x: number, y: number];
  vary?: number;
  floor?: number;
}

const NONE = 1e4;

const COATS = {
  spray: { seam: [NONE, 1], gap: 0.03, dark: 0.45, mottle: 0.16, streak: 0.7, floor: 1 },
  tile: {
    seam: [3.2, 1],
    gap: 0.025,
    dark: 0.4,
    rough: 0.42,
    mottle: 0.08,
    streak: 0.4,
    chip: [0.1, 0.05],
    vary: 0.16,
    floor: 1,
  },
  concrete: {
    seam: [1.8, 0.9],
    gap: 0.018,
    dark: 0.3,
    mottle: 0.3,
    streak: 0.9,
    chip: [1.8, 0.9],
    vary: 0.07,
  },
  board: { seam: [0.6, NONE], gap: 0.02, dark: 0.35, mottle: 0.12, streak: 0.7 },
  siding: {
    seam: [3.03, 0.455],
    gap: 0.02,
    dark: 0.35,
    mottle: 0.1,
    streak: 0.45,
    chip: [0.4, 0.15],
    vary: 0.12,
  },
  ribs: {
    rough: 0.5,
    metal: 0.25,
    mottle: 0.14,
    streak: 1,
    wave: 0.28,
    seam: [0.9, 3.6],
    gap: 0.015,
  },
  stone: {
    seam: [1.2, 0.8],
    gap: 0.02,
    dark: 0.5,
    rough: 0.36,
    mottle: 0.12,
    streak: 0.3,
    chip: [1.2, 0.8],
    vary: 0.1,
  },
  brick: {
    seam: [NONE, 1],
    gap: 0.03,
    dark: 0.2,
    rough: 0.85,
    mottle: 0.2,
    streak: 0.7,
    chip: [0.22, 0.075],
    vary: 0.5,
    floor: 1,
  },
  plate: {
    seam: [1.6, 0.98],
    gap: 0.03,
    dark: 0.55,
    rough: 0.35,
    metal: 0.45,
    mottle: 0.06,
    streak: 0.3,
  },
  mortar: { seam: [NONE, NONE], rough: 0.92, mottle: 0.3, streak: 1 },
  wood: {
    seam: [0.18, NONE],
    gap: 0.015,
    dark: 0.6,
    mottle: 0.25,
    streak: 0.5,
    chip: [0.18, 3],
    vary: 0.3,
  },
  pleat: { seam: [0.5, NONE], gap: 0.1, dark: 0.25, mottle: 0.16, streak: 0.8, wave: 0.5 },
  membrane: { seam: [1.05, NONE], gap: 0.05, dark: 0.12, mottle: 0.4, streak: 0 },
  slabs: { seam: [3, 3], gap: 0.05, dark: 0.75, mottle: 0.5, streak: 0 },
  kawara: {
    seam: [NONE, 0.24],
    gap: 0.05,
    dark: 0.55,
    rough: 0.5,
    mottle: 0.16,
    wave: 0.3,
    chip: [0.3, 0.24],
    vary: 0.18,
  },
  slate: {
    seam: [NONE, 0.19],
    gap: 0.022,
    dark: 0.4,
    rough: 0.8,
    mottle: 0.3,
    chip: [0.45, 0.19],
    vary: 0.14,
  },
  batten: {
    seam: [0.42, NONE],
    gap: 0.04,
    dark: -0.18,
    rough: 0.45,
    metal: 0.3,
    mottle: 0.2,
    streak: 0.3,
  },
  floor: { seam: [0.5, 0.5], gap: 0.01, dark: 0.12, mottle: 0.2 },
} satisfies Record<string, Finish>;

export type FinishName = keyof typeof COATS;
export const FINISHES: Record<FinishName, Finish> = COATS;

const color = new Color();
const rgb = (hex: number, last: number): Vector4 => {
  color.setHex(hex);
  return new Vector4(color.r, color.g, color.b, last);
};

const SHUT: Rect = [0, 0, 0, 0];

const packed = (look: Look): Vector4[] => {
  const { a = SHUT, b = SHUT, panes = [1, 1], band = [0, 0] } = look;
  return [
    new Vector4(...a),
    new Vector4(...b),
    new Vector4(panes[0], panes[1], look.bar ?? 0, look.frame ?? 0.05),
    new Vector4(
      look.recess ?? 0.16,
      GLASS[look.glass ?? "clear"],
      ROOM[look.room ?? "dark"],
      look.veil ?? 0.4,
    ),
    rgb(look.metal ?? SILVER, look.lit ?? 0.34),
    new Vector4(band[0], band[1], look.over ?? 0, look.rail ?? 0),
    rgb(look.tint ?? 0xc4cdc8, look.mirror ?? 0.09),
    new Vector4(look.keep ?? 1, 0, 0, 0),
  ];
};

const coated = (finish: Finish): Vector4[] => {
  const { seam = [NONE, NONE], chip = [1, 1] } = finish;
  return [
    new Vector4(seam[0], seam[1], finish.gap ?? 0.02, finish.dark ?? 0.35),
    new Vector4(
      finish.rough ?? 0.82,
      finish.metal ?? 0,
      finish.mottle ?? 0.1,
      finish.streak ?? 0.5,
    ),
    new Vector4(chip[0], chip[1], finish.vary ?? 0, finish.wave ?? 0),
    new Vector4(finish.floor ?? 0, 0, 0, 0),
  ];
};

const STYLE_ROWS = 8;
const FINISH_ROWS = 4;

export interface LookNodes {
  a: F4;
  b: F4;
  panes: F4;
  glass: F4;
  metal: F4;
  over: F4;
  tint: F4;
  rest: F4;
}

export interface FinishNodes {
  seam: F4;
  body: F4;
  chip: F4;
  rest: F4;
}

export function looks(): {
  look: (at: F1) => LookNodes;
  finish: (at: F1) => FinishNodes;
} {
  const styles = uniformArray<"vec4">(Object.values(STYLES).flatMap(packed), "vec4");
  const finishes = uniformArray<"vec4">(Object.values(FINISHES).flatMap(coated), "vec4");
  const from = (table: typeof styles, at: F1, rows: number) => (n: number) =>
    f4(f4(table.element(int(at).mul(rows).add(n))).toVar());
  return {
    look(at) {
      const row = from(styles, at, STYLE_ROWS);
      return {
        a: row(0),
        b: row(1),
        panes: row(2),
        glass: row(3),
        metal: row(4),
        over: row(5),
        tint: row(6),
        rest: row(7),
      };
    },
    finish(at) {
      const row = from(finishes, at, FINISH_ROWS);
      return { seam: row(0), body: row(1), chip: row(2), rest: row(3) };
    },
  };
}
