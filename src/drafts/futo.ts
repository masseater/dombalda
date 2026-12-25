import { Blueprint, joined } from "#/forge/index.ts";
import type { Draft, Piece, V3 } from "#/forge/index.ts";
import { boom, forearm, sleeve } from "./gear/harbor/arm.ts";
import type { Sleeve } from "./gear/harbor/arm.ts";
import { chiller, FAN, genset, rotor, tank } from "./gear/harbor/cargo.ts";
import type { Cooler } from "./gear/harbor/cargo.ts";
import { container, LONG } from "./gear/container.ts";
import { fingers, HINGE, spreader, THUMB, thumb } from "./gear/harbor/fist.ts";
import { centreOf, girdle, lashed, seatOf } from "./gear/harbor/girdle.ts";
import type { Lashed } from "./gear/harbor/girdle.ts";
import { axle, AXLE_HIGH, AXLES, foot, shin, thigh } from "./gear/harbor/leg.ts";
import { dressed } from "./gear/harbor/livery.ts";
import { jaw, mast, skull, throat } from "./gear/harbor/skull.ts";
import { barrel, beacon, huesOf, links, piston, stock } from "./gear/harbor/steel.ts";
import { hookBlock, reel, rump, tailBoom, torso } from "./gear/harbor/trunk.ts";

type Side = "R" | "L";

const HIPS: V3 = [-4.8, 9.6, 0];
const CHEST: V3 = [-2.6, 11.8, 0];
const NECK: V3 = [6, 18.2, 0];
const HEAD: V3 = [8.2, 18.8, 0];
const JAW: V3 = [9.55, 16.35, 0];
const FACE = 1.12;
const GIRD: V3 = [2.4, 19, 2.6];
const ARM: V3 = [4.2, 18.6, 7.3];
const FORE: V3 = [3.9, 11.9, 9.1];
const HAND: V3 = [7.4, 5, 8.4];
const THIGH: V3 = [-5, 9.6, 3.9];
const SHIN: V3 = [-1.4, 6.9, 5];
const FOOT: V3 = [-5, 2.9, 4.6];

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const far = (a: V3, b: V3) => Math.hypot(...less(a, b));
const ORIGIN: V3 = [0, 0, 0];

const SLEEVES: Record<Side, readonly Sleeve[]> = {
  R: [
    { firm: "futo", serial: 480213, side: "outer", shift: 1.34, slip: 0.3 },
    { firm: "kurage", serial: 117406, side: "outer", shift: -1.34, slip: -0.4, lean: 1.2 },
    { firm: "own", serial: 330871, side: "front", shift: -0.1, slip: 1.1, lean: -1.4 },
    { firm: "empty", serial: 902544, side: "rear", shift: 0, slip: 0.7 },
  ],
  L: [
    { firm: "futo", serial: 480377, side: "outer", shift: -1.34, slip: 0.1 },
    { firm: "tokage", serial: 651208, side: "outer", shift: 1.34, slip: -0.5, lean: -1 },
    { firm: "kitashio", serial: 208849, side: "front", shift: 0.1, slip: 0.8, lean: 1.3 },
    { firm: "own", serial: 330129, side: "rear", shift: 0.1, slip: 1.3 },
  ],
};

