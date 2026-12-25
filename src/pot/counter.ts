import {
  cameraPosition,
  dot,
  float,
  max,
  mix as blend,
  normalize,
  positionLocal,
  positionWorld,
  pow,
  reflect,
  select,
  smoothstep,
  texture,
  uv,
  vec3,
} from "three/tsl";
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
} from "three/webgpu";
import { clamp, mix, TAU } from "#/math.ts";
import { coated, f1, f3, FIXTURE, flat, mixPaint, overhead, paintOf, ROOM } from "#/gloss/index.ts";
import type { Paint } from "#/gloss/index.ts";
import {
  ball,
  block,
  geometryOf,
  joined,
  kneaded,
  lathe,
  mottle,
  placed,
  strand,
  tube,
} from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";

const TOP = -9.4;
const SHELF = -21;

const plain = (hex: number, shine = 1): Coat => {
  const paint = paintOf(hex);
  return { raw: paint, done: paint, shine };
};

function polished(paint: Paint): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial();
  const eye = f3(normalize(cameraPosition.sub(positionWorld)));
  const up = vec3(0, 1, 0);
  const facing = max(dot(up, eye), 0.02);
  const fresnel = pow(float(1).sub(facing), 5).mul(0.75).add(0.05);
  const gleam = overhead(f3(positionWorld), f3(reflect(eye.negate(), up)), f1(float(0.5)));
  const far = smoothstep(50, 170, positionWorld.xz.length());
  const base = flat(paint).mul(blend(float(1), float(0.42), far));
  material.colorNode = blend(
    base.add(ROOM.ceiling.mul(fresnel)),
    ROOM.tube,
    gleam.mul(fresnel.mul(2).add(0.34)).clamp(0, 1),
  );
  return material;
}

function board(paint: Paint, half: Point, high: number, soft: number): Mesh {
  const cast = placed(
    block(half, soft, () => ({ raw: paint, done: paint, shine: 1 }), 6),
    { at: [0, high - half[1], 0] },
  );
  return new Mesh(geometryOf(cast), polished(paint));
}

function grate(radius: number): Cast {
  const bars = Array.from({ length: 6 }, (_, at) => {
    const turn = (at / 6) * TAU + TAU / 12;
    return placed(
      tube(
        (v) => [mix(radius - 7, radius + 9, v), Math.sin(v * Math.PI) * 0.7, 0],
        () => 1,
        () => plain(0x1c1a18, 0.9),
        10,
        10,
      ),
      { at: [0, TOP + 0.9, 0], turn: [0, -turn, 0] },
    );
  });
  return joined(bars);
}

function knob(): Cast {
  return joined([
    lathe(
      [
        [0, 2.6],
        [4.6, 2.6],
        [5, 2.2],
        [5.4, 0],
      ],
      () => plain(0x2a2522, 1.4),
      36,
      3,
      (angle) => 1 + Math.max(0, Math.cos(angle * 14)) * 0.03,
    ),
    placed(
      block([0.35, 0.2, 2], 0.12, () => plain(0xf3ead2, 1), 4),
      { at: [0, 2.75, 2.4] },
    ),
  ]);
}

const PLATE = 0xf7f1e2;

function plate(radius: number, rim = 0x9c2a1c): Cast {
  return lathe(
    [
      [0, 0.5],
      [radius * 0.62, 0.5],
      [radius * 0.76, 0.9],
      [radius, 2.1],
      [radius * 1.02, 1.9],
      [radius * 0.74, 0],
      [0, 0],
    ],
    (_, v) => plain(v > 0.44 && v < 0.5 ? rim : PLATE, 1.5),
    48,
    5,
  );
}

