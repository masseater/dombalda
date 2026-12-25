import { clamp } from "#/math.ts";
import {
  GROWTH,
  LOTS,
  lyingAt,
  mightOf,
  RAIL,
  TICK,
  ticks,
  TRAIN_IDS,
  TRAIN_LONG,
  TRAIN_RULE,
  WAYS,
} from "#/rules/index.ts";
import type { Act, RunKind, TrainState } from "#/rules/index.ts";
import { radiusOf } from "./body.ts";
import { flingFrom, hurtHero } from "./combat.ts";
import { rewarded } from "./growth.ts";
import { razed } from "./lots.ts";
import { scattered } from "./scraps.ts";
import { alive, cue } from "./world.ts";
import type { Hero, Train, World } from "./world.ts";

const SPANS = LOTS.filter(({ kind }) => kind === "rail");
const RUNNING: ReadonlySet<RunKind> = new Set(["come", "halt", "leave"]);
const SLOW = 24;
const HALF = TRAIN_LONG / 2;

export const running = ({ run }: TrainState): boolean => RUNNING.has(run);

export function besideTrain({ x, way, line }: TrainState, near: number): { x: number; z: number } {
  const tail = x - way * TRAIN_LONG;
  return { x: clamp(near, Math.min(x, tail), Math.max(x, tail)), z: line * RAIL.z };
}

const meanCap = ({ heroes }: World) =>
  heroes.reduce((sum, { cap }) => sum + cap, 0) / heroes.length;

function goal(world: World, line: number, way: number): number {
  const broken = SPANS.filter(({ id, x, z }) => z * line > 0 && x * way < 0 && !world.town[id]);
  return Math.max(0, ...broken.map(({ x }) => Math.abs(x)));
}

function turned(world: World, train: Train, run: RunKind): void {
  train.run = run;
  train.born = world.tick;
  const { line, way, x } = train;
  cue(world, { kind: "train", ago: 0, run, line, way, x });
}

function called(world: World): void {
  const { every, bell, from, hp, cargo } = TRAIN_RULE;
  const number = world.runs + 1;
  if (world.flow.clock < number * every - bell) return;
  world.runs = number;
  const line = WAYS[number % 2]!;
  const [up, down] = WAYS.map((way) => goal(world, line, way));
  const way = WAYS[up === down ? (world.dice.next() < 0.5 ? 0 : 1) : up! < down! ? 0 : 1]!;
  const mean = meanCap(world);
  const health = hp * mightOf(mean);
  const train: Train = {
    id: TRAIN_IDS + number,
    line,
    way,
    run: "due",
    x: -way * from,
    pace: 0,
    hp: 1,
    mass: Math.round(mean * cargo),
    born: world.tick,
    health,
    healthMax: health,
    rammed: [],
    wrongs: [],
    laid: 0,
  };
  world.trains.push(train);
  turned(world, train, "due");
}

function derailed(world: World, train: Train, by: Hero | undefined): void {
  const { line, way, x, pace } = train;
  train.run = "wreck";
  train.born = world.tick;
  train.hp = 0;
  cue(world, {
    kind: "derail",
    ago: 0,
    by: by?.id ?? 0xffff,
    line,
    way,
    x,
    pace: Math.round(pace),
  });
  if (!by) return;
  rewarded(world, by, train.mass * GROWTH.slain);
  for (const [id, tick] of train.wrongs)
    if (id !== by.id && tick > world.tick - ticks(9))
      rewarded(world, world.heroes[id]!, train.mass * GROWTH.aided);
}

export function hurtTrain(world: World, train: Train, harm: number, by: Hero, act: Act): void {
  if (!running(train)) return;
  train.health -= harm;
  train.hp = Math.max(0, train.health / train.healthMax);
  train.wrongs = [...train.wrongs.filter(([id]) => id !== by.id), [by.id, world.tick]];
  cue(world, {
    kind: "hit",
    ago: 0,
    by: by.id,
    to: train.id,
    act,
    harm: Math.round(harm),
    heavy: false,
    ...besideTrain(train, by.x),
    face: by.face,
  });
  if (train.health <= 0) derailed(world, train, by);
}

function rammed(world: World, train: Train): void {
  if (train.pace < SLOW) return;
  const { ram, wide, engine, high, fling } = TRAIN_RULE;
  for (const hero of world.heroes) {
    if (!alive(hero) || hero.lift > RAIL.high + high || train.rammed.includes(hero.id)) continue;
    const radius = radiusOf(hero);
    const off = hero.z - train.line * RAIL.z;
    const ahead = (hero.x - train.x) * train.way;
    if (Math.abs(off) > radius * 0.8 + wide || ahead > radius || ahead < -engine) continue;
    train.rammed.push(hero.id);
    const face = (train.way > 0 ? 0 : Math.PI) + (off * train.way < 0 ? -0.5 : 0.5);
    const share = train.pace / TRAIN_RULE.pace;
    const mass = hero.mass;
    hurtHero(world, hero, mass * ram * share, undefined, face, true, "none", train.id);
    flingFrom(world, hero, fling, face);
    hurtTrain(world, train, mass * 0.45, hero, "none");
    if (!running(train)) return;
  }
}

function rolled(world: World, train: Train): void {
  const { pace, brake, pull, from } = TRAIN_RULE;
  const left = (train.way * HALF - train.x) * train.way;
  train.pace =
    train.run === "come"
      ? Math.min(pace, Math.sqrt(2 * brake * Math.max(0, left)) + 1)
      : Math.min(pace, train.pace + pull * TICK);
  train.x += train.way * train.pace * TICK;
  const [low, high] = [train.x - TRAIN_LONG * train.way, train.x].toSorted((a, b) => a - b);
  const lost = SPANS.some(
    ({ id, x, w, z }) =>
      z * train.line > 0 && x + w / 2 > low! && x - w / 2 < high! && !world.town[id],
  );
  if (lost) derailed(world, train, undefined);
  else if (train.run === "come" && left < 0.5) {
    train.pace = 0;
    turned(world, train, "halt");
  } else if (train.x * train.way > from + TRAIN_LONG) train.born = 0;
  else rammed(world, train);
}

function strewed(world: World, train: Train): void {
  const { cars, heaps, crash, gone } = TRAIN_RULE;
  while (train.laid < cars) {
    const { x, z, face, secs } = lyingAt(train, train.laid);
    if (world.tick - train.born < ticks(secs)) return;
    train.laid += 1;
    razed(
      world,
      { form: "disc", size: crash.size, wide: 0 },
      { x, z, face },
      crash.harm,
      undefined,
    );
    for (let n = 0; n < heaps; n++) {
      const off = (n - (heaps - 1) / 2) * 11;
      scattered(world, "cargo", x + off, z + off * 0.4, train.mass / cars / heaps);
    }
  }
  if (world.tick - train.born > ticks(gone)) train.born = 0;
}

export function stepTrains(world: World): void {
  called(world);
  for (const train of world.trains) {
    const age = world.tick - train.born;
    if (train.run === "wreck") strewed(world, train);
    else if (train.run === "due") {
      if (age >= ticks(TRAIN_RULE.bell)) turned(world, train, "come");
    } else if (train.run === "halt") {
      if (age >= ticks(TRAIN_RULE.stops)) turned(world, train, "leave");
    } else rolled(world, train);
  }
  world.trains = world.trains.filter(({ born }) => born > 0);
}
