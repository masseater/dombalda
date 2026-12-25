import { parseArgs } from "node:util";
import { Brain } from "#/brains/index.ts";
import { OPCODE } from "#/net/index.ts";
import type { Ear, Link, Parcel, RoomCard } from "#/net/index.ts";
import { Guest, Session } from "#/play/index.ts";
import type { Scene } from "#/play/index.ts";
import { diceOf, idle } from "#/rules/index.ts";
import { Table } from "#/table/index.ts";

const { values } = parseArgs({
  options: {
    count: { type: "string", default: "3" },
    secs: { type: "string", default: "700" },
    lag: { type: "string", default: "80" },
    jitter: { type: "string", default: "25" },
    loss: { type: "string", default: "3" },
    seed: { type: "string", default: "7" },
    stall: { type: "string", default: "30:200" },
    cut: { type: "string", default: "50:5000" },
    reload: { type: "string", default: "80:1200" },
    fps: { type: "string", default: "60" },
  },
});

const FRAME = 1000 / Number(values.fps);
const WRAP = 28 + 13 + 24 + 28;
const lag = Number(values.lag);
const jitter = Number(values.jitter);
const loss = Number(values.loss) / 100;
const dice = diceOf(Number(values.seed));

function timed(text: string): { at: number; lasts: number } {
  const [at = 0, lasts = 0] = text.split(":").map(Number);
  return { at: at * 1000, lasts };
}

const stall = timed(values.stall);
const cut = timed(values.cut);
const reload = timed(values.reload);
let clock = 0;
const table = new Table({ seed: Number(values.seed), temper: "keen" }, () => clock);

class Wire {
  bytes = 0;
  open = true;
  #flying: { due: number; parcel: Parcel }[] = [];
  #sure = 0;
  readonly #hear: (parcel: Parcel) => void;

  constructor(hear: (parcel: Parcel) => void) {
    this.#hear = hear;
  }

  get link(): Link {
    return {
      send: (parcel) => {
        const again = dice.next() < loss ? lag * 2 + 100 : 0;
        this.#sure = Math.max(this.#sure, clock + lag + dice.next() * jitter + again);
        this.#push(parcel, this.#sure);
      },
      toss: (parcel) => {
        if (dice.next() >= loss) this.#push(parcel, clock + lag + dice.next() * jitter);
        else this.bytes += parcel.length + WRAP;
      },
      close: () => {
        this.open = false;
      },
    };
  }

  #push(parcel: Parcel, due: number): void {
    this.bytes += parcel.length + WRAP;
    this.#flying.push({ due, parcel });
  }

  pass(until: number): void {
    if (!this.open) return;
    const due = this.#flying.filter((sent) => sent.due <= until).sort((a, b) => a.due - b.due);
    this.#flying = this.#flying.filter((sent) => sent.due > until);
    for (const { parcel } of due) this.#hear(parcel);
  }
}

class Friend {
  readonly gaps: number[] = [];
  readonly slips: number[] = [];
  readonly #token: string;
  readonly #at: number;
  #guest!: Guest;
  #down!: Wire;
  #up!: Wire;
  #ear!: Ear;
  #session: Session | undefined;
  #scene: Scene | undefined;
  #card: RoomCard | undefined;
  #drawn = 0;
  #joined = 0;
  back = 0;
  down = 0;
  up = 0;

  constructor(at: number) {
    this.#at = at;
    this.#token = "guest" + at.toString();
    this.open();
  }

