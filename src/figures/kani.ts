import { Group } from "three/webgpu";
import { clamp, mix, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import {
  ball,
  joined,
  kneaded,
  mirrored,
  mottle,
  paired,
  placed,
  skin,
  strand,
} from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import type { Side } from "#/rules/index.ts";
import { Figure } from "./figure.ts";
import type { Moment, Moves, Posed } from "./figure.ts";
import { bow, girdle } from "./headband.ts";

type Joint = "reach" | "spread" | "snap" | "raise" | "crouch";

const RAW = paintOf(0x7b5a40);
const RAW_DARK = paintOf(0x47342a);
const RAW_PALE = paintOf(0xd8c29c);
const DONE = paintOf(0xf0601f);
const DONE_DARK = paintOf(0xb8300d);
const DONE_PALE = paintOf(0xffe2bb);
const BEAD: Coat = { raw: [0.012, 0.012, 0.012], done: [0.012, 0.01, 0.01], shine: 1.8 };

export function crust(at: Point, pale: number, dark = 0): Coat {
  const speck = clamp((mottle(at[0] * 5, at[1] * 5, at[2] * 5) - 0.6) * 5, 0, 1);
  const tone = (body: typeof RAW, deep: typeof RAW, light: typeof RAW) =>
    mixPaint(mixPaint(body, deep, clamp(speck * 0.7 + dark, 0, 1)), light, pale);
  return {
    raw: tone(RAW, RAW_DARK, RAW_PALE),
    done: tone(DONE, DONE_DARK, DONE_PALE),
    shine: 1.35,
  };
}

function shellAt(turn: number, r: number, top: boolean): Point {
  const front = Math.cos(turn);
  const teeth = Math.max(0, front) ** 0.5 * Math.abs(Math.sin(turn * 9)) * 0.09 * r ** 9;
  const high = Math.max(0, 1 - r ** 2.7) ** 0.56;
  return [
    front * r * (1 + teeth) * 1.12,
    0.86 + high * (top ? 0.68 : -0.5),
    Math.sin(turn) * r * (1 + teeth) * 1.56 * (1 + front * 0.12),
  ];
}

export function carapace(): Cast {
  return kneaded(
    skin({
      across: 52,
      along: 26,
      loop: true,
      shape: (u, v) => shellAt(-u * TAU, Math.sin(v * Math.PI) ** 0.8, v > 0.5),
      coat: (_, v, at) => crust(at, clamp((0.47 - v) * 9, 0, 1)),
    }),
    ([x, y, z], [nx, ny, nz]) => {
      const groove =
        Math.exp(-(((Math.abs(z) - 0.42 - x * 0.24) / 0.1) ** 2)) * (y > 1.1 ? 0.07 : 0);
      const lump = (mottle(x * 3, y * 3, z * 3) - 0.5) * 0.1 - groove;
      return [x + nx * lump, y + ny * lump, z + nz * lump];
    },
  );
}

function eyes(): Cast {
  return paired(
    joined([
      strand(
        [
          [0.92, 1.0, 0.36],
          [1.12, 1.3, 0.4],
          [1.2, 1.56, 0.42],
        ],
        () => 0.09,
        (_, __, at) => crust(at, 0.2),
        7,
        6,
      ),
      placed(
        ball(0.2, () => BEAD, 14),
        { at: [1.22, 1.68, 0.43] },
      ),
    ]),
  );
}

const SHOULDER: Point = [0.86, 0.86, 1.02];

function arm(): Cast {
  return joined([
    strand(
      [
        [0, 0, 0],
        [0.3, 0.1, 0.5],
        [0.72, 0.16, 0.76],
        [1.15, 0.14, 0.62],
      ],
      (v) => 0.24 + Math.sin(v * Math.PI * 2) * 0.05,
      (_, __, at) => crust(at, 0.1),
      10,
      16,
    ),
    placed(
      kneaded(
        ball(0.66, (_, v, at) => crust(at, clamp((0.36 - v) * 3, 0, 0.8)), 22),
        ([x, y, z], [nx, ny, nz]) => {
          const lump = (mottle(x * 5, y * 5, z * 5) - 0.5) * 0.12;
          return [x + nx * lump, y + ny * lump, z + nz * lump];
        },
      ),
      { at: [1.62, 0.18, 0.42], size: [1.22, 0.78, 0.86], turn: [0, 0.16, 0] },
    ),
    pincer(1),
  ]);
}

export function pincer(way: 1 | -1): Cast {
  return strand(
    [
      [2.12, 0.2, 0.42 + way * 0.24],
      [2.56, 0.24, 0.42 + way * 0.44],
      [2.96, 0.22, 0.42 + way * 0.36],
      [3.22, 0.18, 0.42 + way * 0.08],
    ],
    (v, angle) =>
      0.27 * (1 - v) ** 0.7 + 0.02 + Math.max(0, Math.cos(angle * 1)) * 0.02 * Math.sin(v * 40),
    (_, v, at) => crust(at, clamp((v - 0.62) * 3.4, 0, 0.9)),
    10,
    18,
  );
}

function legs(from: readonly number[]): Cast {
  return joined(
    from.flatMap((at) => {
      const side = at % 2 === 0 ? 1 : -1;
      const row = Math.floor(at / 2);
      const back = 0.42 - row * 0.44;
      const limb = strand(
        [
          [back, 0.72, 1.05],
          [back - row * 0.1 + 0.12, 1.24, 1.72],
          [back - row * 0.18 + 0.08, 0.92, 2.24],
          [back - row * 0.24, 0.1, 2.56],
          [back - row * 0.26, -0.5, 2.62],
        ],
        (v) => 0.17 * (1 - v * 0.82) + 0.02,
        (_, v, spot) => crust(spot, clamp((v - 0.8) * 4, 0, 0.7)),
        8,
        18,
      );
      return [side > 0 ? limb : mirrored(limb)];
    }),
  );
}

export class Kani extends Figure<Joint> {
  protected override readonly moves: Moves<Joint> = {
    attack: [
      { wind: { yaw: 0.5, reach: -0.5, snap: 0.8 }, hit: { yaw: -0.55, reach: 0.9, ahead: 0.6 } },
      { wind: { yaw: -0.5, reach: -0.5, snap: 0.8 }, hit: { yaw: 0.55, reach: 0.9, ahead: 0.6 } },
      {
        wind: { raise: 0.8, snap: 1, ahead: -0.4, lean: -0.2 },
        hit: { raise: -0.3, reach: 1, ahead: 0.9, lean: 0.22, snap: -0.3 },
      },
    ],
    a: [
      {
        wind: { reach: 1.1, snap: 1.1, ahead: 0.3, spread: 0.3 },
        hit: { reach: -0.7, snap: -0.4, ahead: -0.7, lean: -0.24, raise: 0.3 },
      },
    ],
    b: [{ wind: { crouch: 0.6, squash: 0.2 }, hit: { roll: 0.24, lift: 0.4, raise: 0.5 } }],
    ult: [
      {
        wind: { crouch: 0.9, squash: 0.3, raise: 1.1, spread: 0.5 },
        hit: (secs) => ({
          raise: secs < 0.4 ? 1.1 : -0.4,
          spread: 0.7,
          snap: 0.9,
          squash: secs < 0.4 ? -0.2 : 0.3,
          lean: secs < 0.4 ? -0.3 : 0.16,
        }),
      },
    ],
  };
  readonly #arms: readonly { hinge: Group; finger: Group; way: 1 | -1 }[];
  readonly #legs: readonly Group[];

  constructor(side: Side) {
    super(side, "kani", 0.98);
    this.part("shell", () => joined([carapace(), eyes()]));
    this.part("band", () =>
      joined([
        girdle((angle, v) => {
          const [x, y, z] = shellAt(angle, 0.86 - v * 0.2, true);
          const puff = Math.sin(v * Math.PI) ** 0.5 * 0.09 + 0.03;
          return [x * (1 + puff * 0.7), y + puff, z * (1 + puff * 0.7)];
        }),
        bow([-0.96, 1.3, 0], Math.PI, { out: 0.8, fall: 0.6, long: 1.3 }),
      ]),
    );
    this.#arms = ([1, -1] as const).map((way) => {
      const hinge = new Group();
      const finger = new Group();
      const name = way > 0 ? "right" : "left";
      this.part(`arm-${name}`, () => (way > 0 ? arm() : mirrored(arm())), hinge);
      this.part(
        `finger-${name}`,
        () => {
          const cast = placed(pincer(-1), { at: [-2.05, 0, -0.42] });
          return way > 0 ? cast : mirrored(cast);
        },
        finger,
      );
      finger.position.set(2.05, 0, way * 0.42);
      hinge.add(finger);
      hinge.position.set(SHOULDER[0], SHOULDER[1], SHOULDER[2] * way);
      this.body.add(hinge);
      return { hinge, finger, way };
    });
    this.#legs = [
      [0, 3, 4, 7],
      [1, 2, 5, 6],
    ].map((from, at) => {
      const group = new Group();
      this.part(`legs${at}`, () => legs(from), group);
      this.body.add(group);
      return group;
    });
  }

  protected override rest({ hero, speed, clock, aside, ahead }: Moment): Posed<Joint> {
    const share = clamp(speed / 5, 0, 1);
    const calm = hero.act === "none" ? 1 : 0;
    const way = aside > 0 ? -1 : 1;
    const turned = clamp(Math.abs(ahead) / Math.max(1, speed), 0, 1);
    return {
      yaw: calm * share * turned * way * 1.05,
      lift: Math.abs(Math.sin(clock * 16)) * 0.1 * share,
      roll: Math.sin(clock * 16) * 0.05 * share,
      reach: Math.sin(clock * 1.7 + hero.id) * 0.06,
      snap: 0.35 + Math.sin(clock * 2.9 + hero.id) * 0.2,
      raise: 0.16 + share * 0.2,
      spread: 0.05,
    };
  }

  protected override shape({ clock, speed }: Moment): void {
    const reach = this.joint("reach");
    const crouch = this.joint("crouch");
    for (const { hinge, finger, way } of this.#arms) {
      hinge.rotation.set(
        0,
        way * (reach * 0.42 - this.joint("spread") * 0.7 - 0.06),
        this.joint("raise") * 0.75,
      );
      hinge.scale.setScalar(1 + reach * 0.16);
      finger.rotation.y = way * clamp(this.joint("snap"), -0.35, 1.3) * 0.5;
    }
    this.#legs.forEach((legs, at) => {
      const step = clock * 17 + at * Math.PI;
      const share = clamp(speed / 5, 0, 1);
      legs.rotation.y = Math.sin(step) * 0.17 * share;
      legs.position.y = Math.max(0, Math.cos(step)) * 0.26 * share - mix(0, 0.2, crouch);
      legs.scale.z = 1 + crouch * 0.16;
    });
  }
}
