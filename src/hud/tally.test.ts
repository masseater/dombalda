import { expect, test } from "vite-plus/test";
import { aside, laneFor, Tally } from "./tally.ts";
import type { Blow } from "./tally.ts";

const blow = (more: Partial<Blow> = {}): Blow => ({
  mood: "hurt",
  to: 2,
  amount: 100,
  big: false,
  x: 0,
  z: 0,
  ...more,
});

test("同じ相手へ続けて入った傷は、1 つの数字に足す", () => {
  const tally = new Tally();
  tally.add(blow({ amount: 301 }), 5);
  tally.add(blow({ amount: 172, big: true }), 5.1);
  expect(tally.at(5.1)).toMatchObject([{ amount: 473, big: true, born: 5, struck: 5.1 }]);
});

test("間が空いた傷、別の相手の傷、色の違う傷は、別の数字にする", () => {
  const tally = new Tally();
  tally.add(blow(), 5);
  tally.add(blow({ to: 3 }), 5.05);
  tally.add(blow({ mood: "mine" }), 5.05);
  tally.add(blow(), 5.3);
  expect(tally.at(5.3)).toHaveLength(4);
});

test("出てからしばらくたった数字は消える", () => {
  const tally = new Tally();
  tally.add(blow(), 5);
  tally.add(blow({ to: 3, big: true }), 5);
  expect(tally.at(5.7).map(({ to }) => to)).toEqual([3]);
  expect(tally.at(5.9)).toEqual([]);
});

test("近くに並ぶ数字は、重ならない所へ、右と左に交互にずれる", () => {
  const box = { left: -20, right: 20, top: -10, bottom: 10 };
  const taken = [box];
  const lanes = [1, 2, 3].map(() => {
    const lane = laneFor(box, 10, taken);
    taken.push(aside(box, lane * 10));
    return lane;
  });
  expect(lanes).toEqual([4, -4, 8]);
});
