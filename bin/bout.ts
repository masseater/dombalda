import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { dealt, played, reportOf } from "#/ledger/index.ts";
import type { Deal, Game, Order, Wits } from "#/ledger/index.ts";
import { CREW, HEROES, TEMPERS } from "#/rules/index.ts";

const WITS: readonly Wits[] = [...TEMPERS, "novice"];

function known<T extends string>(text: string, names: readonly T[]): T[] {
  return text.split(",").map((name) => {
    const found = names.find((each) => each === name);
    if (!found) throw new Error(`知らない名前 ${name}（${names.join("、")}）`);
    return found;
  });
}

function crewsIn(text: string): Order["crews"] {
  if (text === "each" || text === "any") return text;
  return text.split("/").map((side) => known(side, HEROES));
}

function witsIn(text: string): Wits[] {
  return text.split("/").flatMap((side) => {
    const wits = known(side, WITS);
    return Array.from({ length: CREW }, (_, at) => wits[at] ?? wits.at(-1)!);
  });
}

async function playAll(deals: readonly Deal[]): Promise<Game[]> {
  const crew = Math.min(availableParallelism(), deals.length);
  const parts = await Promise.all(
    Array.from({ length: crew }, async (_, at) => {
      const worker = new Worker(new URL(import.meta.url), {
        workerData: deals.filter((_deal, index) => index % crew === at),
      });
      return await new Promise<Game[]>((resolve, reject) => {
        worker.once("message", resolve);
        worker.once("error", reject);
      });
    }),
  );
  return parts.flat();
}

if (isMainThread) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      count: { type: "string", default: "200" },
      from: { type: "string", default: "1000" },
      crews: { type: "string", default: "each" },
      wits: { type: "string", default: "keen/keen" },
      out: { type: "string" },
    },
  });
  const games = positionals.length
    ? positionals.flatMap((path) => JSON.parse(readFileSync(path, "utf8")) as Game[])
    : await playAll(
        dealt({
          count: Number(values.count),
          from: Number(values.from),
          crews: crewsIn(values.crews),
          wits: witsIn(values.wits),
        }),
      );
  if (values.out) {
    mkdirSync(dirname(values.out), { recursive: true });
    writeFileSync(values.out, JSON.stringify(games));
  }
  console.log(reportOf(games));
} else parentPort!.postMessage((workerData as Deal[]).map((deal) => played(deal)));
