import { actionOf } from "#/heroes/index.ts";
import { clamp } from "#/math.ts";
import type { Scene } from "#/play/index.ts";
import {
  LOTS,
  lyingAt,
  MOB_IDS,
  NOBODY,
  POST_IDS,
  POSTS_AT,
  RAIL,
  TICKS,
  TRAIN_IDS,
  TRAIN_RULE,
} from "#/rules/index.ts";
import type { Cue, HeroState, Lot, LotKind, ZoneState } from "#/rules/index.ts";
import { deepOf, spotOf, turned } from "./order.ts";
import type { Order, Rank, Spot } from "./order.ts";
import type { DishId } from "./pantry.ts";

export type Heard = Pick<Scene, "now" | "you" | "cues">;

type Kind = Cue["kind"];
type Of<K extends Kind> = Extract<Cue, { kind: K }>;
type Recipe<K extends Kind> = (cue: Of<K>, scene: Heard) => readonly Order[];
type Bond = "own" | "mate" | "foe";

const SWING_DB = { own: -5, mate: -13, foe: -8 } as const;
const SKILL_DB = { own: -1, mate: -8, foe: -3 } as const;
const CHARGE_DB = { own: 0, mate: -9, foe: -2 } as const;
const ULT_DB = { own: 1, mate: -4, foe: 0 } as const;
const VOICE_DB = { own: -3, mate: -9, foe: -5 } as const;
const MEAL_DB = { own: 0, mate: -10, foe: -6 } as const;
const GROW_DB = { own: 1, mate: -8, foe: -5 } as const;
const TRAIN = {
  come: ["trainCome", -2],
  halt: ["trainHalt", -4],
  leave: ["trainLeave", -5],
} as const;

const THUMPS = ["thump0", "thump1", "thump2"] as const;
const SLAMS = ["slam0", "slam1", "slam2"] as const;
const SCATTERS = ["scatter0", "scatter1", "scatter2"] as const;
const CRACKS = ["crack0", "crack1", "crack2"] as const;
const PANES = ["glass0", "glass1", "glass2"] as const;
const TRUCKS = ["truck0", "truck1"] as const;
const CARS = ["car0", "car1"] as const;
const GIRDERS = ["girder0", "girder1"] as const;
const ZAPS = ["zap0", "zap1"] as const;
const MIDS = ["midFall0", "midFall1"] as const;
const HOUSES = ["houseFall0", "houseFall1"] as const;
const WAGONS = ["wagon0", "wagon1", "wagon2"] as const;

const FALLS: Record<LotKind, readonly DishId[]> = {
  house: HOUSES,
  shop: HOUSES,
  depot: HOUSES,
  pencil: MIDS,
  flat: MIDS,
  office: MIDS,
  depart: MIDS,
  high: ["highGroan"],
  gas: ["gas"],
  rail: ["viaduct"],
};
const GLAZED: readonly LotKind[] = ["shop", "pencil", "office", "high", "depart"];

const TICKLE = 34;
const HEARTY = 170;
const WHOLE = 260;
const SWELLS = 0.25;
const CARRY = { house: 60, mid: 90, high: 170, post: 190, train: 200 } as const;
const CHEW = 0.27;
const GULP = 0.44;

const heroOf = ({ now }: Heard, id: number): HeroState | undefined =>
  id < POST_IDS ? now.heroes[id] : undefined;

export function bondOf(scene: Heard, id: number): Bond {
  if (id === scene.you) return "own";
  return heroOf(scene, id)?.side === scene.now.heroes[scene.you]?.side ? "mate" : "foe";
}

const strong = (bond: Bond): Rank => (bond === "mate" ? "side" : "main");
const starry = (bond: Bond): Rank => (bond === "mate" ? "main" : "star");
const carries = ({ w, d, h }: Lot): number =>
  h > 60 ? CARRY.high : Math.max(w, d, h) > 20 ? CARRY.mid : CARRY.house;

function laid({ now }: Heard, by: number, kind: ZoneState["zone"]): ZoneState | undefined {
  return now.zones.filter((zone) => zone.by === by && zone.zone === kind).at(-1);
}

