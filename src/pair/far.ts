import { createHash } from "node:crypto";
import { setTimeout as rest } from "node:timers/promises";
import { codeOf } from "#/friends/index.ts";
import { TICKS } from "#/rules/index.ts";
import type { Browser } from "./booth.ts";
import { late } from "./late.ts";
import type { Seat } from "./seat.ts";
import type { Stand } from "./stand.ts";

const LEFT = 200;
const RELOAD = 15 * TICKS;
const LEAVE = 65 * TICKS;
const AWAY = 12_000;
const TRIES = 20;
const SAMPLE = 10_000;

function agreed(word: string): string {
  return codeOf(createHash("sha256").update(word).digest().subarray(0, 4));
}

function at(sorted: readonly number[], share: number): number {
  return Math.round(sorted[Math.floor((sorted.length - 1) * share)] ?? 0);
}

async function measure(stand: Stand, seat: Seat): Promise<void> {
  await stand.marks(seat);
  const before = await seat.wires();
  await rest(SAMPLE);
  const after = await seat.wires();
  for (const [index, wire] of after.entries()) {
    const first = before[index] ?? { got: 0, sent: 0, at: 0 };
    const secs = (wire.at - first.at) / 1000;
    const rate = (bytes: number) => (bytes / 1024 / secs).toFixed(1) + "KB/秒";
    stand.log(
      "道筋",
      wire.ways,
      "往復",
      Math.round(wire.round) + "ms、受ける",
      rate(wire.got - first.got) + "、送る",
      rate(wire.sent - first.sent),
    );
  }
  const from = before[0]?.at ?? 0;
  const late = ((await seat.wiring())?.arrivals ?? []).filter((each) => each > from);
  const gaps = late.slice(1).map((each, index) => each - late[index]!);
  const sorted = gaps.toSorted((a, b) => a - b);
  stand.log("届く間隔 ms 中央", at(sorted, 0.5), "99%", at(sorted, 0.99), "最大", at(sorted, 1));
}

async function finish(stand: Stand, seat: Seat): Promise<void> {
  await seat.sees(".receipt", LEFT + 60);
  const { result, tick } = await seat.until("終わらない", 10, ({ stage }) => stage === "over");
  stand.log("決着", tick, result);
}

export async function lead(stand: Stand, word: string): Promise<void> {
  const code = agreed(word);
  const host = await stand.seat("主", { kept: await late(code, "主", LEFT) });
  await host.go();
  await host.sees(".match", 60);
  const { tick: first } = (await host.kept())!;
  stand.log("友だちを待つ", new Date().toISOString());
  await host.until("友だちが来ない", 900, ({ linked }) => linked.includes(1));
  stand.log("友だちが来た");
  await measure(stand, host);
  await host.until("時間が来ない", 200, ({ tick }) => tick > first + LEAVE);
  await host.until("友だちが戻らない", 60, ({ linked }) => linked.includes(1));
  const kept = await host.record();
  stand.log("主のページを閉じる", new Date().toISOString());
  await host.leave();
  await rest(AWAY);
  await host.close();
  const back = await stand.seat("主", { kept });
  await back.go();
  await stand.timed("主が開き直して、友だちが続けていた試合に戻る", back.sees(".match", 60));
  const save = await back.until("戻らない", 20, (each) => each.host === 1);
  stand.log("いまの主の席", save.host, "座っている席", save.linked.join());
  await finish(stand, back);
}

async function knock(stand: Stand, friend: Seat, code: string): Promise<void> {
  for (let left = TRIES; left > 0; left--) {
    await friend.go(code);
    const heard = await friend.refusal(90);
    if (!heard) return;
    stand.log("断りの言葉", heard);
    await friend.leave();
  }
  throw new Error("つながらなかった");
}

export async function follow(stand: Stand, word: string, on: Browser): Promise<void> {
  const code = agreed(word);
  const friend = await stand.seat("友だち1", { on });
  await stand.timed("主を探し始めてから試合が見えるまで（待ちを含む）", knock(stand, friend, code));
  await friend.until("試合の続きが届かない", 20, ({ linked }) => linked.includes(1));
  await measure(stand, friend);
  const { tick: first } = (await friend.kept())!;
  await friend.until("時間が来ない", 60, ({ tick }) => tick > first + RELOAD);
  const again = async () => {
    await friend.reload();
    await friend.sees(".match", 60);
  };
  await stand.timed("読み直して試合に戻る", again());
  await stand.ticking(friend);
  await measure(stand, friend);
  await friend.until("引き継がない", 200, ({ host }) => host === 1);
  stand.log("続きを受け持った", new Date().toISOString());
  await friend.until("主が戻らない", 60, ({ linked }) => linked.includes(0));
  stand.log("元の主が戻った", new Date().toISOString());
  await finish(stand, friend);
}
