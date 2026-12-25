import { HEROES, POT, rival, SPICES } from "#/rules/index.ts";
import type { Side } from "#/rules/index.ts";
import type { MatchRecord, SeatRecord } from "./match.ts";
import { CAUSES } from "./muster.ts";

const mean = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
const pct = (share: number, digits = 1) => `${(share * 100).toFixed(digits)}%`;

function within(value: number, low: number, high: number): string {
  return value >= low && value <= high ? "✓" : "✗";
}

function table(rows: readonly (readonly string[])[]): string[] {
  const wide = (text: string) =>
    Array.from(text).reduce((sum, letter) => sum + (letter.charCodeAt(0) > 0x2fff ? 2 : 1), 0);
  const size = rows[0]!.map((_, at) => Math.max(...rows.map((row) => wide(row[at]!))));
  return rows.map((row) =>
    row.map((cell, at) => " ".repeat(size[at]! - wide(cell)) + cell).join(" "),
  );
}

function shapeOf(records: readonly MatchRecord[]): string[] {
  const total = records.length;
  const rate = (test: (record: MatchRecord) => boolean) => records.filter(test).length / total;
  const average = (value: (record: MatchRecord) => number) => mean(records.map(value));
  const lengths = records.map((each) => each.secs).sort((a, b) => a - b);
  const at = (share: number) => lengths[Math.floor(total * share)]!;
  const sum = (stage: keyof MatchRecord["cooked"]) =>
    records.reduce((all, each) => all + each.cooked[stage], 0);
  const all = sum("raw") + sum("warm") + sum("prime") + sum("over");
  const red = rate((each) => each.winner === "aka");
  const white = rate((each) => each.winner === "shiro");
  const felled = mean(records.filter((each) => each.firstFall >= 0).map((each) => each.firstFall));
  const turned = rate((each) => each.turned);
  const late = rate((each) => each.timeUp);
  const [raw, prime, over] = [sum("raw") / all, sum("prime") / all, sum("over") / all];
  return [
    `${within(Math.abs(red - white), 0, 0.01)}紅 ${pct(red)} 白 ${pct(white)}（±${pct(Math.sqrt((red * (1 - red)) / total))}） 分 ${pct(1 - red - white)}`,
    `${within(at(0.5), 420, 480)}長さ 10% ${at(0.1)} 中央 ${at(0.5)} 90% ${at(0.9)}秒 ${within(late, 0, 0.15)}時間切れ ${pct(late)} シメまで ${pct(rate((each) => each.shime))}`,
    `${within(turned, 0.2, 0.3)}逆転 ${pct(turned)} 入れ替わり ${average((each) => each.swings).toFixed(2)} ${within(felled, 40, 999)}初撃破 ${felled.toFixed(0)}秒`,
    `${within(raw, 0, 0.35)}生 ${pct(raw)} 煮え ${pct(sum("warm") / all)} ${within(prime, 0.12, 0.15)}食べごろ ${pct(prime)} ${within(over, 0.07, 0.13)}煮すぎ ${pct(over)}`,
    `撃破 ${average((each) => each.kills[0] + each.kills[1]).toFixed(1)} 箸 ${average((each) => each.picks).toFixed(2)} 袋 ${average((each) => each.bags).toFixed(2)} なると ${average((each) => each.flips).toFixed(1)} おたま ${average((each) => each.ladles).toFixed(2)}`,
  ];
}

function musterOf(records: readonly MatchRecord[]): string[] {
  const turnouts = records.map((each) => each.turnout);
  const secs = turnouts.reduce((sum, each) => sum + each.secs, 0);
  const sizes = [0, 1, 2, 3, 4, 5].map((at) =>
    pct(turnouts.reduce((sum, each) => sum + each.crowd[at]!, 0) / secs, 0),
  );
  const melee = turnouts.reduce((sum, each) => sum + each.melee, 0) / secs;
  const brawls = turnouts.map((each) => each.brawls.length).sort((a, b) => a - b);
  const middle = brawls[Math.floor(brawls.length / 2)]!;
  const all = turnouts.flatMap((each) => each.brawls);
  const causes = CAUSES.map(
    (cause) => cause + " " + pct(all.filter((each) => each === cause).length / all.length, 0),
  );
  const long = records.filter((each) => each.shime && each.secs > POT.times.shime + 25);
  const finale = long.filter((each) => each.turnout.finale).length / Math.max(1, long.length);
  const near = (pick: (each: MatchRecord["turnout"]) => number[]) =>
    mean(turnouts.flatMap(pick)).toFixed(1);
  return [
    `${within(melee, 0.15, 0.25)}2対2以上 ${pct(melee)} 固まり1〜6体 ${sizes.join(" ")}`,
    `${within(middle, 3, 99)}総力戦 中央 ${middle} 平均 ${mean(brawls).toFixed(1)}（${causes.join(" ")}） ${within(finale, 0.95, 1)}シメの総力戦 ${pct(finale)} 始まりの周り ${mean(long.map((each) => each.turnout.opening)).toFixed(1)} 3体続けて倒れる ${mean(turnouts.map((each) => each.routs)).toFixed(2)} 周りの具 おたま ${near((each) => each.poured)} 袋 ${near((each) => each.broken)}`,
  ];
}