function napolitan(): Cast {
  const strands = Array.from({ length: 42 }, (_, at) => {
    const turn = at * 2.4;
    const far = 1.6 + (at % 7) * 0.72;
    const high = 3.4 - far * 0.32;
    return strand(
      [0, 1, 2, 3, 4].map((step): Point => {
        const a = turn + step * 0.62;
        const r = far + Math.sin(step * 2.1 + at) * 0.7;
        return [Math.cos(a) * r, high + Math.sin(step * 1.7 + at) * 0.7, Math.sin(a) * r];
      }),
      () => 0.36,
      () => plain(at % 3 ? 0xe06a24 : 0xf08a3a, 1.5),
      6,
      16,
    );
  });
  const lifted = Array.from({ length: 11 }, (_, at) => {
    const x = Math.sin(at * 1.9) * 0.9;
    const z = Math.cos(at * 2.7) * 0.8;
    return strand(
      [
        [x * 2.2, 2.6, z * 2.2],
        [x * 1.1, 7, z * 1.1],
        [x * 1.3, 11.4, z],
        [x * 0.5, 12.6, z * 0.6],
      ],
      () => 0.34,
      () => plain(at % 2 ? 0xe06a24 : 0xf08a3a, 1.5),
      6,
      16,
    );
  });
  const steel = () => plain(0xc9ccc8, 2);
  const fork = joined([
    ...[-0.75, -0.25, 0.25, 0.75].map((z) =>
      strand(
        [
          [-1.6, 11.7, z],
          [0.2, 12.3, z],
          [2.4, 12.4, z * 0.9],
        ],
        () => 0.17,
        steel,
        6,
        8,
      ),
    ),
    strand(
      [
        [2.2, 12.4, 0],
        [4.4, 12.9, 0],
        [9.6, 15.6, 0],
        [13.6, 17.2, 0],
      ],
      (v) => 0.5 + v * 0.34,
      steel,
      10,
      20,
    ),
  ]);
  const bits = Array.from({ length: 9 }, (_, at) => {
    const turn = at * 2.2;
    const far = 1.8 + (at % 4) * 1.1;
    return placed(
      lathe(
        [
          [0.3, 0],
          [0.3, 0.4],
          [0.95, 0.42],
          [1, 0],
        ],
        () => plain(at % 2 ? 0x3f8a34 : 0xd9563c, 1.4),
        16,
        2,
      ),
      { at: [Math.cos(turn) * far, 3.6 - far * 0.2, Math.sin(turn) * far], turn: [0.4, at, 0.3] },
    );
  });
  return joined([plate(10), ...strands, ...lifted, fork, ...bits]);
}

function melon(): Cast {
  const glass = lathe(
    [
      [0, 0],
      [3.4, 0],
      [3.2, 0.5],
      [0.8, 1.2],
      [0.8, 2.6],
      [3, 4],
      [3.7, 8],
      [4.1, 11.5],
      [3.8, 11.6],
      [3.4, 10.8],
      [0, 10.8],
    ],
    (_, v) => {
      const paint = mixPaint(paintOf(0x1f8f4a), paintOf(0x7fd07a), clamp((v - 0.45) * 2, 0, 1));
      return v < 0.4
        ? plain(0xe4efe2, 2)
        : { raw: paint, done: paint, shine: v > 0.86 ? 1.4 : 2.2 };
    },
    40,
    4,
  );
  const ice = placed(
    kneaded(
      ball(3, () => plain(0xfdf3dc, 0.9), 26),
      ([x, y, z], [nx, ny, nz]) => {
        const lump = (mottle(x * 1.4, y * 1.4, z * 1.4) - 0.5) * 0.7;
        return [x + nx * lump, y * 0.86 + ny * lump, z + nz * lump];
      },
    ),
    { at: [0, 12.1, 0] },
  );
  const cherry = joined([
    placed(
      ball(1, () => plain(0xc4161c, 2.2), 16),
      { at: [1.2, 15.2, 0.6] },
    ),
    strand(
      [
        [1.2, 16, 0.6],
        [1.6, 17.4, 0.5],
        [2.8, 18.6, 0.2],
      ],
      () => 0.13,
      () => plain(0x5a7a2a, 1),
      6,
      10,
    ),
  ]);
  return joined([glass, ice, cherry]);
}