const untilArmed = ({ now }: Heard, { born, arm }: ZoneState): number =>
  Math.max(0, (born + arm - now.tick) / TICKS);

function voice(hero: HeroState, dish: DishId, bond: Bond, more: Partial<Order> = {}): Order {
  const { id, mass } = hero;
  const [rank, db] = [strong(bond), VOICE_DB[bond]];
  return { dish, rank, db, shift: deepOf(mass), spot: spotOf(hero), who: id, echo: 0.5, ...more };
}

function strikes(cue: Of<"hit">, scene: Heard, victim: HeroState): readonly Order[] {
  const { harm, heavy, by, to } = cue;
  const near = to === scene.you || by === scene.you;
  const might = clamp(Math.sqrt(harm / WHOLE), 0.2, 1);
  const loud = (near ? 1 : -8) + 11 * (might - 0.7);
  const turn = cue.x + cue.z * 3 + scene.now.tick;
  const shift = deepOf(heroOf(scene, by)?.mass ?? victim.mass) * 0.5 - 3 * (might - 0.5);
  const rank: Rank = near ? "main" : "side";
  const shared = { rank, shift, spot: spotOf(cue), blow: near };
  const torn: Order = {
    ...shared,
    dish: turned([`${victim.hero}Break0`, `${victim.hero}Break1`] as const, turn),
    db: loud - 4,
    crowd: "break",
  };
  if (by >= POST_IDS && by < TRAIN_IDS) return [{ ...torn, db: loud - 8, blow: false }];
  if (harm < TICKLE) return [torn];
  const cry = turned([`${victim.hero}Hurt0`, `${victim.hero}Hurt1`] as const, turn);
  const hurt = voice(victim, cry, bondOf(scene, to), { late: 0.03 });
  if (!heavy)
    return [{ ...shared, dish: turned(THUMPS, turn), db: loud, crowd: "blow" }, torn, hurt];
  const slam: Order = { ...shared, dish: turned(SLAMS, turn), db: loud, crowd: "blow", echo: 0.5 };
  const loose = { late: 0.05, crowd: "scatter", blow: false } as const;
  const scatter: Order = { ...shared, ...loose, dish: turned(SCATTERS, turn), db: loud - 2 };
  if (harm < HEARTY) return [slam, torn, scatter, hurt];
  return [slam, torn, { ...slam, dish: "quake0", db: loud - 3, crowd: "deep" }, scatter, hurt];
}

function hammers(cue: Of<"hit">, scene: Heard): readonly Order[] {
  if (cue.by >= POST_IDS) return [];
  const own = cue.by === scene.you;
  const turn = cue.x + cue.z + scene.now.tick;
  const rank: Rank = own ? "main" : "side";
  const shift = deepOf(heroOf(scene, cue.by)?.mass ?? 1000) * 0.4;
  const shared = { rank, shift, spot: spotOf(cue), blow: own };
  const rung: Order = { ...shared, dish: turned(GIRDERS, turn), db: own ? 0 : -9, crowd: "post" };
  if (!cue.heavy) return [rung];
  const slam = turned(SLAMS, turn);
  return [rung, { ...shared, dish: slam, db: own ? -2 : -11, crowd: "blow", echo: 0.5 }];
}

function rattled(cue: Of<"hit">, scene: Heard): readonly Order[] {
  const own = cue.by === scene.you;
  const turn = cue.x + scene.now.tick;
  const db = own ? 0 : -9;
  const shared = { rank: own ? "main" : "side", spot: spotOf(cue), blow: own } as const;
  return [
    {
      ...shared,
      dish: turned(["kanjoBreak0", "kanjoBreak1"], turn),
      db,
      shift: -3,
      crowd: "break",
    },
    { ...shared, dish: turned(SLAMS, turn), db: db - 3, crowd: "blow", echo: 0.5 },
  ];
}

function tramples(cue: Of<"hit">, scene: Heard): readonly Order[] {
  if (cue.by >= POST_IDS) return [];
  const own = cue.by === scene.you;
  const [rank, db] = own ? (["side", 0] as const) : (["garnish", -9] as const);
  return [{ dish: turned(CARS, cue.to), rank, db, spot: spotOf(cue), crowd: "mob" }];
}