const LEAN: Record<Side, number> = { R: 22, L: 19 };
const HEAPS: Record<Side, readonly (readonly Lashed[])[]> = {
  R: [
    [
      { what: "kitashio", serial: 208112, x: 3.2, column: 0, tier: 0 },
      { what: "tokage", serial: 651991, x: -3.1, column: 0, tier: 0, yaw: 1 },
    ],
    [
      {
        what: "futo",
        serial: 480654,
        x: 0.2,
        column: 2.17,
        tier: 0.12,
        roll: 40,
        long: LONG.forty,
      },
    ],
    [{ what: "empty", serial: 902716, x: 2.3, column: 0, tier: 1, yaw: -1.5 }],
    [
      { what: "own", serial: 330410, x: 1.5, column: 1, tier: 1, yaw: 2 },
      { what: "hachi", serial: 771053, x: -2.6, column: 1, tier: 0 },
    ],
    [{ what: "kurage", serial: 117733, x: 1.4, column: 0.4, tier: 2, yaw: -8, kind: "tarped" }],
  ],
  L: [
    [{ what: "futo", serial: 480904, x: -0.4, column: 0, tier: 0, long: LONG.forty }],
    [
      { what: "tokage", serial: 651347, x: 3.2, column: 2.17, tier: 0.12, roll: 41 },
      { what: "kurage", serial: 117218, x: -3.1, column: 2.2, tier: 0.1, roll: 39, yaw: 1 },
    ],
    [
      { what: "own", serial: 330562, x: 2.9, column: 0, tier: 1 },
      { what: "kitashio", serial: 208304, x: -3, column: 1, tier: 0 },
    ],
    [{ what: "empty", serial: 902380, x: 1, column: 1, tier: 1, yaw: -3 }],
    [{ what: "boat", x: 1.6, column: 0.4, tier: 1.96, yaw: 6 }],
  ],
};

interface Row {
  bone: string;
  x: number;
  y: number;
  pitch: number;
  kinds: readonly Cooler[];
}
const ROWS: readonly Row[] = [
  { bone: "low", x: -9.4, y: 12.95, pitch: -2, kinds: ["fan", "shut"] },
  { bone: "mid", x: -9.12, y: 15.58, pitch: -10, kinds: ["twin", "fan", "open"] },
  { bone: "high", x: -8.31, y: 18.08, pitch: -26, kinds: ["fan", "twin", "fan", "shut"] },
  { bone: "nape", x: -6.72, y: 20.12, pitch: -50, kinds: ["twin", "fan", "twin"] },
];
const SPREAD = 7.5;
const PITCH = 2.52;

