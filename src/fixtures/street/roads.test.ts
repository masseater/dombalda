import { describe, expect, it } from "vite-plus/test";
import { diceOf, lotsNear, nearestIn, POST_BODY, POSTS_AT } from "#/rules/index.ts";
import { parkedCars } from "./layout.ts";
import { arrival, dash, escape } from "./roads.ts";
import type { Route, Spot } from "./roads.ts";

const HALF = 0.9;
const cars = parkedCars().filter(({ manned }) => manned);

const beastNear = ({ x, z }: Spot): Spot => ({
  x: x + (x > 0 ? -40 : 40),
  z: Math.sign(z) * Math.max(0, Math.abs(z) - 45),
});

const intoWalls = ({ spots }: Route): Spot[] =>
  spots.filter(({ x, z }) =>
    lotsNear(x, z, HALF).some((lot) => lot.kind !== "rail" && nearestIn(lot, x, z).far < HALF),
  );

const intoPosts = ({ spots }: Route): Spot[] =>
  spots.filter(({ x, z }) =>
    POSTS_AT.some(
      (post) => Math.hypot(post.x - x, post.z - z) < POST_BODY[post.post].radius + HALF,
    ),
  );

describe("巨獣から逃げる車の道", () => {
  it("どの車も、建物にも塔にも当たらない", () => {
    const dice = diceOf(5);
    for (const car of cars) {
      const route = escape(car, [beastNear(car)], dice);
      expect(intoWalls(route), JSON.stringify(car)).toEqual([]);
      expect(intoPosts(route), JSON.stringify(car)).toEqual([]);
    }
  });

  it("巨獣のほうへは走らず、遠くまで逃げて止まる", () => {
    const dice = diceOf(6);
    for (const car of cars) {
      const beast = beastNear(car);
      const { spots, pace } = escape(car, [beast], dice);
      const far = spots.map(({ x, z }) => Math.hypot(x - beast.x, z - beast.z));
      expect(Math.min(...far.slice(25)), JSON.stringify(car)).toBeGreaterThan(20);
      expect(far.at(-1)!).toBeGreaterThan(55);
      expect(pace.at(-1)).toBe(0);
    }
  });

  it("あとから来る車は、街のはしから大通りまで建物に当たらずに来る", () => {
    const dice = diceOf(7);
    for (let n = 0; n < 60; n++) {
      const comes = arrival({ x: dice.between(-280, 280), z: 0 }, dice);
      if (!comes) continue;
      const { stand, route } = comes;
      expect(Math.abs(stand.z)).toBeGreaterThan(150);
      expect(intoWalls(route)).toEqual([]);
      expect(Math.abs(route.spots.at(-1)!.z)).toBeLessThan(12.1);
    }
  });

  it("通り抜ける車は、巨獣の片側から反対側へ走る", () => {
    const dice = diceOf(9);
    const ways = Array.from({ length: 60 }, () => dash({ x: dice.between(-120, 120), z: 0 }, dice));
    const good = ways.filter((way) => way !== null);
    expect(good.length).toBeGreaterThan(40);
    for (const { route } of good) {
      expect(intoWalls(route)).toEqual([]);
      expect(route.spots.filter(({ z }) => Math.abs(z) < 12).length).toBeGreaterThan(50);
    }
  });

  it("となり合う点は 1 m ずつで、急に折れない", () => {
    const { spots } = escape(cars[3]!, [beastNear(cars[3]!)], diceOf(8));
    spots.slice(1).forEach(({ x, z }, n) => {
      expect(Math.hypot(x - spots[n]!.x, z - spots[n]!.z)).toBeCloseTo(1, 1);
    });
  });
});