function launched(cue: Of<"release">, scene: Heard, hero: HeroState): readonly Order[] {
  const bond = bondOf(scene, cue.by);
  const shift = deepOf(hero.mass) * 0.6;
  const roar: Order = {
    dish: `${hero.hero}Ult`,
    rank: starry(bond),
    db: ULT_DB[bond],
    shift,
    spot: spotOf(cue),
    blow: true,
    echo: 0.6,
    carry: 120,
  };
  const blast = laid(scene, cue.by, "blast");
  if (!blast) return [roar];
  const far = blast.size / 2;
  const spot = {
    x: blast.x + Math.cos(blast.face) * far,
    z: blast.z + Math.sin(blast.face) * far,
  };
  return [roar, { ...roar, dish: "charges", shift: 0, spot, late: untilArmed(scene, blast) }];
}

function skilled(cue: Of<"release">, scene: Heard, hero: HeroState): readonly Order[] {
  const bond = bondOf(scene, cue.by);
  const db = SKILL_DB[bond];
  const shift = deepOf(hero.mass) * 0.6;
  const base = { rank: strong(bond), db, shift, spot: spotOf(cue) };
  if (cue.act === "leap") return [{ ...base, dish: "leap", rank: "side", db: db - 3 }];
  if (cue.act === "b") return [{ ...base, dish: `${hero.hero}B` }];
  const crate = laid(scene, cue.by, "crate");
  const thrown: Order = { ...base, dish: `${hero.hero}A` };
  if (!crate) return [thrown];
  const late = untilArmed(scene, crate);
  return [thrown, { ...base, dish: "crate", db: db + 1, spot: spotOf(crate), late, echo: 0.5 }];
}

