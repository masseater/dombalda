import { beforeEach, expect, test } from "vite-plus/test";
import { AKA, idle, POT, SHIRO, SIDES, ticks } from "#/rules/index.ts";
import type { HeroId, Side } from "#/rules/index.ts";
import { Bout } from "./step.ts";

const SEATS: readonly (readonly [Side, HeroId])[] = [
  [AKA, "negi"],
  [AKA, "tofu"],
  [AKA, "hamaguri"],
  [SHIRO, "gyu"],
  [SHIRO, "kani"],
  [SHIRO, "shiitake"],
];

let bout: Bout;

function wait(secs: number): void {
  for (let tick = 0; tick < ticks(secs); tick++) bout.step(bout.world.heroes.map(() => idle()));
}

function coreOf(side: Side) {
  return bout.world.posts.find((post) => post.side === side && post.post === "core")!;
}

beforeEach(() => {
  bout = new Bout({
    seed: 9,
    seats: SEATS.map(([side, hero]) => ({ side, hero, human: false })),
  });
  wait(4);
  bout.world.flow.clock = POT.times.shime - 1;
});

test("シメに入ると、傷が治り、倒れた具が戻り、両方のだしの素がむき出しになる", () => {
  const [hurt, fallen] = bout.world.heroes;
  hurt!.hp = 100;
  fallen!.hp = 0;
  fallen!.outLeft = ticks(12);
  expect(SIDES.map((side) => coreOf(side).shut)).toEqual([true, true]);
  wait(1.5);
  expect(bout.world.flow.phase).toBe("shime");
  expect(hurt!.hp).toBe(hurt!.hpMax);
  expect(fallen!.outLeft).toBe(0);
  expect(SIDES.map((side) => coreOf(side).shut)).toEqual([false, false]);
});

test("シメで灰汁を取った側のおたまは、傷んだ巾着があっても、だしの素へ注ぐ", () => {
  const { world } = bout;
  wait(1.5);
  const bag = world.posts.find((post) => post.side === SHIRO && post.post === "bag")!;
  bag.hp = 10;
  const beast = world.mobs.find((mob) => mob.mob === "aku")!;
  beast.last = AKA;
  beast.health = 0;
  wait(0.1);
  expect(world.flow).toMatchObject({ ladle: "aim", ladleSide: AKA });
  expect({ x: world.flow.ladleX, z: world.flow.ladleZ }).toEqual({
    x: coreOf(SHIRO).x,
    z: coreOf(SHIRO).z,
  });
});
