import { expect, test } from "vite-plus/test";
import { actionOf, kitOf } from "#/heroes/index.ts";
import {
  AKA,
  AO,
  HEROES,
  LOTS,
  MOB_IDS,
  NOBODY,
  POST_IDS,
  POSTS_AT,
  sizeOf,
  TICKS,
  TRAIN_IDS,
  TRAIN_RULE,
} from "#/rules/index.ts";
import type { Cue, LotKind, TrainState } from "#/rules/index.ts";
import { createWorld } from "#/sim/index.ts";
import type { Ear } from "#/stage/index.ts";
import type { Order } from "./order.ts";
import { ordersOf } from "./orders.ts";
import type { Heard } from "./orders.ts";
import pressed from "./pressed.json" with { type: "json" };
import { Rails } from "./rails.ts";
import { Treads } from "./treads.ts";
import { Watcher } from "./watcher.ts";

const SPOT = { ago: 0, x: 3, z: 1 } as const;
const FACED = { ...SPOT, face: 0 } as const;
const TOWER = POST_IDS + POSTS_AT.findIndex(({ post }) => post === "tower");
const PYLON = POST_IDS + POSTS_AT.findIndex(({ post }) => post === "pylon");
const EAR: Ear = { x: 0, z: 0, sideX: 1, sideZ: 0, tremors: [] };
const ACTS = ["a", "b", "ult", "leap", "eat"] as const;
const lotOf = (wanted: LotKind) => LOTS.findIndex(({ kind }) => kind === wanted);

function heard(cues: readonly Cue[] = [], mass = 1000): Heard {
  const seats = ([AKA, AO] as const).flatMap((side) =>
    HEROES.map((hero) => ({ side, hero, human: false }) as const),
  );
  const now = createWorld({ seed: 1, seats });
  for (const [at, hero] of now.heroes.entries()) Object.assign(hero, { x: at * 9, z: 1, mass });
  return { now, you: 0, cues: [...cues] };
}

const acts = (kind: "act" | "release"): Cue[] =>
  HEROES.flatMap((hero, by) => [
    ...kitOf(hero).attack.map((_, step): Cue => ({ ...FACED, kind, by, act: "attack", step })),
    ...ACTS.map((act): Cue => ({ ...FACED, kind, by, act, step: 0 })),
  ]);

const hits = (): Cue[] =>
  [...HEROES.keys(), TOWER, PYLON, TRAIN_IDS, MOB_IDS, MOB_IDS + 1].flatMap((to) =>
    [20, 60, 90, 260].flatMap((harm) =>
      [0, 1, 2, 3].map((x): Cue => {
        const by = to === 0 ? 3 : 0;
        const heavy = harm > 70;
        return { ...FACED, x, kind: "hit", by, to, act: "attack", harm, heavy };
      }),
    ),
  );

const SAMPLES: Record<Cue["kind"], Cue[]> = {
  act: acts("act"),
  release: acts("release"),
  hit: hits(),
  crack: [0, 1, 2].flatMap((x) =>
    [lotOf("house"), lotOf("office")].map((lot): Cue => ({
      ...FACED,
      x,
      kind: "crack",
      lot,
      by: 0,
      power: 60,
    })),
  ),
  crumble: LOTS.map((_, lot): Cue => ({
    kind: "crumble",
    ago: 0,
    lot,
    by: 0,
    face: 0,
    power: 90,
  })),
  crash: [0, 1, 2].map((lot) => ({ ...FACED, kind: "crash", to: 0, lot, through: false })),
  land: [true, false].map((heavy) => ({ ...SPOT, kind: "land", to: 0, heavy })),
  catch: [{ ...SPOT, kind: "catch", by: 0, to: 3 }],
  eat: [0, 1, 2].map((by) => ({ ...SPOT, kind: "eat", by, lot: 4, mass: 40 })),
  zap: [3, 4].map((x) => ({ ...SPOT, x, kind: "zap", by: TOWER, to: 0 })),
  pop: [0, 1].map((at) => ({ ...SPOT, kind: "pop", to: MOB_IDS + at, side: AO })),
  fall: HEROES.map((_, to) => ({
    ...FACED,
    kind: "fall",
    to,
    by: to === 0 ? 3 : 0,
    act: "a",
    aid: 0,
  })),
  rise: HEROES.map((_, to) => ({ kind: "rise", ago: 0, to })),
  brink: HEROES.map((_, to) => ({ kind: "brink", ago: 0, to, on: true })),
  break: [TOWER, PYLON].map((to) => ({ kind: "break", ago: 0, to, by: 0, face: 0 })),
  wave: [{ kind: "wave", ago: 0, number: 2 }],
  call: (["come", "back", "push", "thanks", "aye"] as const).map((call) => ({
    ...SPOT,
    kind: "call",
    by: 1,
    call,
  })),
  phase: (["day", "dusk", "night"] as const).map((phase) => ({ kind: "phase", ago: 0, phase })),
  grow: HEROES.map((_, by) => ({ ...SPOT, kind: "grow", by, cap: 1250 })),
  dodge: [{ ...FACED, kind: "dodge", by: 0, from: 3, act: "attack" }],
  train: (["due", "come", "halt", "leave", "wreck"] as const).map((run) => ({
    kind: "train",
    ago: 0,
    run,
    line: 1,
    way: 1,
    x: 0,
  })),
  derail: [{ kind: "derail", ago: 0, by: 0, line: 1, way: 1, x: 0, pace: 60 }],
};

const TRAIN: TrainState = {
  id: TRAIN_IDS,
  line: 1,
  way: 1,
  run: "wreck",
  x: 0,
  pace: 60,
  hp: 1,
  mass: 900,
  born: 0,
};

