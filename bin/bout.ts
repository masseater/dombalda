import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { cardsOf, playOut, reportOf } from "#/ledger/index.ts";
import type { Card, Deal, MatchRecord, Role, Wits } from "#/ledger/index.ts";
import { TEMPERS } from "#/rules/index.ts";

const WITS: readonly Wits[] = [...TEMPERS, "novice"];

function pick<T extends Role>(text: string, known: readonly T[]): T[] {
  return text.split(",").map((name) => {
    const role = known.find((each) => each === name);
    if (!role) throw new Error(`知らない強さ ${name}`);
    return role;
  });
}

function dealsIn(text: string, usual: Pick<Deal, "count" | "from" | "blind">): Deal[] {
  return text.split(" ").map((each) => {
    const [sides = "", count = usual.count] = each.split(":");
    const [crew = "", rivals = crew] = sides.split("/");
    return {
      ...usual,
      count: Number(count),
      crew: pick(crew, [...WITS, "mate"]),
      rivals: pick(rivals, WITS),
    };
  });
}

async function playAll(cards: readonly Card[]): Promise<MatchRecord[]> {
  const crew = Math.min(availableParallelism(), cards.length);
  const parts = await Promise.all(
    Array.from({ length: crew }, async (_, at) => {
      const worker = new Worker(new URL(import.meta.url), {
        workerData: cards.filter((_card, index) => index % crew === at),
      });
      return await new Promise<MatchRecord[]>((resolve, reject) => {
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
      deals: { type: "string", default: "keen" },
      count: { type: "string", default: "160" },
      from: { type: "string", default: "1000" },
      blind: { type: "boolean", default: false },
      part: { type: "string", default: "0/1" },
      out: { type: "string" },
    },
  });
  const [part = 0, parts = 1] = values.part.split("/").map(Number);
  const { count, from, blind } = values;
  const deals = dealsIn(values.deals, { count: Number(count), from: Number(from), blind });
  const cards = deals.flatMap((deal) =>
    cardsOf(deal).filter((_, at) => Math.floor(at / 2) % parts === part),
  );
  const records =
    positionals.length > 0
      ? positionals.flatMap((path) => JSON.parse(readFileSync(path, "utf8")) as MatchRecord[])
      : await playAll(cards);
  if (values.out) {
    mkdirSync(dirname(values.out), { recursive: true });
    writeFileSync(values.out, JSON.stringify(records));
  }
  console.log(reportOf(records));
} else {
  parentPort!.postMessage((workerData as Card[]).map((card) => playOut(card)));
}