function omelet(): Cast {
  const egg = kneaded(
    ball(1, (_, v) => plain(v > 0.2 ? 0xf6c53a : 0xe9a92c, 1.3), 40),
    ([x, y, z]) => [x * 8 * (1 - Math.abs(x) ** 3 * 0.1), y * 3.6 + 3, z * 4.6],
  );
  const sauce = strand(
    [
      [-5, 5.8, -1.6],
      [-2.6, 6.8, 1.4],
      [0, 7, -1.4],
      [2.6, 6.8, 1.4],
      [5, 5.8, -1.2],
    ],
    () => 0.7,
    () => plain(0xc8200f, 2),
    10,
    40,
  );
  const parsley = Array.from({ length: 8 }, (_, at) =>
    placed(
      ball(0.8, () => plain(0x3f7d2c, 0.7), 8),
      { at: [8.4 + Math.cos(at * 2.4) * 0.9, 1.7 + (at % 3) * 0.5, Math.sin(at * 2.4) * 0.9 - 3] },
    ),
  );
  return joined([plate(11.5, 0x2f6b3a), egg, sauce, ...parsley]);
}

function pudding(): Cast {
  return joined([
    lathe(
      [
        [0, 0],
        [4, 0],
        [3.6, 0.5],
        [0.9, 1.1],
        [0.9, 3],
        [5.4, 4],
        [6.2, 4.8],
        [5.6, 4.7],
        [0, 4.2],
      ],
      () => plain(0xc9ccc8, 2),
      40,
      4,
    ),
    lathe(
      [
        [4.2, 4.3],
        [4, 5],
        [3.2, 8.6],
        [2.8, 9],
        [0, 9.1],
      ],
      (_, v) => plain(v > 0.62 ? 0x5e2708 : 0xf2c65a, 1.9),
      40,
      5,
    ),
    placed(
      lathe(
        [
          [1.6, 0],
          [1.5, 0.7],
          [0.7, 1.7],
          [0, 2.3],
        ],
        () => plain(0xfffaf0, 0.9),
        36,
        4,
        (angle) => 1 + Math.cos(angle * 7) * 0.12,
      ),
      { at: [0, 9, 0] },
    ),
    placed(
      ball(0.95, () => plain(0xc4161c, 2.2), 16),
      { at: [0, 11.8, 0] },
    ),
  ]);
}

function relish(heap: (at: number) => Cast, count: number): Cast {
  return joined([
    lathe(
      [
        [0, 0.5],
        [3.4, 0.6],
        [5, 2],
        [5.2, 1.8],
        [3.4, 0],
        [0, 0],
      ],
      (_, v) => plain(v > 0.4 && v < 0.55 ? 0x2c4a3a : 0xe9e2cf, 1.6),
      40,
      5,
    ),
    ...Array.from({ length: count }, (_, at) => {
      const share = at / count;
      const turn = at * 2.4;
      const far = Math.sqrt(1 - share) * 2.8;
      return placed(heap(at), {
        at: [Math.cos(turn) * far, 1.1 + share * 2.2, Math.sin(turn) * far],
        turn: [Math.sin(at) * 0.6, at, Math.cos(at * 3) * 0.6],
      });
    }),
  ]);
}

const rings = () =>
  relish(
    (at) =>
      lathe(
        [
          [0.34, 0],
          [0.34, 0.5],
          [0.8, 0.5],
          [0.84, 0],
        ],
        () => plain(at % 3 ? 0x5aa33c : 0xc9e08a, 1.2),
        14,
        1,
      ),
    34,
  );

const grated = () =>
  relish((at) => ball(0.95, () => plain(at % 4 ? 0xe5683a : 0xf6b49a, 1.4), 9), 26);

interface Card {
  lines: readonly { text: string; font: string; ink: string; at: number }[];
  at: Point;
  turn: number;
  lean: number;
  wide: number;
  high: number;
}

const tag = (name: string, price: string, x: number, z: number, turn: number): Card => ({
  lines: [
    { text: name, font: '44px "Yusei Magic"', ink: "#1c1f1a", at: 0.33 },
    { text: `¥${price}`, font: '56px "Dela Gothic One"', ink: "#b8301c", at: 0.67 },
  ],
  at: [x, SHELF + 3.3, z],
  turn,
  lean: 0.5,
  wide: 15,
  high: 7.5,
});

const TAGS: readonly Card[] = [
  tag("紅白鍋", "2,400", -24, -88, 0.1),
  tag("ナポリタン", "780", -72, -76, 0.35),
  tag("クリームソーダ", "550", 46, -86, -0.12),
  tag("オムライス", "850", 98, -52, -0.7),
  tag("プリン", "400", 82, 66, -2.4),
  tag("小鉢", "180", -98, 46, 1.9),
];

