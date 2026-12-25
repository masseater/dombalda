import { setTimeout as rest } from "node:timers/promises";
import type { WebSocketRoute } from "playwright-core";
import { codeOf } from "#/friends/index.ts";
import { late } from "./late.ts";
import type { Seat } from "./seat.ts";
import type { Stand } from "./stand.ts";

const ROUNDS = 8;

export async function alone(stand: Stand): Promise<void> {
  const player = await stand.seat("1人");
  await player.go();
  await player.sees(".front", 40);
  await player.press("なべ合戦");
  await player.sees(".gather", 20);
  await player.press("この具で行く");
  await player.sees(".match", 20);
  await stand.ticking(player);
  const before = (await player.kept())!;
  const again = async () => {
    await player.reload();
    await player.sees(".survey", 40);
  };
  await stand.timed("読み直して「ひと休み」に戻る", again());
  const stopped = (await player.kept())!;
  await rest(2500);
  const still = (await player.kept())!;
  stand.log("読み直す前、戻ったとき、2.5秒待った後の区切り", before.tick, stopped.tick, still.tick);
  if (still.tick > stopped.tick || stopped.tick < before.tick) throw new Error("同じ場面ではない");
  await player.press("続ける");
  await stand.ticking(player);
}

async function invited(stand: Stand, host: Seat): Promise<string> {
  await host.go();
  await host.sees(".front", 40);
  await host.press("なべ合戦");
  await host.sees(".gather", 20);
  await host.press("友だちを呼ぶ");
  await host.sees('[data-state="open"] .ticket-code', 20);
  const code = await host.says(".ticket-code");
  stand.log("合言葉", code);
  return code;
}

export async function again(stand: Stand): Promise<void> {
  const [host, friend] = [await stand.seat("主"), await stand.seat("友だち1")];
  const code = await invited(stand, host);
  await friend.go();
  await friend.sees(".front", 40);
  for (let round = 1; round <= ROUNDS; round++) {
    await friend.write(".code", code);
    await friend.press("入る");
    const heard = await stand.timed(`${round}回目に入る`, friend.refusal(90, ".gather"));
    if (heard) throw new Error(`${round}回目に「${heard}」`);
    await rest(700);
    await friend.press("戻る");
    await friend.sees(".front", 20);
    await rest(700);
  }
}

export async function start(stand: Stand): Promise<void> {
  const [host, friend] = [await stand.seat("主"), await stand.seat("友だち1")];
  const code = await invited(stand, host);
  await friend.go(code);
  await stand.timed("友だちが集まりの画面に着く", friend.sees(".gather", 40));
  for (const player of [host, friend]) await player.press("この具で行く");
  await Promise.all([host.sees(".match", 10), friend.sees(".match", 10)]);
  await stand.ticking(host, friend);
  const [mine, theirs] = await Promise.all([host.kept(), friend.kept()]);
  const lead = Math.abs(mine!.tick - theirs!.tick);
  stand.log("同時に始まる。区切りの差", lead, "席", mine!.linked.join());
  const third = await stand.seat("友だち2");
  await third.go(code);
  await stand.timed("途中から入って試合が見える", third.sees(".match", 40));
  await stand.marks(third);
  await stand.ticking(host, friend, third);
}

export async function finale(stand: Stand, left: number): Promise<void> {
  const code = codeOf();
  const host = await stand.seat("主", { kept: await late(code, "主", left) });
  await host.go();
  await stand.timed("主が、しまってあった試合の続きに戻る", host.sees(".match", 40));
  const [friend, other] = [await stand.seat("友だち1"), await stand.seat("友だち2")];
  await Promise.all([friend.go(code), other.go(code)]);
  const both = [friend.sees(".match", 40), other.sees(".match", 40)];
  await stand.timed("途中から入って試合が見える", Promise.all(both));
  await stand.ticking(host, friend, other);
  const again = async () => {
    await friend.reload();
    await friend.sees(".match", 40);
  };
  await stand.timed("友だちが読み直して席へ戻る", again());
  await stand.marks(friend);
  await stand.ticking(host, friend, other);
  const heirs = [friend, other].map((each) =>
    each.until("引き継がない", 30, (save) => save.host !== 0),
  );
  await host.leave();
  await stand.timed("主がページを閉じて、友だちの1人が続きを受け持つ", Promise.race(heirs));
  await stand.ticking(friend, other);
  const receipts = [friend.sees(".receipt", 150), other.sees(".receipt", 150)];
  await stand.timed("決着", Promise.all(receipts));
  const results = await Promise.all(
    [friend, other].map((each) => each.until("終わらない", 10, ({ stage }) => stage === "over")),
  );
  const kinds = new Set(results.map(({ result }) => result));
  stand.log("結果の種類", kinds.size, ...kinds);
  if (kinds.size > 1) throw new Error("友だちどうしで結果が違う");
}

function silent(socket: WebSocketRoute): void {
  void socket.close();
}

export async function refused(stand: Stand): Promise<void> {
  const code = codeOf();
  const cut = ["--force-webrtc-ip-handling-policy=disable_non_proxied_udp"];
  const host = await stand.seat("主", { kept: await late(code, "主", 300) });
  await host.go();
  await host.sees(".match", 40);
  const doors = [
    { word: "AAAAC", wish: {}, answer: "合言葉が違う" },
    { word: codeOf(), wish: {}, answer: "この合言葉の鍋はない" },
    { word: code, wish: { call: silent }, answer: "呼び出しの回線につながらない" },
    { word: code, wish: { flags: cut }, answer: "この回線では鍋に届かない" },
  ];
  for (const { word, wish, answer } of doors) {
    const visitor = await stand.seat(answer, wish);
    await visitor.go(word);
    const heard = await stand.timed(answer, visitor.refusal(90));
    if (!heard?.startsWith(answer)) throw new Error(`${answer} のはずが「${heard}」`);
    await visitor.close();
  }
}