  open(): void {
    const brain = new Brain("keen", 77 + this.#at);
    const guest = new Guest(() => clock);
    this.#session = undefined;
    this.#scene = undefined;
    guest.onRoom((card) => {
      this.#card = card;
      if (card.stage === "gather" && !card.seats[card.you]!.ready) guest.ask({ kind: "ready" });
      if (card.stage !== "play") return;
      this.#session ??= new Session(guest, card, () => {
        const scene = this.#scene;
        return scene?.me && scene.flow.phase !== "ready" ? brain.decide(scene, scene.me) : idle();
      });
    });
    this.#guest = guest;
    this.join();
  }

  join(): void {
    const down = new Wire((parcel) => {
      this.#guest.hear(parcel);
      if (this.#joined > 0 && parcel[0] === OPCODE.frame) {
        this.back = clock - this.#joined;
        this.#joined = 0;
        this.#drawn = 0;
      }
    });
    this.#joined = clock;
    const ear = table.sit(this.#token, down.link);
    const up = new Wire(ear.hear);
    this.#guest.join(up.link);
    this.#down = down;
    this.#up = up;
    this.#ear = ear;
  }

  lose(): void {
    this.down += this.#down.bytes;
    this.up += this.#up.bytes;
    this.#down.open = false;
    this.#up.open = false;
    this.#guest.lose();
    this.#ear.leave();
  }

  frame(heard: boolean): void {
    if (heard) this.#up.pass(clock);
    this.#down.pass(clock);
    const next = this.#session?.frame(clock);
    if (!next || next.tick === this.#scene?.tick) return;
    if (this.#drawn > 0) this.gaps.push(clock - this.#drawn);
    this.#drawn = clock;
    this.#scene = next;
    this.slips.push(this.#session!.lag.slip);
  }

  get lag() {
    return this.#session?.lag;
  }

  get over(): boolean {
    return this.#card?.stage === "over" && this.#scene?.flow.phase === "over";
  }

  get result(): string {
    const { flow, heroes, posts } = this.#scene!;
    const { bill } = this.#card!;
    const fates = heroes.map(({ hp, price, kills, deaths, level }) => [
      Math.round(hp),
      price,
      kills,
      deaths,
      level,
    ]);
    return JSON.stringify([flow, fates, posts.map((post) => [post.side, post.hp]), bill]);
  }

  traffic(secs: number): string {
    const kilos = (bytes: number) => (bytes / secs / 1000).toFixed(1);
    return `下り ${kilos(this.down + this.#down.bytes)}KB/秒 上り ${kilos(this.up + this.#up.bytes)}KB/秒`;
  }
}

function worst(list: number[], share: number): number {
  return list.toSorted((a, b) => a - b)[Math.floor((list.length - 1) * share)] ?? 0;
}

const friends = Array.from({ length: Number(values.count) }, (_, at) => new Friend(at));
const [first, second] = friends;

function between(before: number, moment: number): boolean {
  return moment > 0 && before < moment && clock >= moment;
}

while (clock < Number(values.secs) * 1000 && !friends.every((friend) => friend.over)) {
  const before = clock;
  clock += FRAME;
  if (between(before, cut.at)) first?.lose();
  if (between(before, cut.at + cut.lasts)) first?.join();
  if (between(before, reload.at)) second?.lose();
  if (between(before, reload.at + reload.lasts)) second?.open();
  const stalled = stall.at > 0 && clock >= stall.at && clock < stall.at + stall.lasts;
  for (const friend of friends) friend.frame(!stalled);
  if (!stalled) table.beat(clock);
}

for (const [at, friend] of friends.entries()) {
  const facts = [
    `往復 ${friend.lag?.ping.toFixed(0)}ms`,
    `表示の遅れ ${friend.lag?.delay.toFixed(0)}ms`,
    `ずれ 99% ${worst(friend.slips, 0.99).toFixed(2)} 最大 ${worst(friend.slips, 1).toFixed(2)}`,
    `描く間隔 99% ${worst(friend.gaps, 0.99).toFixed(0)}ms 最長 ${worst(friend.gaps, 1).toFixed(0)}ms`,
    friend.traffic(clock / 1000),
    friend.back > 0 ? `つないでから絵が届くまで ${friend.back.toFixed(0)}ms` : "",
  ];
  console.log(`客${at} ${facts.join(" ")}`);
}
const results = new Set(friends.map((friend) => friend.result));
console.log(
  `${(clock / 1000).toFixed(0)}秒 決着 ${friends.every((friend) => friend.over)} 結果の種類 ${results.size}`,
);
if (results.size !== 1) process.exitCode = 1;
