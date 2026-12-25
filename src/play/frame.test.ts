import { expect, test } from "vite-plus/test";
import { Brain } from "#/brains/index.ts";
import { blankOwn, blankSnapshot, packFrame, readFrame, SideFeed } from "#/net/index.ts";
import type { Frame } from "#/net/index.ts";
import { CREW, HEROES, OWN, POT, SIDES } from "#/rules/index.ts";
import type { OwnState } from "#/rules/index.ts";
import { Bout } from "#/sim/index.ts";
import { Reader, Writer } from "#/wire/index.ts";

function bout(seed: number) {
  const game = new Bout({
    seed,
    seats: SIDES.flatMap((side) =>
      HEROES.slice(side * CREW, (side + 1) * CREW).map((hero) => ({ side, hero, human: false })),
    ),
  });
  const brains = game.world.heroes.map((_, at) => new Brain("keen", seed + at));
  return {
    world: game.world,
    step: () => {
      game.step(game.world.heroes.map((hero, at) => brains[at]!.decide(game.world, hero)));
    },
  };
}

function rounded(own: OwnState): OwnState {
  const out = new Writer();
  OWN.write(out, own);
  return OWN.read(new Reader(out.done()));
}

test("差分だけを受け取った側が、同じ試合の状態を持ち続ける", () => {
  const { world, step } = bout(7);
  const feed = new SideFeed(0);
  let frame: Frame = { snapshot: blankSnapshot(), own: blankOwn() };
  let base = blankOwn();
  let bytes = 0;
  const count = 3000;
  for (let tick = 0; tick < count; tick++) {
    step();
    const packed = packFrame(feed.next(world), world.heroes[0]!, base);
    base = rounded(world.heroes[0]!);
    bytes += packed.length;
    frame = readFrame(packed, frame);
  }
  const hero = world.heroes[0]!;
  const seen = frame.snapshot.heroes[0]!;
  expect(frame.snapshot.tick).toBe(world.tick);
  expect(Math.abs(seen.x - hero.x)).toBeLessThan(0.01);
  expect(seen.hp).toBe(Math.round(hero.hp));
  expect(frame.snapshot.mobs.length).toBe(world.mobs.length);
  expect(frame.snapshot.soup).toEqual(world.soup);
  expect(frame.own.seq).toBe(hero.seq);
  expect(bytes / count).toBeLessThan(480);
});

test("途中から入った側が、全体を1度受け取れば続きの差分を読める", () => {
  const { world, step } = bout(11);
  const feed = new SideFeed(1);
  for (let tick = 0; tick < 900; tick++) {
    step();
    feed.next(world);
  }
  const own = blankOwn();
  let frame: Frame = { snapshot: blankSnapshot(), own };
  frame = readFrame(packFrame(feed.whole(), own, own), frame);
  step();
  frame = readFrame(packFrame(feed.next(world), own, own), frame);
  expect(frame.snapshot.tick).toBe(world.tick);
  expect(frame.snapshot.posts).toHaveLength(POT.posts.length);
  expect(frame.snapshot.soup).toEqual(world.soup);
});