function crewOf(seats: readonly SeatRecord[]): string[] {
  const rows = HEROES.flatMap((hero) => {
    const own = seats.filter((each) => each.hero === hero);
    if (own.length === 0) return [];
    const sum = (value: (seat: SeatRecord) => number) =>
      own.reduce((all, each) => all + value(each), 0);
    const each = (value: (seat: SeatRecord) => number, digits = 1) =>
      (sum(value) / own.length).toFixed(digits);
    const pace = (value: (seat: SeatRecord) => number, digits = 0) =>
      ((sum(value) / sum((seat) => seat.secs)) * 60).toFixed(digits);
    const won = sum((seat) => seat.won) / own.length;
    return [
      [
        hero,
        within(won, 0.47, 0.53) + pct(won),
        own.length.toString(),
        [
          each((seat) => seat.kills),
          each((seat) => seat.deaths),
          each((seat) => seat.assists),
        ].join("/"),
        each((seat) => seat.level),
        pace((seat) => seat.dealt),
        pace((seat) => seat.taken),
        pace((seat) => seat.healed),
        pace((seat) => seat.toPosts),
        pace((seat) => seat.painted),
        pace((seat) => seat.snared, 1),
        pace((seat) => seat.stewed),
        pace((seat) => seat.primes, 2),
        pace((seat) => seat.ults, 2),
        pace((seat) => seat.landed, 2),
        [each((seat) => seat.hunted, 2), each((seat) => seat.caught, 2)].join("/"),
        (
          sum((seat) => seat.far) /
          Math.max(
            1,
            sum((seat) => seat.hits),
          )
        ).toFixed(1),
      ],
    ];
  });
  const head = "具 勝率 数 倒/敗/助 Lv 与 受 治 袋 染 捕 煮 食 必 山 箸狙/捕 間".split(" ");
  return table([head, ...rows]);
}

const CROWNS = {
  受: "taken",
  治: "healed",
  袋: "toPosts",
  染: "painted",
  捕: "snared",
  煮: "stewed",
  食: "primes",
  箸狙: "hunted",
} as const;

function crownsOf(seats: readonly SeatRecord[]): string {
  const crowns = Object.entries(CROWNS).map(([label, key]) => {
    const [first, second] = HEROES.map((hero) => {
      const own = seats.filter((each) => each.hero === hero);
      const secs = own.reduce((sum, each) => sum + each.secs, 1);
      return { hero, pace: own.reduce((sum, each) => sum + each[key], 0) / secs };
    }).toSorted((a, b) => b.pace - a.pace);
    const margin = second!.pace > 0 ? `${(first!.pace / second!.pace).toFixed(2)}倍` : "だけ";
    return `${label} ${first!.hero}（${margin}）`;
  });
  return "次の具と比べた1位 " + crowns.join(" ");
}

function spicesOf(seats: readonly SeatRecord[]): string {
  const cards = SPICES.filter((spice) => spice !== "none").map((spice) => {
    let gain = 0;
    let count = 0;
    for (let turn = 0; turn < 3; turn++) {
      const took = seats.filter((each) => each.spices[turn] !== undefined);
      const usual = mean(took.map((each) => each.won));
      for (const seat of took) {
        if (seat.spices[turn] !== spice) continue;
        gain += seat.won - usual;
        count += 1;
      }
    }
    const share = gain / Math.max(1, count);
    return `${within(share, -0.03, 0.03)}${spice} ${share >= 0 ? "+" : ""}${pct(share)}(${count})`;
  });
  return "薬味 " + cards.join(" ");
}

function gaitOf(seats: readonly SeatRecord[]): string {
  const secs = seats.reduce((sum, each) => sum + each.secs, 0);
  const share = (value: (seat: SeatRecord) => number) =>
    pct(seats.reduce((sum, each) => sum + value(each), 0) / secs, 2);
  return `動き 引っかかり ${share((each) => each.stuck)} 往復 ${share((each) => each.sway)} 団子 ${share((each) => each.huddle)} 通った広さ ${mean(seats.map((each) => each.cells)).toFixed(0)}升`;
}

function witsOf({ seats }: MatchRecord, side: Side): string {
  return seats
    .filter((each) => each.side === side)
    .map(({ wits }) => wits)
    .join("+");
}

function duelOf(record: MatchRecord): string {
  return `${witsOf(record, record.crew)} 対 ${witsOf(record, rival(record.crew))}`;
}

function headOf(duel: string, records: readonly MatchRecord[]): string {
  const won = mean(records.map(({ crew, seats }) => seats.find((each) => each.side === crew)!.won));
  const error = Math.sqrt((won * (1 - won)) / records.length);
  return `■ ${duel} ${records.length}試合 勝ち ${pct(won)}（±${pct(error)}）`;
}

function chapterOf(duel: string, records: readonly MatchRecord[]): string[] {
  const seats = records.flatMap((record) => record.seats);
  const kinds = [...new Set(seats.map((each) => each.wits))];
  return [
    headOf(duel, records),
    ...shapeOf(records),
    ...musterOf(records),
    gaitOf(seats),
    spicesOf(seats),
    crownsOf(seats),
    ...(kinds.length > 1
      ? kinds.flatMap((wits) => [wits, ...crewOf(seats.filter((each) => each.wits === wits))])
      : crewOf(seats)),
  ];
}

export function reportOf(records: readonly MatchRecord[]): string {
  return [...Map.groupBy(records, duelOf)]
    .flatMap(([duel, each]) => chapterOf(duel, each))
    .join("\n");
}
