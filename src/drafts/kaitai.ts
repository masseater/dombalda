import { Blueprint } from "#/forge/index.ts";
import type { Draft, Piece, V3 } from "#/forge/index.ts";
import { wreckingBall } from "./gear/wrecker/ball.ts";
import {
  HEAD,
  HOIST,
  MANE,
  NAPE,
  NECK,
  neck,
  sleeve,
  TAIL,
  tailOne,
  tailThree,
  tailTwo,
  telescope,
} from "./gear/wrecker/booms.ts";
import { crawler, WHEELS } from "./gear/wrecker/crawler.ts";
import {
  BITE,
  BITE_WIDE,
  cab,
  HINGE,
  mandible,
  searchlight,
  skull,
  snout,
} from "./gear/wrecker/crusher.ts";
import {
  beacon,
  deck,
  finA,
  finB,
  finC,
  finD,
  FOLD,
  scaffold,
  sheet,
  snag,
} from "./gear/wrecker/junk.ts";
import { ANKLE, hock, KNEE, PINS, shin, thigh, thighCover, TOE } from "./gear/wrecker/leg.ts";
import { floods } from "./gear/wrecker/lights.ts";
import { ember, grate, lump, morsel } from "./gear/wrecker/meal.ts";
import { bucket, digger, ELBOW, forearm, WRIST } from "./gear/wrecker/mini.ts";
import { paintsOf } from "./gear/wrecker/paints.ts";
import { between, ram, turntable } from "./gear/wrecker/parts.ts";
import { backbone, DATUM, house, pelvis, stacks, tank } from "./gear/wrecker/trunk.ts";
import { ballast, slab, SLAB_NAMES, winch } from "./gear/wrecker/weights.ts";

const sum = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const gap = (a: V3, b: V3): V3 => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];

const SINK = 1;
const lower = ([x, y, z]: V3): V3 => [x, y - SINK, z];
const HIPS: V3 = [-1, 13.6, 0];
const HIP: V3 = [-1, 13.6, 6.3];
const KNEE_AT = sum(HIP, KNEE);
const HOCK_AT = sum(KNEE_AT, ANKLE);
const FOOT_AT = sum(HOCK_AT, TOE);
const TORSO: V3 = lower(DATUM);
const SKULL = 1.14;
const tailAt = (n: number): V3 => [...TAIL[n]!, 0];

