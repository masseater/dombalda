import { expect, test } from "vite-plus/test";
import { kitOf } from "#/heroes/index.ts";
import { Tableau } from "#/play/index.ts";
import type { Scene } from "#/play/index.ts";
import { AKA, HEROES, MARK, NOBODY, SHIRO, SIDES, SPICES } from "#/rules/index.ts";
import type { Cue, ShotState } from "#/rules/index.ts";
import { ordersOf } from "./orders.ts";
import type { Order } from "./orders.ts";
import pressed from "./pressed.json" with { type: "json" };
import { Watcher } from "./watcher.ts";

const BALL = 100;
const EGG = 101;
const AKU = 102;
const DONE = ["raw", "warm", "prime", "over"] as const;
const CALLS = ["come", "back", "push", "thanks", "aye"] as const;

function scene(more: Partial<Scene> = {}): Scene {
  const poses = HEROES.map((hero, at) => ({
    hero,
    side: SIDES[at < 4 ? 0 : 1],
    x: at * 2,
    z: 1,
    face: 0,
    done: 50,
  }));
  const mob = { side: SIDES[1], x: 1, z: 1, hp: 1, swings: 0 };
  const plain = new Tableau().at(900, poses, [
    { ...mob, id: BALL, mob: "ball" },
    { ...mob, id: EGG, mob: "egg" },
    { ...mob, id: AKU, mob: "aku" },
  ]);
  return { ...plain, me: { ...plain.heroes[0]!, ...plain.me } as Scene["me"], ...more };
}

const spot = { ago: 0, x: 3, z: 1 };
const from = { ...spot, face: 0, prime: false };
const strike = { ...spot, face: 0, act: "attack", harm: 50, heavy: false } as const;

function actsOf(kind: "act" | "release"): Cue[] {
  return HEROES.flatMap((hero, by) => [
    ...kitOf(hero).attack.map((_, step): Cue => ({ ...from, kind, by, act: "attack", step })),
    ...(["a", "b", "ult", "dive"] as const).map((act): Cue => ({
      ...from,
      kind,
      by,
      act,
      step: 0,
    })),
  ]);
}

function hitsOf(now: Scene): Cue[] {
  const spots = [
    { x: 3, z: 1 },
    { x: 3, z: 2 },
  ];
  const targets = [...HEROES.keys(), ...now.posts.map(({ id }) => id), BALL, EGG, AKU];
  return [
    ...targets.flatMap((to) =>
      spots.flatMap((place) =>
        [false, true].map((heavy): Cue => ({
          ...strike,
          ...place,
          kind: "hit",
          by: to === 0 ? 5 : 0,
          to,
          heavy,
        })),
      ),
    ),
    { ...strike, kind: "hit", by: HEROES.indexOf("tofu"), to: 5, act: "b", heavy: true },
    { ...strike, kind: "hit", by: NOBODY, to: 0 },
  ];
}

function samples(now: Scene): Record<Cue["kind"], Cue[]> {
  const fall = { ...spot, kind: "fall", act: "a", price: 500 } as const;
  const [bag, core, naruto] = (["bag", "core", "naruto"] as const).map(
    (kind) => now.posts.find(({ post }) => post === kind)!.id,
  ) as [number, number, number];
  return {
    act: actsOf("act"),
    release: actsOf("release"),
    hit: hitsOf(now),
    splash: [2, 4, 9].map((size) => ({ ...spot, kind: "splash", side: AKA, size })),
    pop: [BALL, EGG, AKU].map((to) => ({ ...spot, kind: "pop", to, side: SHIRO })),
    fall: [
      { ...fall, to: 0, by: 5, aid: 0, streak: 1 },
      { ...fall, to: 5, by: 0, aid: 0, streak: 2 },
      { ...fall, to: 6, by: 1, aid: 1, streak: 1 },
    ],
    rise: [0, 3].map((to) => ({ kind: "rise", ago: 0, to })),
    done: DONE.flatMap((done) => [0, 1, 6].map((to) => ({ kind: "done", ago: 0, to, done }))),
    level: [{ kind: "level", ago: 0, to: 0, level: 3 }],
    spice: SPICES.slice(1).map((spice) => ({ kind: "spice", ago: 0, to: 0, spice })),
    heal: [0, 2].map((to) => ({ kind: "heal", ago: 0, to, amount: 40 })),
    wave: [{ kind: "wave", ago: 0, number: 2 }],
    break: [bag, core].map((to) => ({ kind: "break", ago: 0, to, by: 0 })),
    flip: SIDES.map((side) => ({ kind: "flip", ago: 0, to: naruto, side })),
    aku: [true, false].map((risen) => ({ ...spot, kind: "aku", risen, side: AKA })),
    ladle: (["aim", "pour"] as const).map((stage) => ({
      ...spot,
      kind: "ladle",
      stage,
      side: AKA,
    })),
    call: CALLS.map((call) => ({ ...spot, kind: "call", by: 1, call })),
    hashi: (["seek", "lock", "snap", "lift", "away"] as const).flatMap((stage) =>
      [0, 5].map((prey) => ({ ...spot, kind: "hashi", stage, prey })),
    ),
    phase: (["boil", "over"] as const).map((phase) => ({ kind: "phase", ago: 0, phase })),
  };
}

