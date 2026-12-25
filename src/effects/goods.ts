import {
  abs,
  attribute,
  clamp,
  floor,
  fract,
  mix,
  positionGeometry,
  positionLocal,
  step,
  texture,
  vec2,
} from "three/tsl";
import { BufferAttribute, MeshStandardNodeMaterial } from "three/webgpu";
import type { BufferGeometry } from "three/webgpu";
import { TAU } from "#/math.ts";
import { f1, f2, f3, f4, grainTexture, gravelAt, type V } from "#/render/index.ts";
import type { Dice } from "./dice.ts";
import { FACED, geometryOf, plate, type Face } from "./solid.ts";

export const GOODS = { sign: 0, sash: 1, cooler: 2, beam: 3, road: 4, lane: 5 } as const;
export type Goods = (typeof GOODS)[keyof typeof GOODS];

export const SPANS: Record<Goods, number> = [4.2, 1.9, 1.8, 5.2, 2, 2];
export const VARIED = 10000;
export const FINE = 100;

const DYES = {
  gravel: [0, 0, 0, 2],
  tint: [1, 1, 1, 1],
  rust: [0.12, 0.062, 0.04, 0],
  board: [0.66, 0.65, 0.6, 0],
  ink: [0.05, 0.05, 0.055, 0],
  yellow: [0.72, 0.42, 0.03, 0],
  red: [0.5, 0.045, 0.03, 0],
  green: [0.04, 0.25, 0.11, 0],
  alloy: [0.42, 0.42, 0.4, 0],
  pane: [0.035, 0.05, 0.055, 0],
  enamel: [0.6, 0.59, 0.53, 0],
  primer: [0.26, 0.075, 0.045, 0],
  tar: [0.05, 0.051, 0.054, 0],
  bed: [0.55, 0.46, 0.37, 3],
} as const;
type Dye = keyof typeof DYES;
const NAMES = Object.keys(DYES) as Dye[];

const block = ([x, y, z]: V, [w, h, d]: V, dye: Dye): Face[] => {
  const skin = NAMES.indexOf(dye);
  const corner = (i: number, j: number, k: number): V => [x + i * w, y + j * h, z + k * d];
  const side = (...points: V[]): Face => ({ points, skin });
  return [
    side(corner(1, -1, -1), corner(1, 1, -1), corner(1, 1, 1), corner(1, -1, 1)),
    side(corner(-1, -1, 1), corner(-1, 1, 1), corner(-1, 1, -1), corner(-1, -1, -1)),
    side(corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1), corner(-1, 1, -1)),
    side(corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1)),
    side(corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1)),
    side(corner(1, -1, -1), corner(-1, -1, -1), corner(-1, 1, -1), corner(1, 1, -1)),
  ];
};

const disc = ([x, y, z]: V, wide: number, dye: Dye): Face => ({
  skin: NAMES.indexOf(dye),
  points: Array.from({ length: 14 }, (_, i): V => {
    const turn = (i / 14) * TAU;
    return [x + Math.cos(turn) * wide, y + Math.sin(turn) * wide, z];
  }),
});

function sign(): Face[] {
  const panels: readonly (readonly [Dye, Dye])[] = [
    ["tint", "board"],
    ["board", "ink"],
    ["yellow", "ink"],
    ["red", "board"],
  ];
  return [
    ...block([0, 0, 0], [0.56, 2.1, 0.14], "board"),
    ...[1.3, -1.3].flatMap((y) => block([-0.8, y, 0], [0.26, 0.06, 0.05], "rust")),
    ...panels.flatMap(([back, print], n) =>
      [-1, 1].flatMap((side) => {
        const y = 1.56 - n * 1.04;
        return [
          ...block([0, y, side * 0.15], [0.5, 0.48, 0.02], back),
          ...block([0, y + 0.17, side * 0.18], [0.24, 0.17, 0.008], print),
          ...block([0, y - 0.24, side * 0.18], [0.38, 0.07, 0.008], print),
        ];
      }),
    ),
  ];
}

const shard = (points: V[]): Face[] =>
  [points, points.toReversed()].map((each) => ({ points: each, skin: NAMES.indexOf("pane") }));

