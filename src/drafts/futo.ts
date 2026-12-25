import { Blueprint, joined } from "#/forge/index.ts";
import type { Draft, Piece, V3 } from "#/forge/index.ts";
import { boom, forearm, sleeve } from "./gear/harbor/arm.ts";
import type { Sleeve } from "./gear/harbor/arm.ts";
import { chiller, FAN, genset, rotor, tarped } from "./gear/harbor/cargo.ts";
import type { Cooler } from "./gear/harbor/cargo.ts";
import { container, LONG } from "./gear/container.ts";
import { fingers, HINGE, spreader, THUMB, thumb } from "./gear/harbor/fist.ts";
import { centreOf, girdle, lashed, seatOf } from "./gear/harbor/girdle.ts";
import type { Lashed } from "./gear/harbor/girdle.ts";
import { axle, AXLE_HIGH, AXLES, foot, shin, thigh } from "./gear/harbor/leg.ts";
import { dressed } from "./gear/harbor/livery.ts";
import type { FirmName } from "./gear/harbor/livery.ts";
import { morsel } from "./gear/harbor/morsel.ts";
import { jaw, JAW_PIN, mast, skull, throat } from "./gear/harbor/skull.ts";
import { barrel, beacon, huesOf, links, piston, stock } from "./gear/harbor/steel.ts";
import { hookBlock, reel, rump, tailBoom, torso } from "./gear/harbor/trunk.ts";

type Side = "R" | "L";

const HIPS: V3 = [-6.4, 9.8, 0];
const CHEST: V3 = [-4, 12, 0];
const NECK: V3 = [4.6, 20.2, 0];
const HEAD: V3 = [8, 22, 0];
const FACE = 0.92;
const GIRD: V3 = [1.6, 19.4, 2.8];
const ARM: V3 = [2.8, 19.4, 7.2];
const FORE: V3 = [1.7, 14.2, 10.8];
const HAND: V3 = [7.8, 5, 10];
const THIGH: V3 = [-6.6, 9.8, 3.4];
const SHIN: V3 = [-3, 7, 4.4];
const FOOT: V3 = [-6.6, 2.9, 4.1];

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const far = (a: V3, b: V3) => Math.hypot(...less(a, b));
const ORIGIN: V3 = [0, 0, 0];

const SLEEVES: Record<Side, readonly Sleeve[]> = {
  R: [
    { firm: "futo", serial: 480213, long: LONG.stout, front: 1.28, out: 1.25, slip: 0 },
    {
      firm: "oki",
      serial: 330871,
      long: LONG.stout,
      front: -1.28,
      out: 1.25,
      slip: 0.35,
      lean: -1,
    },
    { firm: "mute", serial: 480622, long: LONG.twenty, front: 0.5, out: -1.2, slip: 1, lean: 1 },
  ],
  L: [
    { firm: "oki", serial: 330129, long: LONG.stout, front: 1.28, out: 1.25, slip: 0.3, lean: 1 },
    { firm: "futo", serial: 480377, long: LONG.stout, front: -1.28, out: 1.25, slip: 0 },
    { firm: "still", serial: 330514, long: LONG.twenty, front: -0.4, out: -1.2, slip: 1.5 },
  ],
};

const LEAN: Record<Side, number> = { R: 36, L: 33 };
const AMMO: Lashed = { what: "own", serial: 480772, x: 1.8, column: -1, tier: 0 };
const CAPS: Record<Side, readonly Lashed[]> = {
  R: [{ what: "futo", serial: 480654, x: 2.1, column: 0, tier: 0, yaw: 1 }],
  L: [
    { what: "oki", serial: 330562, x: 1.7, column: -1, tier: 0 },
    { what: "own", serial: 480904, x: 2.2, column: 0, tier: 0, yaw: -1 },
  ],
};