const won = (now: Scene): Scene => ({ ...now, flow: { ...now.flow, winner: "aka" } });
const dishesOf = (orders: readonly Order[]) => orders.map(({ dish }) => dish);

function noticed(first: Partial<Scene>, then: Partial<Scene>): string[] {
  const watcher = new Watcher();
  watcher.notice(scene(first));
  return dishesOf(watcher.notice(scene(then)));
}

function me(more: object): Partial<Scene> {
  const plain = scene();
  const own = { ...plain.me!, ...more };
  return { me: own, heroes: plain.heroes.map((hero) => (hero.id === 0 ? own : hero)) };
}

const seen = {
  dive1: () => noticed(me({ marks: MARK.dive }), me({ marks: 0 })),
  price: () => noticed(me({ price: 100 }), me({ price: 160 })),
  wanted: () => noticed(me({ price: 100 }), me({ price: 4000 })),
  frail: () => noticed(me({ hp: 1000, hpMax: 1000 }), me({ hp: 200, hpMax: 1000 })),
  aimed: () => {
    const { posts } = scene();
    return noticed({ posts }, { posts: posts.map((post) => ({ ...post, prey: 0 })) });
  },
  spurt: () => {
    const shot = { id: 700, shot: "boil", x: 1, z: 1 } as ShotState;
    return noticed({ shots: [] }, { shots: [shot] });
  },
};

test("どの合図にも、割り当てた音がある", () => {
  const now = won(scene());
  const silent = Object.entries(samples(now))
    .flatMap(([, cues]) => cues)
    .filter((cue) => ordersOf(cue, now).length === 0)
    .map((cue) => ("act" in cue ? [cue.kind, cue.act].join() : cue.kind));
  expect(new Set(silent)).toEqual(new Set(["act,attack", "act,dive", "done"]));
});

test("値段の上昇、手負い、ねらわれた時のように、合図のない変化にも音がある", () => {
  for (const [dish, watch] of Object.entries(seen)) expect(watch()).toContain(dish);
});

test("同じ場面が続く間は、合図のない音を繰り返さない", () => {
  const watcher = new Watcher();
  const low = scene(me({ hp: 100, hpMax: 1000, price: 4000 }));
  const heard = Array.from({ length: 30 }, () => watcher.notice(low)).flat();
  expect(heard).toEqual([]);
});

test("書き出した音は、1つ残らずどこかで鳴る", () => {
  const ordered = [900, 901].flatMap((tick) => {
    const now = won(scene({ tick }));
    const cues = Object.values(samples(now)).flat();
    return cues.flatMap((cue) => dishesOf(ordersOf(cue, now)));
  });
  const used = new Set<string>([...ordered, ...Object.keys(seen), "simmer", "scorch"]);
  expect(Object.keys(pressed.menus.foley).filter((dish) => !used.has(dish))).toEqual([]);
});

test("自分の食べごろと箸の警告は、ほかのどの音にも場所を譲らない", () => {
  const now = scene();
  const top = [
    { kind: "done", ago: 0, to: 0, done: "prime" },
    { ...spot, kind: "hashi", stage: "seek", prey: 0 },
  ] satisfies Cue[];
  for (const cue of top) expect(ordersOf(cue, now)[0]!.rank).toBe("star");
  for (const cue of hitsOf(now))
    for (const { rank } of ordersOf(cue, now)) expect(rank).not.toBe("star");
});
