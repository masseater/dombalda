import { expect, test } from "vite-plus/test";
import type { Ear, Parcel, RoomCard } from "#/net/index.ts";
import { diceOf, idle, TICKS } from "#/rules/index.ts";
import type { Dice } from "#/rules/index.ts";
import { Table } from "#/table/index.ts";
import { Guest } from "./guest.ts";
import { Session } from "./session.ts";

const STEP = 1000 / TICKS;

function noise(dice: Dice, length: number): Parcel {
  return Uint8Array.from({ length }, () => Math.floor(dice.next() * 256));
}

function broken(dice: Dice, sound: Parcel): Parcel {
  const parcel = sound.slice();
  const way = Math.floor(dice.next() * 6);
  if (way === 0) return noise(dice, Math.floor(dice.next() * 80));
  if (way === 1) return parcel.slice(0, Math.floor(dice.next() * parcel.length));
  if (way === 2) return Uint8Array.of(...parcel, ...noise(dice, 1 + Math.floor(dice.next() * 40)));
  if (way === 3) return Uint8Array.of(parcel[0]!, ...noise(dice, parcel.length));
  if (way === 4) return sound;
  for (let left = 1 + Math.floor(dice.next() * 4); left > 0; left--)
    parcel[Math.floor(dice.next() * parcel.length)]! ^= 1 << Math.floor(dice.next() * 8);
  return parcel;
}

class Player {
  readonly guest: Guest;
  readonly heard: Parcel[] = [];
  readonly said: Parcel[] = [];
  readonly #clock: () => number;
  ear!: Ear;
  card: RoomCard | undefined;
  session: Session | undefined;

  constructor(table: Table, token: string, clock: () => number) {
    this.#clock = clock;
    this.guest = new Guest(clock);
    this.guest.onRoom((card) => {
      this.card = card;
      if (card.stage !== "play") return;
      this.session ??= new Session(this.guest, card, () => ({
        ...idle(),
        moveX: Math.cos(clock() / 900),
        moveZ: Math.sin(clock() / 900),
        keys: Math.floor(clock() / 700) % 2,
      }));
    });
    const hear = (parcel: Parcel) => {
      this.heard.push(parcel);
      this.guest.hear(parcel);
    };
    const ear = table.sit(token, { send: hear, toss: hear, close: () => {} });
    const say = (parcel: Parcel) => {
      this.said.push(parcel);
      ear.hear(parcel);
    };
    this.ear = ear;
    this.guest.join({ send: say, toss: say, close: ear.leave });
    this.guest.ask({ kind: "ready" });
  }

  frame() {
    return this.session?.frame(this.#clock());
  }
}

function served(tokens: string[]) {
  let clock = 0;
  const table = new Table({ seed: 3, temper: "plain" }, () => clock);
  const players = tokens.map((token) => new Player(table, token, () => clock));
  return {
    players,
    beat: (secs: number, meanwhile: () => void = () => {}) => {
      for (let left = Math.round(secs * TICKS); left > 0; left--) {
        clock += STEP;
        meanwhile();
        table.beat(clock);
        for (const player of players) player.frame();
      }
    },
  };
}

test("壊れた荷物と連打を1席から大量に投げられても、ほかの友だちの試合は同じ速さで進む", () => {
  const { players, beat } = served(["a", "b"]);
  const [friend, rogue] = players as [Player, Player];
  const dice = diceOf(41);
  beat(5);
  const { tick } = friend.frame()!;
  const said = [...rogue.said];
  const large = noise(dice, 200_000);
  let thrown = 0;
  beat(20, () => {
    for (let left = 60; left > 0; left--, thrown++) rogue.ear.hear(broken(dice, dice.pick(said)));
    rogue.ear.hear(large);
  });
  expect(thrown).toBeGreaterThan(30_000);
  expect(friend.frame()!.tick - tick).toBeCloseTo(20 * TICKS, 0);
  expect(friend.card!.seats[friend.card!.you]!.human).toBe(true);
  beat(3);
  const { x, z } = rogue.frame()!.me!;
  beat(1);
  const { me } = rogue.frame()!;
  expect(Math.hypot(me!.x - x, me!.z - z)).toBeGreaterThan(10);
});

test("主から壊れた荷物が大量に届いても画面は落ちず、止むと主と同じ場面に戻る", () => {
  const { players, beat } = served(["a", "b"]);
  const [friend, victim] = players as [Player, Player];
  const dice = diceOf(43);
  beat(8);
  const heard = [...victim.heard];
  beat(12, () => {
    for (let left = 40; left > 0; left--) victim.guest.hear(broken(dice, dice.pick(heard)));
    victim.guest.hear(noise(dice, 100_000));
  });
  friend.guest.ask({ kind: "name", name: "二号車" });
  beat(8);
  const [right, seen] = [friend.frame()!, victim.frame()!];
  expect(seen.tick).toBeCloseTo(right.tick, 0);
  expect(seen.now.posts).toEqual(right.now.posts);
  expect(seen.now.heroes.map(({ mass }) => mass)).toEqual(right.now.heroes.map(({ mass }) => mass));
  expect(victim.card).toEqual({ ...friend.card, you: victim.card!.you });
});
