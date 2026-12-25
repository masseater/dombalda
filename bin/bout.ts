import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { playOut } from "#/ledger/index.ts";
import type { Card, MatchRecord } from "#/ledger/index.ts";
import { HEROES } from "#/rules/index.ts";

function cardsOf(count: number, mixed: boolean): Card[] {
  const cards: Card[] = [];
  const pairs = HEROES.flatMap((a) => HEROES.map((b) => [a, b] as const));
  for (let at = 0; at < count; at++) {
    const [a, b] = pairs[Math.floor(at / 2) % pairs.length]!;
    cards.push({
      arena: "straight",
      seed: 1000 + at,
      seats: [
        { side: 0, hero: a, temper: mixed && at % 2 === 0 ? "easy" : "keen" },
        { side: 1, hero: b, temper: mixed && at % 2 === 1 ? "easy" : "keen" },
      ],
    });
  }
  return cards;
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
    `撃破 ${average((r) => r.kills[0] + r.kills[1], 1)} 初撃破 ${mean(felled).toFixed(0)}s 必殺 ${average((r) => r.ults, 1)} 箸 ${average((r) => r.picks, 2)} 袋 ${average((r) => r.posts, 2)}`,
  );
  console.log(
    `逆転（中間で負けて勝つ） ${rate((r) => r.turned)} 優勢の入れ替わり ${average((r) => r.swings, 2)}`,
  );
  console.log(`煮え 生 ${raw} 煮え ${warm} 食べごろ ${prime} 煮えすぎ ${over}`);
  for (const a of HEROES)
    for (const b of HEROES) {
      const met = records.filter((r) => r.heroes[0]!.hero === a && r.heroes[1]!.hero === b);
      if (met.length === 0) continue;
      const won = met.filter((r) => r.winner === "aka").length / met.length;
      console.log(`${a}(紅) 対 ${b}(白) ${met.length} 試合 紅の勝ち ${pct(won)}`);
    }
  const mixed = records.filter((r) => r.heroes[0]!.temper !== r.heroes[1]!.temper);
  if (mixed.length > 0) {
    const won = mixed.filter(
      (r) => r.winner === (r.heroes[0]!.temper === "keen" ? "aka" : "shiro"),
    ).length;
    console.log(`強い側の勝ち ${pct(won / mixed.length)}`);
  }
  for (const hero of HEROES) {
    const seats = records.flatMap((r) => r.heroes.filter((each) => each.hero === hero));
    if (seats.length === 0) continue;
    const of = (value: (seat: MatchRecord["heroes"][number]) => number, digits: number) =>
      mean(seats.map(value)).toFixed(digits);
    console.log(
      `${hero} 撃破 ${of((s) => s.kills, 2)} 倒れ ${of((s) => s.deaths, 2)} 与ダメ ${of((s) => s.dealt, 0)} 対袋 ${of((s) => s.toPosts, 0)} Lv ${of((s) => s.level, 1)}`,
    );
  }
}

if (isMainThread) {
  const cards = cardsOf(Number(process.argv[2] ?? 80), process.argv.includes("--mixed"));
  const crew = availableParallelism();
  const began = performance.now();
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
  report(parts.flat(), (performance.now() - began) / 1000);
} else {
  parentPort!.postMessage((workerData as Card[]).map((card) => playOut(card)));
}
