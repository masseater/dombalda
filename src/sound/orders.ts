import type { Scene } from "#/play/index.ts";
import { MOB_IDS, NOBODY, POST_IDS, SHIRO } from "#/rules/index.ts";
import type { Cue, HeroId, HeroState, Spice } from "#/rules/index.ts";
import { sideOf } from "./feeler.ts";
import type { DishId } from "./pantry.ts";

export const RANKS = ["garnish", "side", "main", "star"] as const;
export type Rank = (typeof RANKS)[number];

export type Crowd = "swing" | "hurt" | "thud" | "mob" | "post" | "splash" | "pop" | "wind";

interface Spot {
  x: number;
  z: number;
}

export interface Order {
  dish: DishId;
  rank: Rank;
  db: number;
  shift?: number;
  late?: number;
  spot?: Spot;
  wide?: boolean;
  crowd?: Crowd;
}

type Kind = Cue["kind"];
type Of<K extends Kind> = Extract<Cue, { kind: K }>;
type Recipe<K extends Kind> = (cue: Of<K>, scene: Scene) => readonly Order[];

const SWINGS: Record<HeroId, readonly DishId[]> = {
  ebi: ["ebiSwing0", "ebiSwing1", "ebiSwing2"],
  negi: ["negiSwing0", "negiSwing1"],
  tofu: ["tofuSwing0", "tofuSwing1"],
  gyu: ["gyuSwing0", "gyuSwing1", "gyuSwing2"],
  mochi: ["mochiSwing0", "mochiSwing1"],
  hamaguri: ["hamaguriSwing0", "hamaguriSwing1"],
  shiitake: ["shiitakeSwing0", "shiitakeSwing1"],
  kani: ["kaniSwing0", "kaniSwing1", "kaniSwing2"],
};
const LONE: readonly HeroId[] = ["negi", "hamaguri", "shiitake"];
const POPS = ["pop0", "pop1", "pop2"] as const;
const SPICED: Record<Spice, DishId> = {
  none: "shaken",
  ponzu: "dripped",
  rayu: "dripped",
  goma: "shaken",
  shichimi: "shaken",
  oroshi: "grated",
  yuzu: "grated",
  momiji: "grated",
  tamago: "cracked",
};
const FAME = [0, 0, 2, 4, 7] as const;
const POOL = { small: 2.6, big: 6 };

const WIND_DB = { own: -8, mate: -16, foe: -9 } as const;
const SWING_DB = { own: -5, mate: -14, foe: -11 } as const;
const SKILL_DB = { own: -3, mate: -10, foe: -6 } as const;
const ULT_DB = { own: -2, mate: -7, foe: -1 } as const;

function heroOf({ heroes }: Scene, id: number): HeroState | undefined {
  return heroes.find((hero) => hero.id === id);
}

function bond(scene: Scene, id: number): "own" | "mate" | "foe" {
  if (id === scene.you) return "own";
  return heroOf(scene, id)?.side === sideOf(scene) ? "mate" : "foe";
}

const at = ({ x, z }: Spot): Spot => ({ x, z });
const turned = <T>(dishes: readonly T[], turn: number): T => dishes[turn % dishes.length]!;
const coin = ({ x, z }: Spot, { tick }: Scene): 0 | 1 =>
  Math.abs(Math.round(x * 7 + z * 11 + tick)) % 2 === 0 ? 0 : 1;

function hurtHero(cue: Of<"hit">, scene: Scene, victim: HeroState): readonly Order[] {
  const mine = cue.to === scene.you;
  const near = mine || cue.by === scene.you;
  const small = cue.by >= MOB_IDS && cue.by !== NOBODY;
  const spot = at(cue);
  const side = coin(cue, scene);
  const rank = !near ? "garnish" : small ? "side" : "main";
  const db = (mine ? 1 : near ? -1 : -11) - (small ? 6 : 0);
  const hurt: Order = { dish: `${victim.hero}Hurt${side}`, rank, db, spot, crowd: "hurt" };
  if (!cue.heavy) return [hurt];
  if (cue.act === "b" && heroOf(scene, cue.by)?.hero === "tofu")
    return [hurt, { dish: "gonk", rank: near ? "main" : "side", db: near ? 1 : -6, spot }];
  return [hurt, { dish: `thud${side}`, rank, db: near ? 0 : -10, spot, crowd: "thud" }];
}