const RECIPES: { [K in Kind]: Recipe<K> } = {
  act: (cue, scene) => {
    const hero = heroOf(scene, cue.by);
    if (!hero || cue.act === "none" || cue.act === "leap") return [];
    const bond = bondOf(scene, cue.by);
    const spot = spotOf(cue);
    const { windup } = actionOf(hero.hero, cue.act, cue.step);
    if (cue.act === "ult") {
      const base = { rank: starry(bond), db: CHARGE_DB[bond], shift: deepOf(hero.mass) * 0.4 };
      return [{ ...base, dish: `${hero.hero}Charge`, spot, until: windup - 0.07, blow: true }];
    }
    const dish = turned([`${hero.hero}Swing0`, `${hero.hero}Swing1`] as const, cue.step);
    const db = SWING_DB[bond] - (cue.act === "eat" ? 5 : 0);
    const rank: Rank = bond === "mate" ? "garnish" : "side";
    const late = Math.max(0, windup - SWELLS);
    return [{ dish, rank, db, shift: deepOf(hero.mass) * 0.7, spot, late, crowd: "swing" }];
  },
  release: (cue, scene) => {
    const hero = heroOf(scene, cue.by);
    if (!hero || cue.act === "none" || cue.act === "attack" || cue.act === "eat") return [];
    return cue.act === "ult" ? launched(cue, scene, hero) : skilled(cue, scene, hero);
  },
  hit: (cue, scene) => {
    if (cue.to >= MOB_IDS) return tramples(cue, scene);
    if (cue.to >= TRAIN_IDS) return rattled(cue, scene);
    if (cue.to >= POST_IDS) return hammers(cue, scene);
    const victim = heroOf(scene, cue.to);
    return victim ? strikes(cue, scene, victim) : [];
  },
  crack: ({ lot, by, x, z, power }, scene) => {
    const own = by === scene.you;
    const eaten = heroOf(scene, by)?.act === "eat" ? 9 : 0;
    const db = (own ? -5 : -10) + 6 * Math.min(1, power / 120) - eaten;
    const shared = { rank: own ? "side" : "garnish", spot: { x, z } } as const;
    const turn = lot + x + z;
    const crack: Order = { ...shared, dish: turned(CRACKS, turn), db, crowd: "town" };
    if (!GLAZED.includes(LOTS[lot]!.kind)) return [crack];
    const late = 0.02;
    return [crack, { ...shared, dish: turned(PANES, turn), db: db - 2, crowd: "glass", late }];
  },
  crumble: ({ lot, by }, scene) => {
    const site = LOTS[lot]!;
    const vast = site.kind === "gas" || site.kind === "high";
    const eaten = heroOf(scene, by)?.act === "eat" ? 3 : 0;
    return [
      {
        dish: turned(FALLS[site.kind], lot),
        rank: vast ? "main" : "side",
        db: vast ? 0 : -4 - eaten,
        shift: 1 - ((lot * 7) % 5) * 0.6,
        spot: spotOf(site),
        carry: carries(site),
        crowd: "town",
        echo: 0.4,
      },
    ];
  },
  crash: ({ to, lot, x, z }, scene) => {
    const near = to === scene.you;
    const db = near ? 0 : -5;
    const shared = { rank: near ? "main" : "side", spot: { x, z }, carry: 70 } as const;
    return [
      { ...shared, dish: turned(SLAMS, lot), db, crowd: "blow", shift: -3, echo: 0.5 },
      { ...shared, dish: turned(PANES, lot), db: db - 3, crowd: "glass" },
      { ...shared, dish: turned(CRACKS, lot), db: db - 1, crowd: "town" },
    ];
  },
  land: ({ to, x, z, heavy }, scene) => {
    const bond = bondOf(scene, to);
    const shift = deepOf(heroOf(scene, to)?.mass ?? 1000) * 0.5;
    const shared = { shift, spot: { x, z }, echo: 0.7 };
    if (heavy)
      return [{ ...shared, dish: "futoQuake", rank: "star", db: 0, carry: 130, blow: true }];
    return [{ ...shared, dish: "land", rank: strong(bond), db: SKILL_DB[bond] - 2, carry: 70 }];
  },
  catch: ({ by, to, x, z }, scene) => {
    const near = by === scene.you || to === scene.you;
    const [rank, db] = near ? (["main", 1] as const) : (["side", -7] as const);
    return [{ dish: "clamp", rank, db, spot: { x, z }, blow: near }];
  },
  dodge: ({ by, from, x, z }, scene) => {
    const near = by === scene.you || from === scene.you;
    const [rank, db] = near ? (["main", 1] as const) : (["garnish", -9] as const);
    const shift = deepOf(heroOf(scene, from)?.mass ?? 1000) * 0.4;
    return [{ dish: "slip", rank, db, shift, spot: { x, z }, blow: near, echo: 0.1 }];
  },
  eat: ({ by, lot, x, z }, scene) => {
    const hero = heroOf(scene, by);
    if (!hero || lot === NOBODY) return [];
    const bond = bondOf(scene, by);
    const rank: Rank = bond === "own" ? "main" : "side";
    const shared = { rank, db: MEAL_DB[bond], shift: deepOf(hero.mass) * 0.6, spot: { x, z } };
    return [
      { ...shared, dish: `${hero.hero}Tear`, echo: 0.3 },
      { ...shared, dish: `${hero.hero}Chew`, late: CHEW, echo: 0.1 },
      { ...shared, dish: "gulp", late: GULP, echo: 0.1 },
    ];
  },
  zap: ({ to, x, z, by }, scene) => {
    const near = to === scene.you;
    const shift = POSTS_AT[by - POST_IDS]?.post === "tower" ? -4 : 0;
    const [rank, db] = near ? (["main", 0] as const) : (["garnish", -8] as const);
    return [
      { dish: turned(ZAPS, x + z), rank, db, shift, spot: { x, z }, crowd: "post", echo: 0.4 },
    ];
  },
  pop: ({ to, x, z }) => [
    { dish: turned(TRUCKS, to), rank: "side", db: -5, spot: { x, z }, crowd: "mob", echo: 0.3 },
  ],
  fall: ({ to, by, x, z }, scene) => {
    const hero = heroOf(scene, to);
    if (!hero) return [];
    const own = to === scene.you;
    const spot: Spot = { x, z };
    const topple: Order = {
      dish: `${hero.hero}Fall`,
      rank: own ? "star" : "main",
      db: own ? 1 : -1,
      shift: deepOf(hero.cap) * 0.7,
      spot,
      carry: 120,
      echo: 0.6,
    };
    const winner = heroOf(scene, by);
    if (!winner) return [topple];
    const more = { late: 0.55, carry: 90 };
    const pride = voice(winner, `${winner.hero}Roar`, bondOf(scene, by), more);
    if (by !== scene.you) return [topple, pride];
    return [{ dish: "slain", rank: "star", db: 1, blow: true, echo: 0.6 }, topple, pride];
  },
  rise: ({ to }, scene) => {
    const hero = heroOf(scene, to);
    if (!hero) return [];
    const [rank, db] = to === scene.you ? (["main", -3] as const) : (["garnish", -10] as const);
    const [dish, shift] = [`${hero.hero}Rise` as const, deepOf(hero.mass) * 0.6];
    return [{ dish, rank, db, shift, spot: spotOf(hero) }];
  },
  brink: ({ to, on }, scene) => {
    const hero = heroOf(scene, to);
    if (!hero || !on) return [];
    const roar = voice(hero, `${hero.hero}Roar`, bondOf(scene, to), { rank: "side" });
    if (to !== scene.you) return [roar];
    return [
      { dish: "brink", rank: "star", db: -1, echo: 0.3 },
      { ...roar, late: 0.4, db: -7 },
    ];
  },
  break: ({ to }) => {
    const post = POSTS_AT[to - POST_IDS];
    if (!post) return [];
    const base = { rank: "star", db: 0, spot: spotOf(post), carry: CARRY.post, echo: 0.7 } as const;
    if (post.post === "tower")
      return [
        { ...base, dish: "towerSnap", db: 2, blow: true },
        { ...base, dish: "towerGroan", late: 0.35 },
      ];
    return [
      { ...base, dish: "wire", blow: true },
      { ...base, dish: "pylonFall", late: 0.06 },
    ];
  },
  wave: () => [{ dish: "convoy", rank: "garnish", db: -11 }],
  call: ({ by, call }, scene) => {
    const hero = heroOf(scene, by);
    if (!hero || call === "none" || bondOf(scene, by) === "foe") return [];
    return [{ dish: call, rank: "main", db: -3, spot: spotOf(hero), carry: 150 }];
  },
  phase: ({ phase }) => {
    if (phase === "day") return [{ dish: "begin", rank: "main", db: -2, echo: 0.8 }];
    if (phase !== "dusk" && phase !== "night") return [];
    return [{ dish: phase, rank: "main", db: -3, echo: 0.6 }];
  },
  train: ({ run, line, x }) => {
    if (run === "due" || run === "wreck") return [];
    const [dish, db] = TRAIN[run];
    const spot = { x, z: line * RAIL.z };
    return [{ dish, rank: "side", db, spot, carry: CARRY.train, echo: 0.6 }];
  },
  derail: ({ line, x }, { now }) => {
    const base = { spot: { x, z: line * RAIL.z }, carry: CARRY.train, echo: 0.6 } as const;
    const crash: Order = { ...base, dish: "derail", rank: "star", db: 0, blow: true };
    const train = now.trains.find((each) => each.line === line && each.run === "wreck");
    if (!train) return [crash];
    const cars = Array.from({ length: TRAIN_RULE.cars }, (_, car): Order => {
      const lying = lyingAt(train, car);
      const dish = turned(WAGONS, car);
      const shift = 1 - (car % 4);
      const spot = spotOf(lying);
      return { ...base, dish, rank: "main", db: -3, shift, spot, late: lying.secs, crowd: "wagon" };
    });
    return [crash, ...cars];
  },
  grow: ({ by, cap, x, z }, scene) => {
    const hero = heroOf(scene, by);
    if (!hero) return [];
    const bond = bondOf(scene, by);
    const rank: Rank = bond === "own" ? "star" : "side";
    const shared = { rank, db: GROW_DB[bond], shift: deepOf(cap), spot: { x, z } };
    return [{ ...shared, dish: `${hero.hero}Grow`, carry: 80, echo: 0.6 }];
  },
};

export function ordersOf<K extends Kind>(cue: Of<K>, scene: Heard): readonly Order[] {
  const recipe: Recipe<K> = RECIPES[cue.kind as K];
  return recipe(cue, scene);
}
