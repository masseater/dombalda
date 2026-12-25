import { kitOf } from "#/heroes/index.ts";
import { DAY, HEROES } from "#/rules/index.ts";
import type { HeroId } from "#/rules/index.ts";
import { chance, weighed } from "./odds.ts";
import { FOODS, HOURS, STRIKES } from "./witness.ts";
import type { Game, Life, Strike } from "./witness.ts";

const FAVOURED = 0.58;
const LOST = 0.25;
const NAMES: Record<Strike, string> = {
  attack: "なぐる",
  heavy: "3 発目",
  a: "技 A",
  b: "技 B",
  ult: "大技",
  leap: "跳ぶ",
  eat: "食う",
};

const total = (all: readonly number[]) => all.reduce((sum, each) => sum + each, 0);
const mean = (all: readonly number[]) => total(all) / Math.max(1, all.length);
const share = (all: readonly boolean[]) => mean(all.map(Number));
const at = (all: readonly number[], part: number) =>
  all.toSorted((a, b) => a - b)[Math.min(all.length - 1, Math.floor(all.length * part))] ?? 0;
const pct = (part: number) => `${(part * 100).toFixed(0)}%`;
const f1 = (value: number) => value.toFixed(1);

function flips(odds: readonly number[]): number {
  let lead = 0;
  let turned = 0;
  for (const each of odds) {
    const now = each > FAVOURED ? 1 : each < 1 - FAVOURED ? -1 : lead;
    if (lead !== 0 && now !== lead) turned += 1;
    lead = now;
  }
  return turned;
}

function flowOf(games: readonly Game[]): string[] {
  const readings = games.flatMap(({ edges, winner }) =>
    winner === undefined ? [] : edges.map((edge) => ({ edge, won: winner === 0 })),
  );
  const weights = weighed(readings);
  const odds = games.map(({ edges }) => edges.map((edge) => chance(weights, edge)));
  const back = games.map(({ winner }, n) =>
    odds[n]!.some((each) => (winner === 0 ? each : 1 - each) < LOST && winner !== undefined),
  );
  const firsts = games.flatMap(({ falls: [first], winner }) =>
    first?.post === "pylon" ? [{ secs: first.secs, won: first.side === winner }] : [],
  );
  const secs = games.map((game) => game.secs);
  const [half, short, long] = [0.5, 0.1, 0.9].map((part) => at(secs, part).toFixed(0));
  const fallen = at(
    firsts.map((each) => each.secs),
    0.5,
  );
  const kills = mean(games.map(({ lives }) => total(lives.map((life) => life.kills))));
  const met = total(games.map(({ clinches }) => clinches));
  const long1 = total(games.map(({ clinched }) => clinched)) / Math.max(1, met);
  return [
    `試合 ${games.length} 長さ ${half} 秒（10% ${short}、90% ${long}） 時間切れ ${pct(share(secs.map((each) => each >= DAY.end)))}`,
    `優勢の入れ替わり ${mean(odds.map(flips)).toFixed(2)} 勝率 25% からの逆転 ${pct(share(back))}`,
    `最初の鉄塔 ${fallen.toFixed(0)} 秒 取られた側の勝率 ${pct(share(firsts.map(({ won }) => won)))}`,
    `撃破 ${f1(kills)} だれも戦っていない ${pct(mean(games.map(({ calm }) => calm)))}`,
    `組み合い ${f1(met / games.length)} 回、1 回 ${f1(long1)} 秒`,
    `重み（塔 上限 重さ 人数） ${weights.map(f1).join(" ")}`,
  ];
}