function hurtPost(cue: Of<"hit">, scene: Scene): readonly Order[] {
  const own = cue.by === scene.you;
  const { post = "bag" } = scene.posts.find(({ id }) => id === cue.to) ?? {};
  const dish: DishId = post === "naruto" ? "ball1" : `${post}${coin(cue, scene)}`;
  return [
    { dish, rank: own ? "side" : "garnish", db: own ? -3 : -9, spot: at(cue), crowd: "post" },
  ];
}

function hurtMob(cue: Of<"hit">, scene: Scene): readonly Order[] {
  const own = cue.by === scene.you;
  if (!own && cue.by >= POST_IDS) return [];
  const mob = scene.mobs.find(({ id }) => id === cue.to)?.mob;
  const dish = mob === "aku" ? "aku0" : mob === "egg" ? "ball1" : "ball0";
  return [
    { dish, rank: own ? "side" : "garnish", db: own ? -5 : -14, spot: at(cue), crowd: "mob" },
  ];
}

const RECIPES: { [K in Kind]: Recipe<K> } = {
  act: (cue, scene) => {
    const who = bond(scene, cue.by);
    const spot = at(cue);
    if (cue.act === "ult")
      return [{ dish: "windUlt", rank: who === "mate" ? "side" : "main", db: ULT_DB[who], spot }];
    if (cue.act === "dive" || (cue.act === "attack" && cue.step < 2)) return [];
    const rank = who === "own" ? "side" : "garnish";
    return [{ dish: "wind", rank, db: WIND_DB[who], spot, crowd: "wind" }];
  },
  release: (cue, scene) => {
    const hero = heroOf(scene, cue.by)?.hero;
    if (!hero || cue.act === "none") return [];
    const who = bond(scene, cue.by);
    const own = who === "own";
    const spot = at(cue);
    if (cue.act === "attack") {
      const turn = LONE.includes(hero) ? coin(cue, scene) : cue.step;
      const dish = turned(SWINGS[hero], turn);
      return [{ dish, rank: own ? "side" : "garnish", db: SWING_DB[who], spot, crowd: "swing" }];
    }
    if (cue.act === "dive") return [{ dish: "dive0", rank: "side", db: own ? -2 : -8, spot }];
    if (cue.act === "ult") {
      const rank = who === "mate" ? "main" : "star";
      return [{ dish: `${hero}Ult`, rank, db: ULT_DB[who] + 1, spot }];
    }
    const dish: DishId = cue.act === "a" ? `${hero}A` : `${hero}B`;
    return [{ dish, rank: own ? "main" : "side", db: SKILL_DB[who], spot }];
  },
  hit: (cue, scene) => {
    if (cue.to >= MOB_IDS) return hurtMob(cue, scene);
    if (cue.to >= POST_IDS) return hurtPost(cue, scene);
    const victim = heroOf(scene, cue.to);
    return victim ? hurtHero(cue, scene, victim) : [];
  },
  splash: (cue, scene) => {
    const spot = at(cue);
    const shift = cue.side === sideOf(scene) ? 1 : -2;
    if (cue.size > POOL.big) return [{ dish: "splash2", rank: "side", db: -4, spot, shift }];
    const dish = cue.size > POOL.small ? "splash1" : "splash0";
    return [{ dish, rank: "garnish", db: -10, spot, shift, crowd: "splash" }];
  },
  pop: (cue) => [
    { dish: turned(POPS, cue.to), rank: "garnish", db: -8, spot: at(cue), crowd: "pop" },
  ],
  fall: (cue, scene) => {
    if (cue.to === scene.you) return [{ dish: "mine", rank: "star", db: -2 }];
    const topple: Order = { dish: "topple", rank: "main", db: -1, spot: at(cue), wide: true };
    if (cue.by === scene.you) {
      const shift = FAME[Math.min(cue.streak, FAME.length - 1)]!;
      return [{ dish: "cash", rank: "star", db: -1, shift }, topple];
    }
    const helped = scene.you < POST_IDS && (cue.aid & (1 << scene.you)) !== 0;
    return helped ? [{ dish: "tip", rank: "main", db: -1 }, topple] : [topple];
  },
  rise: (cue, scene) => {
    if (cue.to === scene.you) return [{ dish: "fridge", rank: "main", db: -5 }];
    const hero = heroOf(scene, cue.to);
    return hero ? [{ dish: "fridge", rank: "garnish", db: -12, spot: at(hero) }] : [];
  },
  done: ({ to, done }, scene) => {
    if (to === scene.you) {
      if (done === "prime") return [{ dish: "prime", rank: "star", db: -1 }];
      if (done === "over") return [{ dish: "over", rank: "star", db: -4 }];
      return [{ dish: done, rank: "side", db: done === "warm" ? -6 : -10 }];
    }
    const hero = heroOf(scene, to);
    if (!hero || done !== "prime") return [];
    const dish = hero.side === sideOf(scene) ? "primeMate" : "primeFoe";
    return [{ dish, rank: "side", db: -5, spot: at(hero) }];
  },
  level: ({ to }, { you }) => (to === you ? [{ dish: "level", rank: "main", db: -2 }] : []),
  spice: ({ to, spice }, { you }) =>
    to === you ? [{ dish: SPICED[spice], rank: "main", db: -4 }] : [],
  heal: ({ to }, scene) => {
    const hero = heroOf(scene, to);
    if (!hero) return [];
    const own = to === scene.you;
    return [{ dish: "heal", rank: own ? "side" : "garnish", db: own ? -5 : -13, spot: at(hero) }];
  },
  wave: () => [{ dish: "dish0", rank: "garnish", db: -6 }],
  break: (cue, { posts }) => {
    const post = posts.find(({ id }) => id === cue.to);
    const dish = post?.post === "core" ? "crumble" : "burst";
    return [{ dish, rank: "star", db: 0, ...(post && { spot: at(post) }), wide: true }];
  },
  flip: (cue, scene) => {
    const post = scene.posts.find(({ id }) => id === cue.to);
    const dish = cue.side === sideOf(scene) ? "turnOurs" : "turnTheirs";
    return [{ dish, rank: "main", db: -2, ...(post && { spot: at(post) }), wide: true }];
  },
  aku: (cue, scene) => {
    const spot = at(cue);
    if (cue.risen) return [{ dish: "scumRises", rank: "main", db: -2, spot, wide: true }];
    const shift = cue.side === sideOf(scene) ? 0 : -5;
    return [{ dish: "scumGone", rank: "main", db: -3, shift, spot, wide: true }];
  },
  ladle: (cue) => {
    const spot = at(cue);
    if (cue.stage === "aim") return [{ dish: "ladleAim", rank: "star", db: -2, spot, wide: true }];
    if (cue.stage === "pour")
      return [{ dish: "ladlePour", rank: "star", db: -1, spot, wide: true }];
    return [{ dish: "hashiAway", rank: "garnish", db: -8, spot }];
  },
  call: (cue, scene) => {
    if (cue.call === "none" || bond(scene, cue.by) === "foe") return [];
    return [{ dish: cue.call, rank: "main", db: -3, spot: at(cue), wide: true }];
  },
  hashi: (cue, { you }) => {
    const spot = at(cue);
    if (cue.stage === "snap")
      return [{ dish: "hashiSnap", rank: "star", db: -1, spot, wide: true }];
    if (cue.stage === "lift")
      return [{ dish: "hashiLift", rank: "main", db: -3, spot, wide: true }];
    if (cue.stage === "away") return [{ dish: "hashiAway", rank: "garnish", db: -6, spot }];
    const shift = cue.stage === "lock" ? 2 : 0;
    if (cue.prey === you) return [{ dish: "hashiMine", rank: "star", db: -3, shift }];
    return [{ dish: "hashiSeek", rank: "main", db: -3, shift, spot, wide: true }];
  },
  phase: ({ phase }, scene) => {
    if (phase === "boil") return [{ dish: "open", rank: "main", db: -4 }];
    const won = scene.flow.winner === (sideOf(scene) === SHIRO ? "shiro" : "aka");
    return phase === "over" && won ? [{ dish: "cheer", rank: "main", db: -5 }] : [];
  },
};

export function ordersOf<K extends Kind>(cue: Of<K>, scene: Scene): readonly Order[] {
  const recipe: Recipe<K> = RECIPES[cue.kind as K];
  return recipe(cue, scene);
}
