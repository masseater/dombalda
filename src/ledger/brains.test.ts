import { expect, test } from "vite-plus/test";
import { Brain } from "#/brains/index.ts";
import { gap } from "#/math.ts";
import { AKA, idle, SHIRO, ticks } from "#/rules/index.ts";
import type { Call, HeroId, Side } from "#/rules/index.ts";
import { Bout } from "#/sim/index.ts";
import { cardsOf } from "./deal.ts";
import { playOut } from "./match.ts";

const SEATS: readonly (readonly [Side, HeroId])[] = [
  [AKA, "negi"],
  [AKA, "tofu"],
  [AKA, "hamaguri"],
  [SHIRO, "gyu"],
  [SHIRO, "kani"],
  [SHIRO, "shiitake"],
];

function tableOf(seed: number, human: number) {
  const seats = SEATS.map(([side, hero], at) => ({ side, hero, human: at === human }));
  const brains = seats.map((_, at) => new Brain("plain", seed * 7 + at));
  return { bout: new Bout({ seed, seats }), brains };
}

test("同じ種からは、同じ試合が出る", () => {
  const [card] = cardsOf({
    count: 1,
    from: 77,
    crew: ["keen", "plain", "novice"],
    rivals: ["easy"],
    blind: false,
  });
  expect(playOut(card!)).toEqual(playOut(card!));
});

test("記憶を JSON で写した頭は、写す前と同じ手を続ける", () => {
  const { bout, brains } = tableOf(11, -1);
  const { world } = bout;
  for (let tick = 0; tick < 2400; tick++)
    bout.step(world.heroes.map((hero, at) => brains[at]!.decide(world, hero)));
  const copies = brains.map(
    ({ mind }) => new Brain("plain", 0, JSON.parse(JSON.stringify(mind)) as typeof mind),
  );
  for (let tick = 0; tick < 600; tick++) {
    const intents = world.heroes.map((hero, at) => brains[at]!.decide(world, hero));
    expect(world.heroes.map((hero, at) => copies[at]!.decide(world, hero))).toEqual(intents);
    bout.step(intents);
  }
});

test("人が「集まれ」と呼ぶと、CPU の味方は返事をしてそばへ来る", () => {
  const { bout, brains } = tableOf(5, 0);
  const { world } = bout;
  const heard: Call[] = [];
  const play = (call: Call) => {
    bout.step(
      world.heroes.map((hero, at) =>
        hero.human ? { ...idle(), call } : brains[at]!.decide(world, hero),
      ),
    );
    for (const cue of world.cues)
      if (cue.kind === "call" && cue.by !== 0 && cue.by < 3) heard.push(cue.call);
  };
  for (let tick = 0; tick < ticks(20); tick++) play("none");
  play("come");
  for (let tick = 0; tick < ticks(7); tick++) play("none");
  const [caller, ...mates] = world.heroes.slice(0, 3);
  expect(heard).toEqual(["aye", "aye"]);
  for (const mate of mates) expect(gap(mate.x, mate.z, caller!.x, caller!.z)).toBeLessThan(10);
});

test("人が追い詰めた相手のとどめは、CPU の味方が横取りしない", () => {
  const { bout, brains } = tableOf(3, 0);
  const { world } = bout;
  for (let tick = 0; tick < 95; tick++) bout.step(world.heroes.map(() => idle()));
  const [hunter, mate] = world.heroes;
  const prey = world.heroes[3]!;
  for (const [hero, x] of [
    [hunter!, -8],
    [mate!, -2.5],
    [prey, 0],
  ] as const) {
    hero.x = x;
    hero.z = -14;
  }
  prey.hp = 60;
  world.cues.push({
    kind: "hit",
    ago: 0,
    by: 0,
    to: 3,
    act: "attack",
    harm: 1,
    heavy: false,
    x: 0,
    z: -14,
    face: 0,
  });
  for (let tick = 0; tick < 45; tick++) {
    const own = brains[1]!.decide(world, mate!);
    bout.step(world.heroes.map((hero) => (hero === mate ? own : idle())));
    expect(prey.hp).toBeGreaterThanOrEqual(60);
  }
});