function townOf(games: readonly Game[]): string[] {
  const rows = HOURS.flatMap((hour, n) => {
    const seen = games.filter(({ town }) => town.length > n);
    if (!seen.length) return [];
    const town = mean(seen.map((game) => game.town[n]!));
    const least = mean(seen.map((game) => game.tall[n]![0]));
    const most = mean(seen.map((game) => game.tall[n]![1]));
    const apart = mean(seen.map((game) => game.tall[n]![1] / game.tall[n]![0]));
    return `${hour} 秒 建物 ${pct(town)} 背 ${least.toFixed(0)}〜${most.toFixed(0)} m（比 ${apart.toFixed(2)}）`;
  });
  const eaten = FOODS.map((food) => mean(games.map((game) => game.eaten[food])));
  const all = Math.max(1, total(eaten));
  const [bite, rubble, parts] = eaten.map((each) => pct(each / all));
  return [
    ...rows,
    `食べた重さ ${f1(all / 1000)} 千 t（かじる ${bite} がれき ${rubble} 獣の部品 ${parts}）`,
  ];
}

function versus(games: readonly Game[], one: HeroId, two: HeroId): string {
  const met = games.flatMap(({ lives, winner }) =>
    lives
      .filter(({ hero }) => hero === one)
      .flatMap((own) =>
        lives
          .filter(({ side, hero }) => side !== own.side && hero === two)
          .map(() => own.side === winner),
      ),
  );
  return met.length ? pct(share(met)) : "-";
}

function strikeOf(lives: readonly Life[], strike: Strike, all: number): string {
  const sum = (key: keyof Life["acts"][Strike]) =>
    total(lives.map(({ acts }) => acts[strike][key]));
  const [used, landed] = [sum("used"), sum("landed")];
  const each = `${NAMES[strike]} ${f1(used / Math.max(1, lives.length))}`;
  if (!used || strike === "leap" || strike === "eat") return each;
  const wide = (sum("struck") / Math.max(1, landed)).toFixed(2);
  return `${each}（当 ${pct(landed / used)}×${wide} 害 ${pct(sum("harm") / all)}）`;
}

function beastsOf(games: readonly Game[]): string[] {
  const apart = games.filter(({ deal, winner }) => {
    const [one, two] = deal.crews.map((crew) => crew.toSorted().join());
    return one !== two && winner !== undefined;
  });
  return HEROES.flatMap((hero) => {
    const lives = games.flatMap((game) => game.lives.filter((life) => life.hero === hero));
    const won = apart.flatMap((game) =>
      game.lives.filter((life) => life.hero === hero).map(({ side }) => side === game.winner),
    );
    const against = HEROES.filter((foe) => foe !== hero).map(
      (foe) => `対${kitOf(foe).name} ${versus(apart, hero, foe)}`,
    );
    const harm = total(lives.map(({ acts }) => total(STRIKES.map((strike) => acts[strike].harm))));
    const kills = f1(mean(lives.map((life) => life.kills)));
    const deaths = f1(mean(lives.map((life) => life.deaths)));
    return [
      `${kitOf(hero).name} 勝率 ${won.length ? pct(share(won)) : "-"}（${won.length}） ${against.join(" ")} 倒 ${kills} 死 ${deaths}`,
      `  ${STRIKES.map((strike) => strikeOf(lives, strike, Math.max(1, harm))).join(" ")}`,
    ];
  });
}

function witsOf(games: readonly Game[]): string[] {
  const crewOf = ({ lives }: Game, side: number) =>
    lives
      .filter((life) => life.side === side)
      .map(({ wits }) => wits)
      .join(",");
  const apart = games.filter((game) => crewOf(game, 0) !== crewOf(game, 1));
  const crews = [...new Set(apart.flatMap((game) => [crewOf(game, 0), crewOf(game, 1)]))];
  return crews.map((crew) => {
    const won = apart.flatMap((game) =>
      [0, 1].filter((side) => crewOf(game, side) === crew).map((side) => side === game.winner),
    );
    return `${crew} の勝率 ${pct(share(won))}（${won.length}）`;
  });
}

export function reportOf(games: readonly Game[]): string {
  return [...flowOf(games), ...townOf(games), ...beastsOf(games), ...witsOf(games)].join("\n");
}
