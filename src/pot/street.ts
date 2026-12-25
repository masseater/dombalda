import {
  abs,
  cameraPosition,
  float,
  fract,
  fwidth,
  max,
  mix,
  normalize,
  normalWorld,
  positionWorld,
  pow,
  select,
  smoothstep,
  vec3,
} from "three/tsl";
import { DoubleSide, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from "three/webgpu";
import { f1, f3, FIXTURE, paintOf, ROOM } from "#/gloss/index.ts";
import type { F1, F3 } from "#/gloss/index.ts";
import { block, geometryOf, joined, lathe, placed, plain, strand } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import { plate } from "./cards.ts";
import type { Card } from "./cards.ts";
import { bright, dull, hue, murky, seam, walls } from "./murk.ts";
import type { Glow, Wall } from "./murk.ts";

export const PANE = { wide: 142, low: -25, high: 104, z: 128 };
const GROUND = -80;
const WIDE = 760;
const TALL = 260;
const ACROSS = 780;
const THICK = 5;

const GLOWS: readonly Glow[] = [
  { at: [0, 46, 60], paint: paintOf(0xfff3d8), reach: 330 },
  { at: [-300, 210, 420], paint: paintOf(0xffe9c0), reach: 560 },
  { at: [268, -10, 690], paint: paintOf(0xe8f2de), reach: 210 },
];

function around(z: number, way: 1 | -1): Wall[] {
  const { wide, low, high } = PANE;
  const rect = (left: number, right: number, bottom: number, top: number): Wall => ({
    from: [way > 0 ? left : right, bottom, z],
    right: [(right - left) * way, 0, 0],
    up: [0, top - bottom, 0],
  });
  return [
    rect(-WIDE, -wide, GROUND, TALL),
    rect(wide, WIDE, GROUND, TALL),
    rect(-wide, wide, GROUND, low),
    rect(-wide, wide, high, TALL),
  ];
}

function front(): Mesh {
  const { x, y, z } = positionWorld;
  const row = 9;
  const slip = f1(y.div(row).add(0.5).floor().mod(2).mul(6.5));
  const joint = seam(f1(x.add(slip)), 13, 0.45).max(seam(f1(y), row, 0.45));
  const tile = mix(hue(0x4c6152), hue(0x1f2620), joint);
  const board = mix(hue(0x5a3d28), hue(0x24170e), seam(f1(x), 26, 0.6));
  const wall = select(y.lessThan(PANE.low), tile, board);
  const shutter = mix(hue(0x8d8f86), hue(0x4a4b45), seam(f1(y), 9, 1.6));
  const pillar = seam(f1(x.add(60)), 290, 16);
  const sill = abs(y.sub(136))
    .lessThan(27)
    .and(abs(fract(x.div(118)).sub(0.5)).lessThan(0.3));
  const upstairs = select(
    sill,
    hue(0x14150f),
    mix(hue(0x6d6150), hue(0x3c342a), seam(f1(y), 11, 0.5)),
  );
  const shops = select(y.greaterThan(96), upstairs, mix(shutter, hue(0x57493a), pillar));
  const asphalt = mix(hue(0x3d3c37), hue(0xc9c6b8), smoothstep(5, 4, abs(z.sub(262))));
  const paving = mix(hue(0x7d786c), hue(0x4e4a42), seam(f1(x), 40, 0.6));
  const ground = select(z.lessThan(236), paving, asphalt);
  const paint = f3(
    select(normalWorld.y.greaterThan(0.5), ground, select(z.greaterThan(400), shops, wall)),
  );
  const { shape, material } = walls(
    [
      ...around(PANE.z + THICK, 1),
      ...around(PANE.z, -1),
      { from: [-WIDE, GROUND, ACROSS], right: [WIDE * 2, 0, 0], up: [0, 0, PANE.z - ACROSS] },
      { from: [WIDE, GROUND, ACROSS], right: [-WIDE * 2, 0, 0], up: [0, TALL, 0] },
    ],
    GLOWS,
    paint,
  );
  return new Mesh(shape, material);
}

function vendor(): Cast {
  const cans = Array.from({ length: 24 }, (_, at) => {
    const hue = [0xc4281c, 0xe9d9a6, 0x2f7a46, 0xd98a1c, 0x5b2c12][(at * 3) % 5]!;
    return placed(
      lathe(
        [
          [0, 0],
          [2.7, 0],
          [2.7, 9],
          [2.2, 9.8],
          [0, 9.8],
        ],
        () => bright(hue),
        10,
        1,
      ),
      { at: [(at % 8) * 7.4 - 26, 12 - Math.floor(at / 8) * 19, 14] },
    );
  });
  return joined([
    block([36, 66, 14], 2, dull(0xb8301c), 2),
    placed(
      block([31, 30, 0.6], 0.4, () => bright(0xeef0e2), 1),
      { at: [0, 10, 15] },
    ),
    ...cans,
    ...[0, 1, 2].map((row) =>
      placed(
        block([31, 0.9, 1.4], 0.3, () => bright(0x9aa094), 1),
        { at: [0, 11 - row * 19, 16] },
      ),
    ),
    placed(block([22, 6, 1], 0.6, dull(0x1c1f1a), 1), { at: [0, -48, 15] }),
  ]);
}

function sash(): Cast {
  const steel = () => plain(0x8f938c, 0.4);
  const { wide, low, high, z } = PANE;
  const middle = (low + high) / 2;
  const tall = (high - low) / 2;
  return joined([
    ...[-wide, wide].map((x) =>
      placed(block([2.4, tall + 2, 4], 0.7, steel, 2), { at: [x, middle, z + 3] }),
    ),
    placed(block([wide + 2, 2.4, 4], 0.7, steel, 2), { at: [0, high, z + 3] }),
    placed(block([wide + 8, 2, 8], 0.7, steel, 2), { at: [0, low, z + 6] }),
  ]);
}

function pole(): Cast {
  const wire = (y: number, z: number) =>
    strand(
      [
        [-WIDE, y, z],
        [-380, y - 14, z],
        [0, y - 4, z],
        [380, y - 16, z],
        [WIDE, y, z],
      ],
      () => 0.8,
      dull(0x1a1815),
      5,
      30,
    );
  return joined([
    placed(
      lathe(
        [
          [6, 0],
          [5, 320],
        ],
        dull(0x6d685d),
        14,
        4,
      ),
      { at: [-420, GROUND, 640] },
    ),
    wire(196, 640),
    wire(208, 646),
  ]);
}

function tubesInside(spot: F3, back: F3): F1 {
  const { ceiling, row, pair, tube, half, gap } = FIXTURE;
  const reach = float(ceiling).sub(spot.y).div(max(back.y, 0.01));
  const across = f1(spot.z.add(back.z.mul(reach)));
  const along = f1(spot.x.add(back.x.mul(reach)));
  const soft = fwidth(across).mul(0.7).add(0.06);
  const lines = [-row, 0, row].map((at) => {
    const off = abs(abs(across.sub(at)).sub(pair));
    return float(1)
      .sub(smoothstep(float(tube), soft.add(tube), off))
      .mul(float(tube).div(soft.add(tube)));
  });
  const ends = float(1).sub(smoothstep(half * 3 + gap - 1, half * 3 + gap + 1, abs(along)));
  return f1(
    lines
      .reduce((sum, each) => sum.add(each), float(0))
      .mul(ends)
      .mul(smoothstep(0.01, 0.05, back.y)),
  );
}

export function pane(): Mesh {
  const { wide, low, high, z } = PANE;
  const shape = new PlaneGeometry(wide * 2, high - low);
  shape.translate(0, (high + low) / 2, z);
  const spot = f3(positionWorld);
  const ray = normalize(spot.sub(cameraPosition));
  const back = f3(vec3(ray.x, ray.y, ray.z.negate()));
  const hit = spot.add(back.mul(float(150).div(max(abs(back.z), 0.05))));
  const bar = (level: number): F1 =>
    f1(smoothstep(1.1, 0.7, abs(hit.y.sub(level))).mul(smoothstep(151, 150, abs(hit.x.add(36)))));
  const gleam = select(
    cameraPosition.z.greaterThan(z),
    bar(98).max(bar(103.4)),
    tubesInside(spot, back),
  );
  const graze = pow(float(1).sub(abs(ray.z)), 3)
    .mul(0.5)
    .add(0.13);
  const material = new MeshBasicNodeMaterial();
  material.colorNode = ROOM.tube;
  material.opacityNode = f1(gleam).mul(graze).clamp(0, 1);
  material.transparent = true;
  material.depthWrite = false;
  material.side = DoubleSide;
  const mesh = new Mesh(shape, material);
  mesh.renderOrder = 40;
  return mesh;
}

export function street(): Mesh[] {
  const still = joined([
    sash(),
    pole(),
    placed(
      block([34, 25, 0.8], 0.4, () => bright(0x9c8452), 1),
      { at: [-177, 136, ACROSS - 1] },
    ),
    ...[-12, 12].map((x) =>
      placed(block([1.2, 25, 1], 0.4, dull(0x2a2119), 1), { at: [x - 177, 136, ACROSS - 2] }),
    ),
    placed(vendor(), { at: [268, GROUND + 66, ACROSS - 18], turn: [0, Math.PI, 0] }),
  ]);
  return [front(), new Mesh(geometryOf(still), murky(GLOWS))];
}

export function closed(): Card {
  const { wide, high, z } = PANE;
  return {
    print: plate("準備中"),
    at: [22 - wide, high - 17, z - 2],
    wide: 30,
    high: 12,
    light: 0.8,
  };
}