const DISHES = ["親子丼", "焼魚", "肉豆腐", "カレー", "瓶ビール", "冷奴", "鍋焼き", "定食"];

const MENU: readonly Card[] = Array.from({ length: 32 }, (_, at) => {
  const turn = (at / 32) * TAU;
  const name = DISHES[at % DISHES.length]!;
  return {
    lines: Array.from(name, (text, row) => ({
      text,
      font: '34px "Yusei Magic"',
      ink: "#2a1c14",
      at: (row + 1) / (name.length + 1),
    })),
    at: [Math.cos(turn) * 330, 66 + (at % 3) * 3, Math.sin(turn) * 300],
    turn: -turn - Math.PI / 2,
    lean: 0,
    wide: 13,
    high: 40,
  };
});

function printed(cards: readonly Card[], wide: number, high: number, light: number): Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high * cards.length;
  const pen = canvas.getContext("2d")!;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const points: number[] = [];
  const spots: number[] = [];
  const faces: number[] = [];
  cards.forEach((card, at) => {
    const top = at * high;
    pen.fillStyle = "#fbf5e6";
    pen.fillRect(0, top, wide, high);
    pen.strokeStyle = "#b8301c";
    pen.lineWidth = 6;
    pen.strokeRect(9, top + 9, wide - 18, high - 18);
    for (const { text, font, ink, at: row } of card.lines) {
      pen.fillStyle = ink;
      pen.font = font;
      pen.fillText(text, wide / 2, top + row * high, wide - 40);
    }
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const) {
      const x = (u - 0.5) * card.wide;
      const y = (0.5 - v) * card.high;
      const back = -Math.sin(card.lean) * y;
      points.push(
        card.at[0] + Math.cos(card.turn) * x + Math.sin(card.turn) * back,
        card.at[1] + Math.cos(card.lean) * y,
        card.at[2] - Math.sin(card.turn) * x + Math.cos(card.turn) * back,
      );
      spots.push(u, 1 - (at + v) / cards.length);
    }
    faces.push(...[0, 2, 1, 1, 2, 3].map((corner) => at * 4 + corner));
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  shape.setAttribute("uv", new BufferAttribute(new Float32Array(spots), 2));
  shape.setIndex(faces);
  const map = new CanvasTexture(canvas);
  map.colorSpace = "srgb";
  map.anisotropy = 8;
  const material = new MeshBasicNodeMaterial();
  material.colorNode = texture(map, uv()).rgb.mul(light);
  material.side = DoubleSide;
  return new Mesh(shape, material);
}

const LAID: readonly { cast: () => Cast; at: Point; turn: number }[] = [
  { cast: napolitan, at: [-90, SHELF, -78], turn: 0.7 },
  { cast: melon, at: [62, SHELF, -84], turn: 0 },
  { cast: omelet, at: [104, SHELF, -34], turn: 1.2 },
  { cast: pudding, at: [94, SHELF, 58], turn: 0 },
  { cast: rings, at: [-76, SHELF, 74], turn: 0 },
  { cast: grated, at: [-62, SHELF, 84], turn: 0 },
  { cast: pudding, at: [-106, SHELF, 26], turn: 0 },
  { cast: melon, at: [-108, SHELF, -20], turn: 1 },
  { cast: omelet, at: [30, SHELF, 92], turn: 0.3 },
  { cast: rings, at: [16, SHELF, -86], turn: 0 },
];

const HALL = { wide: 190, deep: 128, high: 62 };

function frame(): Cast {
  const steel = () => plain(0x9da09a, 1.6);
  const { wide, deep, high } = HALL;
  const post = (x: number, z: number) =>
    placed(block([2, (high - SHELF) / 2 + 2, 2], 0.5, steel, 3), {
      at: [x, (high + SHELF) / 2, z],
    });
  const beam = (y: number, z: number) =>
    placed(block([wide, 1.6, 1.6], 0.4, steel, 3), { at: [0, y, z] });
  const cross = (y: number, x: number) =>
    placed(block([1.6, 1.6, deep], 0.4, steel, 3), { at: [x, y, 0] });
  return joined([
    post(-wide, -deep),
    post(wide, -deep),
    post(-wide, deep),
    post(wide, deep),
    beam(high, -deep),
    beam(high, deep),
    beam(SHELF + 1, -deep),
    beam(SHELF + 1, deep),
    cross(high, -wide),
    cross(high, wide),
    cross(SHELF + 1, -wide),
    cross(SHELF + 1, wide),
  ]);
}

