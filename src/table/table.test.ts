import { expect, test } from "vite-plus/test";
import { ASK, OPCODE, parcelOf } from "#/net/index.ts";
import { TICKS } from "#/rules/index.ts";
import { Table } from "./table.ts";

const STEP = 1000 / TICKS;

interface Save {
  world: { tick: number; heroes: { x: number; z: number; mass: number }[]; lots: number[] };
}

const saved = (table: Table) => (JSON.parse(table.save()) as Save).world;

function run(table: Table, from: number, secs: number): number {
  let now = from;
  for (let left = secs * TICKS; left > 0; left--) table.beat((now += STEP));
  return now;
}

function hosted(): Table {
  const table = new Table({ seed: 5, temper: "plain" });
  const ear = table.sit("a", { send: () => {}, toss: () => {}, close: () => {} });
  ear.hear(parcelOf(OPCODE.ask, ASK, { kind: "ready" }));
  return table;
}

test("途中の試合を文字にして開き直すと、街も重さも同じ場面から続く", () => {
  const table = hosted();
  const now = run(table, 0, 60);
  const again = Table.resume(table.save(), () => now)!;
  expect(saved(again)).toEqual(saved(table));
  run(again, now, 1);
  expect(saved(again).tick).toBe(saved(table).tick + TICKS);
});

test("同じ種の部屋からは、何度開いても同じ試合が進む", () => {
  const [one, two] = [hosted(), hosted()];
  run(one, 0, 60);
  run(two, 0, 60);
  expect(saved(one)).toEqual(saved(two));
});