const sash = (): Face[] => [
  ...[-0.92, 0.02, 0.92].flatMap((x) => block([x, 0, 0], [0.045, 0.74, 0.05], "alloy")),
  ...[-0.72, 0.72].flatMap((y) => block([0, y, 0], [0.95, 0.045, 0.05], "alloy")),
  ...block([-0.45, 0, 0], [0.43, 0.7, 0.01], "pane"),
  ...shard([
    [0.06, -0.7, 0],
    [0.88, -0.7, 0],
    [0.88, -0.1, 0],
    [0.4, -0.42, 0],
  ]),
];

const cooler = (): Face[] => [
  ...block([0, 0, 0], [0.48, 0.86, 0.36], "enamel"),
  ...[-0.4, 0.4].flatMap((y) => [
    disc([0, y, 0.365], 0.37, "ink"),
    disc([0, y, 0.372], 0.09, "alloy"),
    ...block([0, y, 0.37], [0.36, 0.016, 0.006], "alloy"),
    ...block([0, y, 0.37], [0.016, 0.36, 0.006], "alloy"),
  ]),
  ...[-0.36, 0.36].flatMap((x) => block([x, -0.92, 0], [0.05, 0.06, 0.42], "rust")),
  ...block([-0.49, -0.35, 0], [0.012, 0.36, 0.26], "ink"),
];

const beam = (): Face[] => [
  ...[-0.2, 0.2].flatMap((y) => block([0, y, 0], [2.6, 0.026, 0.2], "primer")),
  ...block([0, 0, 0], [2.6, 0.19, 0.016], "primer"),
  ...[-2.1, 2.1].flatMap((x) => block([x, 0, 0], [0.02, 0.18, 0.18], "rust")),
];

const road = (dice: Dice): Face[] =>
  plate([1, 0.1, 1], 17, 0.17, dice, 1).map((face) => ({
    ...face,
    skin: NAMES.indexOf(face.skin === FACED ? "tar" : "bed"),
  }));

const lane = (dice: Dice): Face[] => [
  ...road(dice),
  ...block([0, 0.102, 0.5], [0.8, 0.004, 0.045], "board"),
];

export function goodsOf(dice: Dice): BufferGeometry {
  const each = [sign(), sash(), cooler(), beam(), road(dice), lane(dice)];
  const shape = geometryOf(each.flat());
  const which = each.flatMap((faces, n) =>
    faces.flatMap(({ points }) => Array.from({ length: (points.length - 2) * 3 }, () => n)),
  );
  const skins = shape.getAttribute("skin");
  const dyes = Array.from({ length: skins.count }, (_, i) => DYES[NAMES[skins.getX(i)]!]).flat();
  shape.deleteAttribute("skin");
  shape.setAttribute("dye", new BufferAttribute(new Float32Array(dyes), 4));
  shape.setAttribute("which", new BufferAttribute(new Float32Array(which), 1));
  return shape;
}

export function painted(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const [own, dye] = [f4(attribute("own", "vec4")), f4(attribute("dye", "vec4"))];
  const whole = f1(floor(own.w));
  const mine = f1(floor(whole.div(VARIED)));
  const scale = f1(whole.sub(mine.mul(VARIED)).div(FINE));
  const seed = f1(fract(own.w));
  const metres = f3(positionGeometry.mul(scale));
  const flat = vec2(metres.x.add(metres.z.mul(0.7)), metres.y.add(metres.z.mul(0.7)));
  const worn = f4(texture(grainTexture(), f2(flat.mul(0.19).add(seed))));
  const paint = f3(mix(dye.xyz, own.xyz, clamp(dye.w, 0, 1)));
  const dusted = f3(mix(paint, f3(paint.mul(0.5).add(0.12)), worn.x.mul(0.55)));
  const stones = gravelAt(f2(flat.add(seed.mul(17))));
  const raw = f3(mix(stones, stones.mul(dye.xyz), step(2.5, dye.w)));
  m.colorNode = mix(dusted.mul(worn.w.mul(0.5).add(0.7)), raw, step(1.5, dye.w));
  m.roughnessNode = mix(worn.x.mul(0.3).add(0.5), 0.95, step(1.5, dye.w));
  m.positionNode = positionLocal.mul(step(abs(f1(attribute("which", "float")).sub(mine)), 0.5));
  return m;
}
