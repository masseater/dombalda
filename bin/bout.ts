import { availableParallelism } from "node:os";
import { parseArgs } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { playOut } from "#/ledger/index.ts";
import type { Card, MatchRecord } from "#/ledger/index.ts";
import { AKA, CREW, diceOf, HEROES, SIDES } from "#/rules/index.ts";

function cardsOf(count: number, from: number, mixed: boolean): Card[] {
  return Array.from({ length: count }, (_, at) => {
    const dice = diceOf(from + Math.floor(at / 2) * 7919);
    const teams = [dice.draw(HEROES, CREW), dice.draw(HEROES, CREW)];
    if (at % 2 === 1) teams.reverse();
    const temper = (side: number) => (mixed && (at >> 1) % 2 === side ? "easy" : "keen");
    return {
      seed: from + at,
      seats: SIDES.flatMap((side) =>
        teams[side]!.map((hero) => ({ side, hero, temper: temper(side) }) as const),
      ),
    };
  });
}

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);
const pct = (share: number) => `${(share * 100).toFixed(1)}%`;

function report(records: MatchRecord[], secs: number): void {
  const total = records.length;
  const rate = (test: (record: MatchRecord) => boolean) => pct(records.filter(test).length / total);
  const average = (value: (record: MatchRecord) => number, digits: number) =>
    mean(records.map(value)).toFixed(digits);
  const lengths = records.map((each) => each.secs).sort((a, b) => a - b);
  const at = (share: number) => lengths[Math.floor(total * share)]!.toFixed(0);
  const stages = ["raw", "warm", "prime", "over"] as const;
  const cooked = stages.map((stage) => records.reduce((sum, each) => sum + each.cooked[stage], 0));
  const all = cooked.reduce((a, b) => a + b, 0);
  const [raw, warm, prime, over] = cooked.map((value) => pct(value / all));
  const felled = records.filter((each) => each.firstFall >= 0).map((each) => each.firstFall);
  console.log(`試合 ${total} 計算 ${secs.toFixed(1)}s`);
  console.log(
    `紅 ${rate((r) => r.winner === "aka")} 白 ${rate((r) => r.winner === "shiro")} 分 ${rate((r) => r.winner === "draw")}`,
  );
  console.log(
    `長さ 平均 ${mean(lengths).toFixed(0)}s 10% ${at(0.1)} 中央 ${at(0.5)} 90% ${at(0.9)} 時間切れ ${rate((r) => r.timeUp)}`,
  );
  console.log(
    `撃破 ${average((r) => r.kills[0] + r.kills[1], 1)} 初撃破 ${mean(felled).toFixed(0)}s 必殺 ${average((r) => r.ults, 1)} 箸 ${average((r) => r.picks, 2)} 袋 ${average((r) => r.posts, 2)} なると ${average((r) => r.flips, 1)} おたま ${average((r) => r.ladles, 2)}`,
  );
  console.log(
    `逆転（中間で負けて勝つ） ${rate((r) => r.turned)} 優勢の入れ替わり ${average((r) => r.swings, 2)}`,
  );
  console.log(`煮え 生 ${raw} 煮え ${warm} 食べごろ ${prime} 煮えすぎ ${over}`);
  const uneven = records.filter((r) => new Set(r.heroes.map((each) => each.temper)).size > 1);
  if (uneven.length > 0) {
    const won = uneven.filter(
      (r) => r.winner === (r.heroes[0]!.temper === "keen" ? "aka" : "shiro"),
    ).length;
    console.log(`強い側の勝ち ${pct(won / uneven.length)}`);
  }
  for (const hero of HEROES) {
    const seats = records.flatMap((r) =>
      r.heroes
        .filter((each) => each.hero === hero)
        .map((each) => ({
          ...each,
          won:
            r.winner === "draw" ? 0.5 : r.winner === (each.side === AKA ? "aka" : "shiro") ? 1 : 0,
        })),
    );
    if (seats.length === 0) continue;
    const of = (value: (seat: (typeof seats)[number]) => number, digits: number) =>
      mean(seats.map(value)).toFixed(digits);
    const facts = [
      `勝率 ${pct(mean(seats.map((seat) => seat.won)))} (${seats.length})`,
      `撃破 ${of((seat) => seat.kills, 2)}`,
      `倒れ ${of((seat) => seat.deaths, 2)}`,
      `与ダメ ${of((seat) => seat.dealt, 0)}`,
      `回復 ${of((seat) => seat.healed, 0)}`,
      `対袋 ${of((seat) => seat.toPosts, 0)}`,
      `Lv ${of((seat) => seat.level, 1)}`,
    ];
    console.log(`${hero.padEnd(9)} ${facts.join(" ")}`);
  }
}

async function playAll(cards: Card[]): Promise<MatchRecord[]> {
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
  const { values } = parseArgs({
    options: {
      count: { type: "string", default: "80" },
      from: { type: "string", default: "1000" },
      mixed: { type: "boolean", default: false },
    },
  });
  const began = performance.now();
  const records = await playAll(cardsOf(Number(values.count), Number(values.from), values.mixed));
  report(records, (performance.now() - began) / 1000);
} else {
  parentPort!.postMessage((workerData as Card[]).map((card) => playOut(card)));
}
