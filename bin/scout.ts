import { availableParallelism } from "node:os";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { scout, SIGHTS } from "#/reel/index.ts";
import type { Match, Sight } from "#/reel/index.ts";
import { CREW, diceOf, HEROES } from "#/rules/index.ts";
import type { HeroId } from "#/rules/index.ts";

type Found = Sight & { match: Match };

function matchOf(seed: number, heroes?: string): Match {
  const cast = heroes
    ? (heroes.split(",") as HeroId[])
    : diceOf(seed * 7919).draw(HEROES, CREW * 2);
  return { seed, heroes: [cast.slice(0, CREW), cast.slice(CREW)], you: 0 };
}

async function searchAll(matches: Match[]): Promise<Found[]> {
  const crew = Math.min(availableParallelism(), matches.length);
  const found = Array.from({ length: crew }, async (_, at) => {
    const share = matches.filter((_match, index) => index % crew === at);
    const worker = new Worker(new URL(import.meta.url), { workerData: share });
    return await new Promise<Found[]>((resolve, reject) => {
      worker.once("message", resolve);
      worker.once("error", reject);
    });
  });
  return (await Promise.all(found)).flat();
}

if (isMainThread) {
  const { values } = parseArgs({
    options: {
      count: { type: "string", default: "40" },
      from: { type: "string", default: "5000" },
      top: { type: "string", default: "5" },
      kinds: { type: "string", default: SIGHTS.join(",") },
      heroes: { type: "string" },
    },
  });
  const seeds = Array.from({ length: Number(values.count) }, (_, at) => Number(values.from) + at);
  const found = await searchAll(seeds.map((seed) => matchOf(seed, values.heroes)));
  for (const kind of SIGHTS.filter((each) => values.kinds.split(",").includes(each))) {
    const best = found.filter((each) => each.kind === kind).toSorted((a, b) => b.score - a.score);
    console.log(`${kind} ${best.length}`);
    for (const { score, tick, x, z, turn, what, match } of best.slice(0, Number(values.top)))
      console.log(
        `  ${score} --seed ${match.seed} --heroes ${match.heroes.flat().join(",")} --ticks ${tick} (${x}, ${z}) 向き ${turn.toFixed(1)} ${what}`,
      );
  }
} else {
  parentPort!.postMessage(
    (workerData as Match[]).flatMap((match) => scout(match).map((sight) => ({ ...sight, match }))),
  );
}