const draft: Draft = (k) => {
  const b = new Blueprint("futo", k);
  b.wear = 0.52;
  b.hollow = true;
  b.lit = true;
  b.shading = k.fine ? { least: 1.44, step: 0.21 } : { rounds: 0 };
  const { first, gold, steel, lamp, rope } = huesOf(k);
  const rest: Record<string, V3> = { root: ORIGIN };
  const joint = (name: string, parent: string, at: V3) => {
    rest[name] = at;
    b.joint(name, parent, at);
  };
  const on = (name: string, ...pieces: (Piece | null | false)[]) =>
    b.put(name, ...pieces.map((piece) => piece && piece.at(...less(ORIGIN, rest[name]!))));

  joint("hips", "root", HIPS);
  joint("chest", "hips", CHEST);
  joint("neck", "chest", NECK);
  joint("head", "neck", HEAD);
  joint("jaw", "head", JAW);
  on("hips", rump(k));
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
    part(hand, fore, HAND, spreader(k, s > 0 ? 330711 : 330708));
    part("fing" + side, hand, add(HAND, HINGE), fingers(k).at(...less(ORIGIN, HINGE)));
    part("thumb" + side, hand, add(HAND, THUMB), thumb(k).at(...less(ORIGIN, THUMB)));
    const [cap, eye] = [add(ARM, [1.9, -0.6, 0.2]), add(FORE, [2.95, -2.6, -0.2])];
    part("bicep" + side, arm, cap, laid(barrel(k, 4, 0.5, gold), cap, eye));
    part("tendon" + side, fore, eye, laid(piston(k, 4.2, 0.3), eye, cap));
    part("thigh" + side, "hips", THIGH, laid(thigh(k, femur), THIGH, SHIN));
    part("shin" + side, "thigh" + side, SHIN, laid(shin(k, tibia), SHIN, FOOT));
    part("foot" + side, "shin" + side, FOOT, foot(k));
    AXLES.forEach((x, i) =>
      part(`axle${i}${side}`, "foot" + side, add(FOOT, [x, AXLE_HIGH, 0]), axle(k)),
    );

    SLEEVES[side].forEach((spec, i) => {
      const box = laid(sleeve(k, lower, spec), FORE, HAND);
      const push: V3 =
        spec.side === "outer" ? [1, -2, 1.3] : [spec.side === "front" ? 2 : 0, -2, 0];
      part(`sleeve${i}${side}`, fore, add(FORE, push), box.at(...less(ORIGIN, push)));
    });
    HEAPS[side].forEach((group, i) => {
      const at = seatOf(group[0]!, LEAN[side]);
      const all = joined(...group.map((spec) => lashed(k, spec, LEAN[side])));
      part(`heap${i}${side}`, gird, at, all.at(...less(ORIGIN, at)));
    });
    const weight = k.block(0.5, 0.7, 0.4, gold, 0.06, 0).at(0, -3.9, 0);
    part("chain" + side, gird, [6.2, 18.8, 5.4], joined(links(k, 3.6, 0.34, rope), weight));
  }
  const ammo: Lashed = { what: "futo", serial: 480772, x: 3.6, column: 1, tier: 0 };
  joint("crate", "girdR", centreOf(ammo, LEAN.R));
  on("crate", lashed(k, ammo, LEAN.R));
  joint("reel", "hips", [-5, 9.8, -6.3]);
  b.put("reel", reel(k));
  joint("pack", "thighR", [-4.4, 9.6, 6.3]);
  b.put("pack", genset(k).turn(0, 0, -36));

  let fans = 0;
  for (const { bone, x, y, pitch, kinds } of ROWS) {
    joint(bone, "chest", [x + 3, y, 0]);
    kinds.forEach((kind, i) => {
      const n = i - (kinds.length - 1) / 2;
      const seat = (piece: Piece) =>
        piece
          .turn(0, 0, pitch)
          .turn(0, n * SPREAD, 0)
          .at(x + Math.abs(n) * 0.62, y + (i % 2) * 0.05, n * PITCH);
      const spins = kind === "fan";
      on(bone, seat(chiller(k, kind, 410200 + fans * 37 + i, 4, !spins)));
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

  joint("pecs", "chest", [5.6, 15.6, 0]);
  on(
    "pecs",
    tank(k, first, 560917).turn(0, 82, 0).at(7.2, 16.1, 3.12),
    tank(k, gold, 560148).turn(0, -82, 0).at(7.2, 16.1, -3.12),
  );
  joint("belly", "chest", [5, 13, 0]);
  const keg = container(k, { long: LONG.twenty, ...dressed(k, "hachi", LONG.twenty, 771440) });
  on("belly", keg.turn(0, 90, 0).turn(0, 0, 12).at(6, 13.3, 0));
  joint("mast", "head", [7, 23.6, -2.7]);
  on("mast", mast(k).grow(0.86).turn(-13, 0, 16).at(7, 23.6, -2.7));
  joint("tail", "hips", [-8.2, 10.4, 0]);
  b.put("tail", tailBoom(k));
  joint("hook", "tail", [-11.7, 10.2, 0]);
  b.put("hook", hookBlock(k, 3.4));
  joint("beacon", "chest", [-4.2, 21.2, -2.2]);
  b.put("beacon", beacon(k, lamp));

  b.stage("sleeve0R", "heap0L").stage("sleeve0L", "heap0R").stage("low", "sleeve1R");
  b.stage("sleeve1L", "heap1R").stage("mid", "belly").stage("heap1L", "sleeve2R");
  b.stage("pecs", "sleeve2L", "heap2R").stage("high", "heap2L", "sleeve3R");
  b.stage("nape", "heap3R", "heap3L", "sleeve3L", "pack").stage("heap4L", "heap4R", "mast");

  b.spot("head", "head", [2, 2, 0]).spot("jaw", "head", [7.4, -3.1, 0]);
  b.spot("chest", "chest", [9.4, 4.2, 0]).spot("back", "chest", [-5.8, 5.8, 0]);
  b.spot("fistR", "handR", [0.4, -4, 0]).spot("fistL", "handL", [0.4, -4, 0]);
  b.spot("footR", "footR", [1.4, -2.9, 0]).spot("footL", "footL", [1.4, -2.9, 0]);
  return b.spot("tail", "hook", [0, -4, 0]);
};

export default draft;