interface Laid {
  firm: FirmName;
  serial: number;
  long: number;
  low: V3;
  top: V3;
  roll: number;
}
const LATS: Record<Side, Laid> = {
  R: {
    firm: "mute",
    serial: 480118,
    long: LONG.forty,
    low: [-8.4, 14.7, 2.6],
    top: [0.7, 22.4, 5],
    roll: 22,
  },
  L: {
    firm: "still",
    serial: 330204,
    long: LONG.forty,
    low: [-8.8, 14.9, 2.7],
    top: [0.2, 22.7, 4.9],
    roll: 19,
  },
};

interface Row {
  bone: string;
  x: number;
  y: number;
  pitch: number;
  kinds: readonly Cooler[];
}
const ROWS: readonly Row[] = [
  { bone: "low", x: -9, y: 14.6, pitch: -12, kinds: ["fan"] },
  { bone: "mid", x: -7.4, y: 17.2, pitch: -26, kinds: ["twin", "fan"] },
  { bone: "high", x: -5.2, y: 19.4, pitch: -40, kinds: ["fan", "shut", "fan"] },
];
const BURIED: V3 = [0, -12, -20];
const HOARD: readonly { firm: FirmName; serial: number; long: number }[] = [
  { firm: "futo", serial: 481101, long: LONG.stout },
  { firm: "oki", serial: 331822, long: LONG.stout },
  { firm: "oki", serial: 331407, long: LONG.stout },
  { firm: "futo", serial: 481655, long: LONG.stout },
  { firm: "mute", serial: 481230, long: LONG.twenty },
  { firm: "futo", serial: 481912, long: LONG.stout },
  { firm: "oki", serial: 331118, long: LONG.stout },
  { firm: "still", serial: 331560, long: LONG.twenty },
  { firm: "futo", serial: 481344, long: LONG.stout },
  { firm: "oki", serial: 331733, long: LONG.stout },
  { firm: "still", serial: 331049, long: LONG.twenty },
  { firm: "mute", serial: 481877, long: LONG.twenty },
];
const SPREAD = 7;
const PITCH = 2.52;