const dishesOf = (orders: Iterable<Order>) => [...orders].map(({ dish }) => dish);

function cued(): string[] {
  const scene = heard();
  scene.now.trains = [TRAIN];
  const place = { fromX: 0, fromZ: 0, x: 5, z: 5, face: 0, size: 60, wide: 9 };
  const laid = { ...place, side: AKA, by: 0, form: "disc", born: 0, arm: 20, last: 20 } as const;
  scene.now.zones = [
    { ...laid, id: 900, zone: "crate" },
    { ...laid, id: 901, zone: "blast" },
  ];
  return Object.values(SAMPLES)
    .flat()
    .flatMap((cue) => dishesOf(ordersOf(cue, scene)));
}

function watched(): string[] {
  const watcher = new Watcher();
  const eats = Array.from({ length: 3 }, (): Cue => ({
    ...SPOT,
    kind: "eat",
    by: 0,
    lot: NOBODY,
    mass: 9,
  }));
  const [first, then] = [heard(), heard(eats)];
  first.now.posts[0]!.shut = true;
  Object.assign(then.now.posts[0]!, { shut: false, prey: 0 });
  return [...watcher.notice(first), ...watcher.notice(then)].map(({ dish }) => dish);
}

function trodden(): string[] {
  const treads = new Treads();
  const tower = POSTS_AT[TOWER - POST_IDS]!;
  const tremors = [
    ...HEROES.flatMap((_, at) =>
      [1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 5].map((power) => ({
        from: "beast" as const,
        x: at * 9,
        z: 1,
        power,
      })),
    ),
    ...[3, 9].map((power) => ({ from: "city" as const, x: 40, z: 40, power })),
    ...[2, 2, 2, 6, 10].map((power) => ({ from: "post" as const, x: tower.x, z: tower.z, power })),
  ];
  const big = heard([], 2600);
  const dishes = dishesOf(treads.notice(big, { ...EAR, tremors }));
  for (let step = 1; step < 90; step++) {
    big.now.tick += 1;
    big.now.heroes[1]!.x += 1.4;
    dishes.push(...dishesOf(treads.notice(big, EAR)));
  }
  return dishes;
}

function railed(): string[] {
  const rails = new Rails();
  const scene = heard();
  const train: TrainState = { ...TRAIN, run: "due", x: -400, pace: 0 };
  scene.now.trains = [train];
  const dishes: string[] = [];
  for (let tick = 0; tick < 20 * TICKS; tick++) {
    scene.now.tick = tick;
    if (tick > 4 * TICKS)
      Object.assign(train, { run: "come", pace: TRAIN_RULE.pace, x: -400 + tick });
    dishes.push(...dishesOf(rails.notice(scene, EAR)));
  }
  return dishes;
}

test("合図のどの種類にも、鳴る音がある", () => {
  const scene = heard();
  const silent = Object.entries(SAMPLES)
    .filter(([, cues]) => cues.every((cue) => ordersOf(cue, scene).length === 0))
    .map(([kind]) => kind);
  expect(silent).toEqual([]);
});

test("仕込んだ音は、ひとつ残らず試合のどこかで鳴る", () => {
  const rung = new Set([...cued(), ...watched(), ...trodden(), ...railed(), "riposte"]);
  const idle = Object.keys(pressed.menus.foley).filter((dish) => !rung.has(dish));
  expect(idle).toEqual([]);
});

test("大きい巨獣ほど、声も足音も低くなる", () => {
  const cue = SAMPLES.brink[1]!;
  const pitch = (mass: number) => ordersOf(cue, heard([], mass))[0]!.shift!;
  expect(pitch(3600)).toBeLessThan(pitch(900) - 6);
  const tread = (mass: number) => {
    const step = { from: "beast", x: 0, z: 1, power: sizeOf(mass) } as const;
    return new Treads().notice(heard([], mass), { ...EAR, tremors: [step] })[0]!.shift!;
  };
  expect(tread(3600)).toBeLessThan(tread(900) - 6);
});

test("大技の溜めは、放つ直前に鳴り終わる", () => {
  for (const [by, hero] of HEROES.entries()) {
    const [charge] = ordersOf({ ...FACED, kind: "act", by, act: "ult", step: 0 }, heard());
    const { windup } = actionOf(hero, "ult", 0);
    expect(charge!.until!).toBeGreaterThan(windup - 0.12);
    expect(charge!.until!).toBeLessThan(windup);
  }
});

test("かわした直後のなぐるだけが、硬い一発を足して鳴る", () => {
  const dodge: Cue = { ...FACED, kind: "dodge", by: 0, from: 3, act: "attack" };
  const act: Cue = { ...FACED, kind: "act", by: 0, act: "attack", step: 2 };
  const hit: Cue = {
    ...FACED,
    kind: "hit",
    by: 0,
    to: 3,
    act: "attack",
    harm: 200,
    heavy: true,
  };
  const told = (watcher: Watcher, tick: number, ...cues: Cue[]) => {
    const scene = heard(cues);
    scene.now.tick = tick;
    return watcher.notice(scene).map(({ dish }) => dish);
  };
  const answering = new Watcher();
  told(answering, 100, dodge);
  told(answering, 110, act);
  expect(told(answering, 125, hit)).toContain("riposte");
  expect(told(answering, 126, hit)).not.toContain("riposte");
  const late = new Watcher();
  told(late, 100, dodge);
  told(late, 160, act);
  expect(told(late, 175, hit)).not.toContain("riposte");
});