const draft: Draft = (k) => {
  const b = new Blueprint("kaitai", k);
  b.wear = 0.5;
  b.hollow = true;
  b.lit = true;
  const p = paintsOf(k);
  const at = (bone: string) => b.joints.find((joint) => joint.name === bone)!.at;
  const lay = (bone: string, ...pieces: (Piece | null | false | undefined)[]) => {
    const [x, y, z] = at(bone);
    b.put(bone, ...pieces.map((piece) => piece && piece.copy().at(-x, -y, -z)));
  };
  const trunk = (bone: string, ...pieces: Piece[]) =>
    lay(bone, ...pieces.map((piece) => piece.copy().at(0, -SINK, 0)));
  const twin = (piece: Piece, z: number) =>
    piece
      .copy()
      .at(0, 0, z)
      .add(piece.copy().at(0, 0, -z));

  b.joint("hips", "root", HIPS).joint("torso", "hips", TORSO);
  b.pair("thigh", "hips", HIP).pair("shin", "thigh", KNEE_AT);
  b.pair("hock", "shin", HOCK_AT).pair("foot", "hock", FOOT_AT);
  b.pair("over", "foot", FOOT_AT).pair("under", "foot", FOOT_AT);
  b.pair("fore", "foot", sum(FOOT_AT, WHEELS.fore));
  b.pair("hind", "foot", sum(FOOT_AT, WHEELS.hind));
  b.both("thigh", thigh(k, p)).both("shin", shin(k, p)).both("hock", hock(k, p));
  const track = crawler(k, p);
  b.both("foot", track.frame).both("over", track.over).both("under", track.under);
  b.both("fore", track.fore).both("hind", track.hind);
  trunk("hips", pelvis(k, p));

  const legRam = (name: string, from: string, start: V3, to: string, end: V3, bore: number) => {
    const way = gap(start, end);
    const { barrel, rod } = ram(k, p, { long: Math.hypot(...way), bore });
    b.pair(name, from, start).pair(name + "Rod", to, end);
    b.both(name, between(barrel, [0, 0, 0], way));
    b.both(name + "Rod", between(rod, [0, 0, 0], way));
  };
  legRam("quad", "thigh", sum(HIP, PINS.quad), "shin", sum(KNEE_AT, PINS.crest), 0.64);
  legRam("ham", "hips", lower([-4.6, 13.7, 4.7]), "thigh", sum(HIP, PINS.ham), 0.62);
  legRam("calf", "shin", sum(KNEE_AT, PINS.calf), "hock", sum(HOCK_AT, PINS.spur), 0.4);

  const ramPair = (
    name: string,
    [from, start]: [string, V3],
    [to, end]: [string, V3],
    [bore, half]: [number, number],
    guard = false,
  ) => {
    const way = gap(start, end);
    const { barrel, rod } = ram(k, p, { long: Math.hypot(...way), bore, guard });
    b.joint(name, from, start).joint(name + "Rod", to, end);
    const pose = (piece: Piece) => {
      const aimed = between(piece, [0, 0, 0], way);
      return half > 0 ? twin(aimed, half) : aimed;
    };
    b.put(name, pose(barrel)).put(name + "Rod", pose(rod));
  };

  trunk(
    "torso",
    backbone(k, p),
    stacks(k, p),
    winch(k, p).at(-5.7, 18.9, 0),
    turntable(k, p, 1.75).turn(0, 0, 4).at(-2.7, 19.15, 0),
    turntable(k, p, 1.6).turn(0, 0, -8).at(0.7, 19.0, 0),
  );
  b.joint("neck", "torso", NECK).joint("nape", "neck", NAPE);
  lay("torso", floods(k, p, "torso"));
  lay("neck", neck(k, p));
  lay("nape", sleeve(k, p), floods(k, p, "nape"));
  ["nape", "reach1", "reach2", "reach3", "reach4"].reduce((parent, name, nth) => {
    if (nth === 0) return name;
    const spot: V3 = [HEAD[0] - 0.75 + nth * 0.14, HEAD[1], 0];
    b.joint(name, parent, spot).put(name, telescope(k, p, nth - 1));
    return name;
  });
  const big = (spot: V3): V3 => [spot[0] * SKULL, spot[1] * SKULL, spot[2] * SKULL];
  const inHead = (spot: V3) => sum(HEAD, big(spot));
  b.joint("head", "reach4", HEAD);
  b.joint("upper", "head", inHead(HINGE.upper)).joint("jaw", "head", inHead(HINGE.jaw));
  const own = (piece: Piece, [x, y, z]: V3) => piece.at(-x, -y, -z).grow(SKULL);
  b.put(
    "head",
    skull(k, p).grow(SKULL),
    cab(k, p).turn(0, 5, 0).at(3.15, 0.12, -2.72).grow(SKULL),
    searchlight(k, p).turn(0, -7, 0).turn(0, 0, -6).at(3.0, 1.55, 2.55).grow(SKULL),
  );
  b.put("upper", own(snout(k, p), HINGE.upper)).put("jaw", own(mandible(k, p), HINGE.jaw));
  ramPair("bite", ["head", inHead(BITE.head)], ["jaw", inHead(BITE.jaw)], [0.5, BITE_WIDE * SKULL]);
  ramPair("throat", ["torso", [5.6, 13.2, 0]], ["neck", [5.15, 18.1, 0]], [0.5, 2.45], true);
  ramPair("hoist", ["torso", [-2.7, 17.7, 0]], ["nape", MANE], [0.66, HOIST]);

  const paws: [string, number, V3][] = [
    ["R", p.orange, [6.2, 11.6, 2.8]],
    ["L", p.yellow, [6.0, 11.9, -2.8]],
  ];
  for (const [side, paint, root] of paws) {
    const [arm, stick, scoop] = ["arm", "stick", "bucket"].map((name) => name + side) as [
      string,
      string,
      string,
    ];
    b.joint(arm, "torso", root).joint(stick, arm, sum(root, ELBOW));
    b.joint(scoop, stick, sum(root, sum(ELBOW, WRIST)));
    b.put(arm, digger(k, p, paint)).put(stick, forearm(k, p, paint));
    b.put(scoop, bucket(k, p, paint));
    b.spot("fist" + side, scoop, [0, -0.8, 0]);
  }

  b.joint("tail1", "torso", tailAt(0)).joint("tail2", "tail1", tailAt(1));
  b.joint("tail3", "tail2", tailAt(2)).joint("chain", "tail3", tailAt(3));
  lay("tail1", tailOne(k, p));
  lay("tail2", tailTwo(k, p));
  lay("tail3", tailThree(k, p));
  legRam("wag", "torso", [-7.0, 14.5, 2.25], "tail1", [-11.6, 14.9, 1.72], 0.42);
  const { chain, ball, drop } = wreckingBall(k, p);
  b.joint("ball", "chain", sum(tailAt(3), [0, -drop, 0]));
  b.put("chain", chain).put("ball", ball.at(0, drop, 0));

  b.joint("ballast", "torso", [-6.5, 14.8, 0]);
  trunk("ballast", ballast(k, p));
  lay("ballast", floods(k, p, "ballast"));
  for (const name of SLAB_NAMES) {
    b.joint(name, "torso", [-6.5, 16, 0]);
    trunk(name, slab(k, p, name));
  }
  b.joint("houseR", "torso", [0, 16, 3]).joint("houseL", "torso", [0, 16, -3]);
  b.joint("tankR", "torso", [2.6, 12.6, 2.8]).joint("tankL", "torso", [2.6, 12.6, -2.8]);
  trunk("houseR", house(k, p, 1));
  trunk("houseL", house(k, p, -1).flip("z"));
  trunk("tankR", tank(k, p, 1));
  trunk("tankL", tank(k, p, -1).flip("z"));

  b.pair("cover", "thigh", HIP);
  b.put("coverR", thighCover(k, p, 1)).put("coverL", thighCover(k, p, -1).flip("z"));

  b.joint("finA", "neck", [2.2, 18.9, 0.5]).put("finA", finA(k, p).grow(1.3).turn(0, 34, 40));
  b.joint("finB", "torso", [-2.6, 18.6, -0.4]).put("finB", finB(k, p).grow(1.14).turn(0, -56, 14));
  b.joint("finC", "torso", [0.6, 18.4, 0.5]).put("finC", finC(k, p).grow(1.02).turn(0, 30, 27));
  b.joint("finD", "tail1", [-10.4, 17.1, 0]).put("finD", finD(k, p).grow(1.35).turn(0, -14, 34));
  b.joint("sheet", "torso", [0.3, 17.5, 6.0]);
  lay("sheet", scaffold(k, p));
  ["sheet", "sheetA", "sheetB", "sheetC"].reduce((parent, name, nth) => {
    if (nth === 0) return name;
    b.joint(name, parent, [0.35, 20.5 - (nth - 1) * FOLD, 6.32]);
    b.put(name, sheet(k, p, (nth - 1) as 0 | 1 | 2));
    return name;
  });
  b.joint("deck", "torso", [-6.5, 18.9, 0]).joint("beacon", "slab4L", [-8.2, 18.86, -3.4]);
  lay("deck", deck(k, p));
  b.put("beacon", beacon(k, p));
  b.joint("snag", "torso", [-7.4, 14.2, -8.4]).put("snag", snag(k, p).turn(0, -24, 0));

  b.joint("morsel", "root", [0, -40, 0]).put("morsel", morsel(k, p));
  b.joint("bulge", "root", [12, -40, 0]).put("bulge", lump(k, p));
  b.joint("ember", "root", [-12, -40, 0]).put("ember", ember(k, p));
  b.pair("grate", "root", [0, -40, 14]).both("grate", grate(k, p));

  b.spot("head", "head", [2.6, 2.6, 0]).spot("jaw", "upper", [4.6, -1.8, 0]);
  b.spot("chest", "torso", [7.2, -1.2, 0]).spot("back", "torso", [-1.5, 3.4, 0]);
  b.spot("footR", "footR", [1.2, -1.75, 0]).spot("footL", "footL", [1.2, -1.75, 0]);
  b.spot("tail", "ball", [0, -1.85, 0]);

  b.stage("ballast").stage("coverR", "tankL").stage("tail2", "slab2L");
  b.stage("coverL", "tankR").stage("tail3", "slab2R").stage("houseL", "slab3L");
  b.stage("houseR", "slab3R").stage("finB", "finD", "slab4L");
  b.stage("sheet", "finA", "slab4R").stage("finC", "deck", "snag");
  return b;
};

export default draft;