const draft: Draft = (k) => {
  const b = new Blueprint("futo", k);
  b.wear = 0.46;
  b.hollow = true;
  b.lit = true;
  b.shading = k.fine ? { least: 1.44, step: 0.21 } : { rounds: 0 };
  const { steel, lamp, rope, faded } = huesOf(k);
  const rest: Record<string, V3> = { root: ORIGIN };
  const joint = (name: string, parent: string, at: V3) => {
    rest[name] = at;
    b.joint(name, parent, at);
  };
  const on = (name: string, ...pieces: (Piece | null | false)[]) =>
    b.put(name, ...pieces.map((piece) => piece && piece.at(...less(ORIGIN, rest[name]!))));
  const laidAlong = ({ firm, serial, long, low, top, roll }: Laid) =>
    container(k, { long, ...dressed(k, firm, long, serial) })
      .turn(roll, 0, 0)
      .aim(ORIGIN, less(top, low))
      .at((low[0] + top[0]) / 2, (low[1] + top[1]) / 2, (low[2] + top[2]) / 2);

  joint("hips", "root", HIPS);
  joint("chest", "hips", CHEST);
  joint("neck", "chest", NECK);
  joint("head", "neck", HEAD);
  joint("jaw", "head", add(HEAD, JAW_PIN.map((v) => v * FACE) as unknown as V3));
  on("hips", rump(k).at(-1.6, 0.2, 0));
  on("chest", torso(k));
  b.put("neck", throat(k)).put("head", skull(k).grow(FACE)).put("jaw", jaw(k).grow(FACE));

  const [upper, lower] = [far(ARM, FORE), far(FORE, HAND)];
  const [femur, tibia] = [far(THIGH, SHIN), far(SHIN, FOOT)];
  const laid = (piece: Piece, from: V3, to: V3) => piece.aim(ORIGIN, less(to, from));

  for (const [side, s] of [
    ["R", 1],
    ["L", -1],
  ] as const) {
    const part = (name: string, parent: string, [x, y, z]: V3, piece: Piece | null | false) => {
      joint(name, parent, [x, y, z * s]);
      if (piece) b.put(name, s > 0 ? piece : piece.flip("z"));
    };
    const [gird, arm, fore, hand] = ["gird", "arm", "fore", "hand"].map((name) => name + side) as [
      string,
      string,
      string,
      string,
    ];
    part(gird, "chest", GIRD, girdle(k, LEAN[side]).at(...less(ORIGIN, GIRD)));
    part(arm, gird, ARM, laid(boom(k, upper), ARM, FORE));
    part(fore, arm, FORE, laid(forearm(k, lower), FORE, HAND));
    part(hand, fore, HAND, spreader(k, s > 0 ? "right" : "left", s > 0 ? 330711 : 330708));
    part("fing" + side, hand, add(HAND, HINGE), fingers(k).at(...less(ORIGIN, HINGE)));
    part("thumb" + side, hand, add(HAND, THUMB), thumb(k).at(...less(ORIGIN, THUMB)));
    const [cap, eye] = [add(ARM, [1.7, -0.5, 0.2]), add(FORE, [1.75, -0.7, 0])];
    part("bicep" + side, arm, cap, laid(barrel(k, 3, 0.42, steel), cap, eye));
    part("tendon" + side, fore, eye, laid(piston(k, 3.1, 0.24), eye, cap));
    const [root, crown]: [V3, V3] = [
      [0.6, 21.9, 1.9],
      [6.4, 23.9, 1.1],
    ];
    part("nape" + side, "chest", root, laid(barrel(k, 3.9, 0.4, steel), root, crown));
    part("cord" + side, "head", crown, laid(piston(k, 3.6, 0.22), crown, root));
    part("thigh" + side, "hips", THIGH, laid(thigh(k, femur), THIGH, SHIN));
    part("shin" + side, "thigh" + side, SHIN, laid(shin(k, tibia), SHIN, FOOT));
    part("foot" + side, "shin" + side, FOOT, foot(k));
    AXLES.forEach((x, i) =>
      part(`axle${i}${side}`, "foot" + side, add(FOOT, [x, AXLE_HIGH, 0]), axle(k)),
    );

    const glints: Record<string, V3> = {
      cuff: [lower - 0.6, 0.1, 3.4],
      knob: [lower - 0.6, 3.3, 0.2],
    };
    for (const [name, at] of Object.entries(glints)) {
      const { lo } = laid(stock(k, 0.01, 0.01, 0.01, steel, 0).at(...at), FORE, HAND).bounds();
      const [x, y, z] = less(lo, FORE);
      b.spot(name + side, fore, [x, y, z * s]);
    }

    SLEEVES[side].forEach((spec, i) => {
      const box = laid(sleeve(k, lower, spec), FORE, HAND);
      const push: V3 = [spec.front, -4.5, spec.out];
      part(`sleeve${i}${side}`, fore, add(FORE, push), box.at(...less(ORIGIN, push)));
    });
    CAPS[side].forEach((spec, i) => {
      const at = seatOf(spec, LEAN[side]);
      part(`cap${i}${side}`, gird, at, lashed(k, spec, LEAN[side]).at(...less(ORIGIN, at)));
    });
    const { low, top } = LATS[side];
    const seat: V3 = [(low[0] + top[0]) / 2, (low[1] + top[1]) / 2 - 1.4, (low[2] + top[2]) / 2];
    part("lat" + side, "chest", seat, laidAlong(LATS[side]).at(...less(ORIGIN, seat)));
    const weight = k.block(0.5, 0.7, 0.4, steel, 0.06, 0).at(0, -3.9, 0);
    part("chain" + side, gird, [5.2, 19.2, 5.8], joined(links(k, 3.6, 0.34, rope), weight));
  }
  joint("crate", "girdR", centreOf(AMMO, LEAN.R));
  on("crate", lashed(k, AMMO, LEAN.R));
  joint("reel", "hips", [-5.4, 12.4, -3.4]);
  b.put("reel", reel(k).grow(0.86));
  joint("pack", "hips", [-5, 12.4, 3.5]);
  b.put("pack", genset(k).grow(0.8).turn(0, 0, 36));

  let fans = 0;
  for (const { bone, x, y, pitch, kinds } of ROWS) {
    joint(bone, "chest", [x + 2.4, y, 0]);
    kinds.forEach((kind, i) => {
      const n = i - (kinds.length - 1) / 2;
      const seat = (piece: Piece) =>
        piece
          .turn(0, 0, pitch)
          .turn(0, n * SPREAD, 0)
          .at(x + Math.abs(n) * 0.5 + (i % 2) * 0.35, y + (i % 2) * 0.2, n * PITCH);
      const spins = kind === "fan";
      const icy = { serial: 410200 + fans * 37 + i, deep: LONG.ten, still: !spins, skin: faded };
      on(bone, seat(chiller(k, kind, icy)));
      if (!spins) return;
      const [{ y: high, z, radius }] = FAN.fan as [(typeof FAN.fan)[number]];
      const spotAt = (depth: number) =>
        seat(stock(k, 0.01, 0.01, 0.01, steel, 0).at(depth, high, z)).bounds().lo;
      const middle = spotAt(0.18);
      const name = "fan" + fans++;
      joint(name, bone, middle);
      const blades = rotor(k, radius * 0.94);
      on(name, blades && seat(blades.at(0.18, high, z)));
      b.spot(name, name, less(spotAt(-0.82), middle));
    });
  }

  joint("pecs", "chest", [3.4, 16.8, 0]);
  const pec = (firm: FirmName, serial: number, s: number) =>
    container(k, { long: LONG.twenty, ...dressed(k, firm, LONG.twenty, serial) })
      .turn(0, s * -90, 0)
      .turn(s * 24, 0, 0)
      .turn(0, 0, 12)
      .turn(0, s * 10, 0)
      .at(4.3, 16.7, s * 3.05);
  on("pecs", pec("oki", 330917, 1), pec("mute", 480148, -1));
  joint("load", "chest", [-2, 24, 4.4]);
  const top = { long: LONG.ten, ...dressed(k, "oki", LONG.ten, 330406) };
  on(
    "load",
    tarped(k, top, k.paint({ color: 0x39463f, rough: 0.92 }))
      .turn(16, 9, 30)
      .at(-2.2, 24.4, 4.3),
  );
  joint("mast", "chest", [-1.2, 23.6, -4.2]);
  on("mast", mast(k).grow(0.8).turn(-9, 0, 12).at(-1.2, 23.6, -4.2));
  joint("tail", "hips", [-9.8, 10.6, 0]);
  b.put("tail", tailBoom(k));
  joint("hook", "tail", [-13.3, 10.4, 0]);
  b.put("hook", hookBlock(k, 3.4));
  joint("beacon", "chest", [-3.2, 21.6, 0]);
  b.put("beacon", beacon(k, lamp).grow(1.5));

  joint("morsel", "root", BURIED);
  b.put("morsel", morsel(k));
  HOARD.forEach(({ firm, serial, long }, i) => {
    joint("hoard" + i, "root", [0, -12 - (i % 2) * 5, (Math.floor(i / 2) - 2) * 5]);
    b.put("hoard" + i, container(k, { long, ...dressed(k, firm, long, serial) }));
  });

  b.stage("sleeve0R").stage("sleeve0L").stage("latR", "cap1L").stage("latL", "cap0R");
  b.stage("sleeve1R", "sleeve1L").stage("low", "mid", "pecs").stage("sleeve2R", "pack");
  b.stage("sleeve2L", "high").stage("mast").stage("load", "reel");

  b.spot("stackR", "hips", [-2.4, 4.8, 2.3]).spot("stackL", "hips", [-2.4, 4.3, -2.3]);
  b.spot("head", "head", [1.4, 2.4, 0]).spot("jaw", "head", [5.2, -1.6, 0]);
  b.spot("chest", "chest", [9.6, 4.6, 0]).spot("back", "chest", [-3.4, 7, 0]);
  b.spot("fistR", "handR", [0.4, -4, 0]).spot("fistL", "handL", [0.4, -4, 0]);
  b.spot("footR", "footR", [1.4, -2.9, 0]).spot("footL", "footL", [1.4, -2.9, 0]);
  return b.spot("tail", "hook", [0, -4, 0]);
};

export default draft;