function lights(): Mesh {
  const { ceiling, row, pair, tube: thick, half, gap } = FIXTURE;
  const bars = [-row, 0, row].flatMap((across) =>
    [-1, 0, 1].flatMap((along) =>
      [-pair, pair].map((side) =>
        placed(
          block([half, thick * 0.7, thick], 0.5, () => plain(0xffffff), 2),
          { at: [along * (half * 2 + gap), ceiling, across + side] },
        ),
      ),
    ),
  );
  const material = new MeshBasicNodeMaterial();
  material.colorNode = ROOM.tube;
  material.positionNode = select(
    cameraPosition.y.lessThan(ceiling - 3),
    positionLocal,
    vec3(0, ceiling, 0),
  );
  const mesh = new Mesh(geometryOf(joined(bars)), material);
  mesh.frustumCulled = false;
  return mesh;
}

function canteen(): Cast {
  const dark = (hex: number) => () => plain(hex, 0.4);
  const parts: Cast[] = [];
  for (let at = 0; at < 14; at++) {
    const turn = (at / 14) * TAU;
    const x = Math.cos(turn) * 340;
    const z = Math.sin(turn) * 290;
    const table = joined([
      placed(block([44, 2.4, 26], 1, dark(0x4a2f1f), 3), { at: [0, -34, 0] }),
      placed(block([2.6, 22, 2.6], 0.6, dark(0x2a2320), 3), { at: [0, -58, 0] }),
      ...[-24, 0, 24].flatMap((side) => [
        placed(block([9, 1.4, 9], 0.8, dark(0x7a2a1c), 3), { at: [side, -27, 0] }),
        ...[-6, 6].flatMap((dx) =>
          [-6, 6].map((dz) =>
            placed(block([0.7, 13, 0.7], 0.3, dark(0x4d4842), 2), { at: [side + dx, -13, dz] }),
          ),
        ),
      ]),
    ]);
    parts.push(placed(table, { at: [x, 26, z], turn: [0, -turn + Math.PI / 2, 0], size: 1.25 }));
  }
  return joined(parts);
}

function room(): Mesh {
  const material = new MeshBasicNodeMaterial();
  const high = f1(positionWorld.y);
  const wall = blend(
    flat(paintOf(0x1c140f)),
    flat(paintOf(0x3d2d20)),
    smoothstep(-78, 40, high).mul(smoothstep(190, 60, high)),
  );
  material.colorNode = blend(wall, flat(paintOf(0x4a2418)), smoothstep(-34, -36, high).mul(0.6));
  material.side = DoubleSide;
  const hall = new BoxGeometry(1100, 230, 900);
  hall.translate(0, 35, 0);
  return new Mesh(hall, material);
}

export class Counter {
  readonly root = new Group();
  readonly #lights = lights();
  readonly #turn: () => number;

  constructor(radius: number, turn: () => number) {
    this.#turn = turn;
    const still = joined([
      grate(radius),
      placed(knob(), { at: [0, TOP, radius + 15] }),
      frame(),
      canteen(),
      ...LAID.map(({ cast, at, turn: way }) => placed(cast(), { at, turn: [0, way, 0] })),
    ]);
    this.root.add(
      board(paintOf(0x3f4436), [radius + 24, 5, radius + 22], TOP, 4),
      board(paintOf(0x5b3a26), [HALL.wide, 3, HALL.deep], SHELF, 1),
      new Mesh(geometryOf(still), coated()),
      this.#lights,
      printed(TAGS, 384, 192, 0.94),
      printed(MENU, 64, 192, 0.42),
      room(),
    );
  }

  draw(): void {
    this.#lights.rotation.y = -this.#turn();
  }
}
