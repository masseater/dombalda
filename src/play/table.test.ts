import { expect, test } from "vite-plus/test";
import type { Gone, Parcel, RoomCard } from "#/net/index.ts";
import { AKA, CREW, idle, SHIRO, TICKS } from "#/rules/index.ts";
import type { Snapshot } from "#/rules/index.ts";
import { Table } from "#/table/index.ts";
import { Guest } from "./guest.ts";

const STEP = 1000 / TICKS;

function served() {
  const table = new Table({ seed: 5, temper: "plain" });
  let clock = 0;
  return {
    beat: (secs: number) => {
      for (let left = Math.round(secs * TICKS); left > 0; left--) {
        clock += STEP;
        table.beat(clock);
      }
    },
    sit: (token: string) => {
      const guest = new Guest(() => clock);
      const seen: { card?: RoomCard; world?: Snapshot; seq?: number; gone?: Gone } = {};
      guest.onRoom((card) => (seen.card = card));
      guest.onFrame(({ sheet, seat }) => {
        seen.world = sheet.snapshot();
        seen.seq = sheet.seq(seat);
      });
      guest.onGone((why) => (seen.gone = why));
      const hear = (parcel: Parcel) => {
        guest.hear(parcel);
      };
      const ear = table.sit(token, { send: hear, toss: hear, close: () => {} });
      guest.join({
        send: ear.hear,
        toss: ear.hear,
        close: () => {
          ear.leave();
        },
      });
      return { guest, seen };
    },
  };
}

test("友だちは同じ組に座り、全員が決めると始まって、残りの席はCPUが動かす", () => {
  const { beat, sit } = served();
  const host = sit("a");
  const friend = sit("b");
  host.guest.ask({ kind: "ready" });
  beat(1);
  expect(host.seen.card!.stage).toBe("gather");
  friend.guest.ask({ kind: "ready" });
  beat(1);
  const born = host.seen.world!.heroes.slice(CREW);
  beat(11);
  const { card, world } = host.seen;
  expect(card!.stage).toBe("play");
  expect(card!.seats.filter((seat) => seat.human).map((seat) => seat.side)).toEqual([AKA, AKA]);
  const rivals = world!.heroes.slice(CREW);
  expect(rivals.every((hero) => hero.side === SHIRO)).toBe(true);
  const gone = rivals.map((hero, at) => Math.hypot(hero.x - born[at]!.x, hero.z - born[at]!.z));
  expect(Math.min(...gone)).toBeGreaterThan(5);
});

test("席が埋まった鍋は、4人目を断る", () => {
  const { sit } = served();
  for (let at = 0; at < CREW; at++) sit("guest" + at.toString());
  expect(sit("late").seen.gone).toBe("full");
});

test("切れた客の具はCPUが引き継ぎ、同じ札で戻ると続きを動かせる", () => {
  const { beat, sit } = served();
  const host = sit("a");
  const friend = sit("b");
  host.guest.ask({ kind: "ready" });
  friend.guest.ask({ kind: "ready" });
  beat(5);
  const at = friend.seen.card!.you;
  const spot = () => host.seen.world!.heroes[at]!;
  friend.guest.close();
  expect(host.seen.card!.seats[at]!.linked).toBe(false);
  const { x, z } = spot();
  beat(10);
  expect(Math.hypot(spot().x - x, spot().z - z)).toBeGreaterThan(6);
  const again = sit("b");
  beat(0.1);
  expect(again.seen.card!.you).toBe(at);
  expect(again.seen.world!.tick).toBe(host.seen.world!.tick);
  const from = again.seen.world!.heroes[at]!;
  const away = Math.atan2(-from.z, -from.x);
  const push = { moveX: Math.cos(away), moveZ: Math.sin(away) };
  for (let seq = again.seen.seq! + 1, turn = 0; turn < TICKS; turn++) {
    again.guest.send({ ...idle(seq + turn), ...push });
    beat(1 / TICKS);
  }
  const { x: toX, z: toZ } = again.seen.world!.heroes[at]!;
  const along = (toX - from.x) * push.moveX + (toZ - from.z) * push.moveZ;
  expect(along).toBeGreaterThan(2);
});

test("終わったあとに「もう一杯」で、同じ具のまま集まり直して次を始められる", () => {
  const { beat, sit } = served();
  const host = sit("a");
  host.guest.ask({ kind: "ready" });
  beat(640);
  expect(host.seen.card!.stage).toBe("over");
  expect(host.seen.card!.bill).toHaveLength(CREW * 2);
  expect(host.seen.card!.bill.slice(1).every((tally) => tally.painted > 0)).toBe(true);
  const { hero } = host.seen.card!.seats[0]!;
  host.guest.ask({ kind: "again" });
  expect(host.seen.card!.stage).toBe("gather");
  expect(host.seen.card!.seats[0]!.hero).toBe(hero);
  host.guest.ask({ kind: "ready" });
  beat(2);
  expect(host.seen.card!.stage).toBe("play");
});

test("1人のときだけ試合を止められ、友だちが戻ると動き出す", () => {
  const { beat, sit } = served();
  const host = sit("a");
  const friend = sit("b");
  host.guest.ask({ kind: "ready" });
  friend.guest.ask({ kind: "ready" });
  beat(2);
  host.guest.ask({ kind: "hold", on: true });
  expect(host.seen.card!.held).toBe(false);
  friend.guest.close();
  host.guest.ask({ kind: "hold", on: true });
  expect(host.seen.card!.held).toBe(true);
  const { tick } = host.seen.world!;
  beat(5);
  expect(host.seen.world!.tick).toBe(tick);
  sit("b");
  expect(host.seen.card!.held).toBe(false);
  beat(1);
  expect(host.seen.world!.tick).toBe(tick + TICKS);
});
