import { expect, test } from "vite-plus/test";
import type { Wit } from "#/brains/index.ts";
import { gap } from "#/math.ts";
import { ASK, OPCODE, parcelOf } from "#/net/index.ts";
import { CREW, TICKS } from "#/rules/index.ts";
import type { TemperId } from "#/rules/index.ts";
import { Table } from "./table.ts";

const STEP = 1000 / TICKS;

interface Save {
  brains: { wit: Wit }[];
  world: { heroes: { x: number; z: number }[] };
}

function saved(table: Table): Save {
  return JSON.parse(table.save()) as Save;
}

function run(table: Table, from: number, secs: number): number {
  let now = from;
  for (let left = secs * TICKS; left > 0; left--) table.beat((now += STEP));
  return now;
}

function hosted(temper: TemperId): Table {
  const table = new Table({ seed: 5, temper });
  const ear = table.sit("a", { send: () => {}, toss: () => {}, close: () => {} });
  ear.hear(parcelOf(OPCODE.ask, ASK, { kind: "ready" }));
  return table;
}

test("人の味方の CPU は、相手の強さに見合う強さになる", () => {
  for (const [temper, mate] of [
    ["easy", "plain"],
    ["plain", "plain"],
    ["keen", "aide"],
  ] as const) {
    const table = hosted(temper);
    run(table, 0, 1);
    const wits = saved(table).brains.map(({ wit }) => wit);
    expect(wits.slice(0, CREW)).toEqual([mate, mate, mate]);
    expect(wits.slice(CREW)).toEqual([temper, temper, temper]);
  }
});

test("人のいない見物の試合では、両方の組が同じ強さになる", () => {
  const table = new Table({ seed: 5, temper: "keen" });
  table.start(0);
  expect(new Set(saved(table).brains.map(({ wit }) => wit))).toEqual(new Set(["keen"]));
});

test("途中の試合を文字にして開き直しても、CPU は考えの続きから同じ手を打つ", () => {
  const table = hosted("plain");
  const now = run(table, 0, 60);
  const again = Table.resume(table.save(), () => now)!;
  run(table, now, 1);
  run(again, now, 1);
  const spots = saved(again).world.heroes;
  for (const [at, { x, z }] of saved(table).world.heroes.entries())
    expect(gap(x, z, spots[at]!.x, spots[at]!.z)).toBeLessThan(0.5);
});
