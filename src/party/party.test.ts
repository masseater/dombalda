import { afterEach, expect, test, vi } from "vite-plus/test";
import { codeOf } from "#/friends/index.ts";
import type { Crowd, Meeting, Peer, Sight } from "#/friends/index.ts";
import { claimWith } from "#/net/index.ts";
import type { Gone } from "#/net/index.ts";
import { Kitchen, Session } from "#/play/index.ts";
import type { Scene } from "#/play/index.ts";
import { diceOf, idle, TICKS } from "#/rules/index.ts";
import { Party } from "./party.ts";
import type { Kept, Means } from "./party.ts";

vi.mock(import("#/wire/index.ts"), async (original) => ({
  ...(await original()),
  deflated: async (text) => await Promise.resolve(new TextEncoder().encode(text)),
  inflated: async (bytes) => await Promise.resolve(new TextDecoder().decode(bytes)),
}));

const STEP = 1000 / TICKS;
const LAG = 60;

interface Member {
  readonly id: number;
  readonly meeting: Meeting;
  readonly peers: Map<Member, Peer>;
  here: boolean;
}

class Town {
  now = 0;
  sight: Sight | undefined;
  readonly asleep = new Set<Player>();
  readonly #beats = new Map<() => void, Player>();
  readonly #kitchens = new Map<Kitchen, Player>();
  readonly #rooms = new Map<string, Member[]>();
  readonly #cuts: [number, number][] = [];
  #mail: { due: number; to: number; open: () => void }[] = [];
  #ids = 0;

  #later(to: Member, open: () => void): void {
    this.#mail.push({ due: this.now + LAG, to: to.id, open });
  }

  #opens({ due, to }: { due: number; to: number }): boolean {
    return due <= this.now && ![...this.asleep].some((player) => player.crowd?.id === to);
  }

  cut(one: Player, other: Player): () => void {
    const pair: [number, number] = [one.crowd!.id, other.crowd!.id];
    this.#cuts.push(pair);
    return () => this.#cuts.splice(this.#cuts.indexOf(pair), 1);
  }

  silence(one: Player): void {
    for (const member of [...this.#rooms.values()].flat())
      if (member.id === one.crowd?.id) member.here = false;
  }

  #apart(one: Member, other: Member): boolean {
    return this.#cuts.some((pair) => pair.includes(one.id) && pair.includes(other.id));
  }

  #link(from: Member, to: Member): void {
    const carry = (parcel: Uint8Array<ArrayBuffer>) => {
      if (!from.here || this.#apart(from, to)) return;
      this.#later(to, () => {
        const back = to.peers.get(from);
        if (to.here && back) to.meeting.told(back, parcel);
      });
    };
    const peer = { id: to.id, send: carry, toss: carry };
    from.peers.set(to, peer);
    this.#later(from, () => {
      if (from.here) from.meeting.came(peer);
    });
  }

  meet(code: string, meeting: Meeting): Crowd {
    const room = this.#rooms.get(code) ?? [];
    this.#rooms.set(code, room);
    const me: Member = { id: ++this.#ids, meeting, peers: new Map(), here: true };
    for (const other of room.filter((each) => each.here)) {
      this.#link(me, other);
      this.#link(other, me);
    }
    room.push(me);
    const sight = () => this.sight ?? (me.peers.size > 0 ? "met" : "alone");
    return {
      id: me.id,
      get sight() {
        return sight();
      },
      close: () => {
        me.here = false;
        for (const other of me.peers.keys())
          this.#later(other, () => {
            const peer = other.peers.get(me);
            other.peers.delete(me);
            if (peer) other.meeting.went(peer);
          });
      },
    };
  }

  every(player: Player, beat: () => void): () => void {
    this.#beats.set(beat, player);
    return () => this.#beats.delete(beat);
  }

  heat(player: Player, kitchen: Kitchen): () => void {
    this.#kitchens.set(kitchen, player);
    return () => this.#kitchens.delete(kitchen);
  }

  async until(good: () => boolean): Promise<void> {
    for (let left = 400; left > 0 && !good(); left--) await this.pass(0.1);
    await this.pass(0.5);
  }

  async pass(secs: number): Promise<void> {
    for (let turn = Math.round(secs * TICKS); turn > 0; turn--) {
      this.now += STEP;
      const due = this.#mail.filter((mail) => this.#opens(mail));
      this.#mail = this.#mail.filter((mail) => !due.includes(mail));
      for (const mail of due) mail.open();
      for (const [kitchen, player] of this.#kitchens) if (!this.asleep.has(player)) kitchen.beat();
      if (turn % 3 === 0)
        for (const [beat, player] of this.#beats) if (!this.asleep.has(player)) beat();
      await new Promise(setImmediate);
    }
  }
}

class Player {
  readonly #town: Town;
  readonly #token: string;
  kept: Kept | undefined;
  party!: Party;
  crowd: Crowd | undefined;
  why: Gone | undefined;
  scene: Scene | undefined;
  part = () => {};
  #stops: (() => void)[] = [];

  constructor(town: Town, token: string) {
    this.#town = town;
    this.#token = token;
  }

  #means(): Means {
    const town = this.#town;
    const every = (beat: () => void) => {
      const stop = town.every(this, beat);
      this.#stops.push(stop);
      return stop;
    };
    return {
      token: this.#token,
      clock: () => town.now,
      every,
      parting: (part) => {
        this.part = part;
        return () => (this.part = () => {});
      },
      stove: () => {
        let serve: Parameters<ReturnType<Means["stove"]>["onDish"]>[0] = () => {};
        const kitchen = new Kitchen(
          (dish) => {
            serve(dish);
          },
          () => town.now,
        );
        const cool = town.heat(this, kitchen);
        const stop = () => {
          cool();
          serve = () => {};
        };
        this.#stops.push(stop);
        return {
          take: (order) => {
            kitchen.take(order);
          },
          onDish: (next) => {
            serve = next;
          },
          stop,
        };
      },
      meet: (code, meeting) => (this.crowd = town.meet(code, meeting)),
      keep: (kept) => (this.kept = kept),
    };
  }

  #enter(party: Party): Player {
    this.party = party;
    this.why = undefined;
    let session: Session | undefined;
    party.host.onGone((why) => (this.why = why));
    party.host.onRoom((card) => {
      if (card.stage === "play") session ??= new Session(party.host, card, () => idle());
      session?.hold(card.held);
    });
    this.#stops.push(
      this.#town.every(this, () => {
        this.scene = session?.frame(this.#town.now) ?? this.scene;
      }),
    );
    return this;
  }

  cook(): Player {
    return this.#enter(Party.cook(this.#means(), "plain", 9));
  }

  visit(code: string): Player {
    return this.#enter(Party.visit(this.#means(), code));
  }

  vanish(): void {
    for (const stop of this.#stops.splice(0)) stop();
    this.#town.silence(this);
  }

  reload(): Player {
    this.crowd?.close();
    this.vanish();
    return this.#enter(Party.resume(this.#means(), this.kept!));
  }

  ready(): void {
    this.party.host.ask({ kind: "ready" });
  }

  get card() {
    return this.party.host.card!;
  }

  get tick(): number {
    return this.party.host.tick;
  }

  get manned(): number[] {
    const seats = this.party.host.card?.seats ?? [];
    return seats.filter((seat) => seat.human && seat.linked).map((seat) => seat.id);
  }
}

async function gathered(count: number) {
  const town = new Town();
  const host = new Player(town, "host").cook();
  const inviting = host.party.invite();
  await town.pass(0.2);
  const code = await inviting;
  const friends = Array.from({ length: count }, (_, at) =>
    new Player(town, "friend" + at.toString()).visit(code),
  );
  await town.pass(1);
  for (const player of [host, ...friends]) player.ready();
  await town.pass(5);
  return { town, code, host, friends };
}

afterEach(async () => {
  await new Promise(setImmediate);
});

test("合言葉で入った友だちは同じ組に座り、全員が決めると同じ試合を見る", async () => {
  const { host, friends } = await gathered(2);
  for (const player of [host, ...friends]) {
    expect(player.card.stage).toBe("play");
    expect(player.manned).toEqual([0, 1, 2]);
    expect(Math.abs(player.tick - host.tick)).toBeLessThan(4);
    expect(player.scene!.now.heroes).toHaveLength(6);
  }
});

test("主が急に消えると、友だちの1人が数秒で続きを受け持ち、もう1人もその試合へ座り直す", async () => {
  const { town, host, friends } = await gathered(2);
  const [first, second] = friends as [Player, Player];
  await town.pass(5);
  const { tick } = first;
  host.vanish();
  await town.until(() => first.party.hosting && first.manned.length === 2);
  expect(first.party.hosting).toBe(true);
  expect(second.party.hosting).toBe(false);
  expect(first.manned).toEqual([1, 2]);
  expect(second.manned).toEqual([1, 2]);
  expect(second.card.host).toBe(1);
  expect(first.tick).toBeGreaterThan(tick - TICKS);
  expect(Math.abs(first.tick - second.tick)).toBeLessThan(4);
  const seen = second.scene!.tick;
  await town.pass(2);
  expect(second.scene!.tick - seen).toBeGreaterThan(1.8 * TICKS);
});

test("主がページを閉じると、知らせが届いて1秒ほどで続きが始まる", async () => {
  const { town, host, friends } = await gathered(2);
  const [first, second] = friends as [Player, Player];
  await town.pass(3);
  const { tick } = second;
  host.part();
  host.vanish();
  await town.pass(3);
  expect(first.party.hosting).toBe(true);
  expect(second.manned).toEqual([1, 2]);
  expect(second.tick).toBeGreaterThan(tick + 0.5 * TICKS);
});

test("眠っていた主の端末が起きると、友だちが続けていた試合へ座り直す", async () => {
  const { town, host, friends } = await gathered(2);
  const [first, second] = friends as [Player, Player];
  await town.pass(3);
  town.asleep.add(host);
  await town.until(() => first.manned.length === 2 && second.manned.length === 2);
  await town.pass(10);
  const { tick } = second;
  town.asleep.delete(host);
  await town.until(() => host.manned.length === 3 && second.manned.length === 3);
  expect(host.party.hosting).toBe(false);
  expect(first.party.hosting).toBe(true);
  expect(second.party.hosting).toBe(false);
  expect(second.tick).toBeGreaterThan(tick);
  expect(Math.abs(host.tick - second.tick)).toBeLessThan(4);
});

test("主が席を立つと、その瞬間の続きを友だちが受け持つ", async () => {
  const { town, host, friends } = await gathered(1);
  const [friend] = friends as [Player];
  await town.pass(4);
  const { tick } = friend;
  host.party.leave();
  await town.until(() => friend.party.hosting);
  expect(friend.party.hosting).toBe(true);
  expect(friend.manned).toEqual([1]);
  expect(friend.card.seats[0]!.human).toBe(false);
  expect(friend.tick).toBeGreaterThan(tick);
  expect(host.kept).toBeUndefined();
});

test("主が読み直すと、友だちが続けていた試合の自分の席へ戻る", async () => {
  const { town, host, friends } = await gathered(1);
  const [friend] = friends as [Player];
  await town.pass(3);
  const { hero } = host.card.seats[0]!;
  host.reload();
  await town.until(() => host.manned.length === 2 && friend.manned.length === 2);
  expect(host.party.hosting !== friend.party.hosting).toBe(true);
  expect(host.manned).toEqual([0, 1]);
  expect(host.card.you).toBe(0);
  expect(host.card.seats[0]!.hero).toBe(hero);
  expect(Math.abs(host.tick - friend.tick)).toBeLessThan(4);
});

test("友だちもいなくなったあとで主が読み直すと、止めて待ち、友だちが戻ると動き出す", async () => {
  const { town, host, friends } = await gathered(1);
  const [friend] = friends as [Player];
  await town.pass(3);
  friend.crowd!.close();
  friend.vanish();
  host.reload();
  await town.until(() => host.party.hosting);
  expect(host.card.held).toBe(true);
  const { tick } = host;
  friend.reload();
  await town.until(() => friend.manned.length === 2);
  await town.pass(2);
  expect(host.card.held).toBe(false);
  expect(host.tick).toBeGreaterThan(tick + 1.8 * TICKS);
  expect(Math.abs(host.tick - friend.tick)).toBeLessThan(4);
});

test("客が読み直すと、3秒以内に自分の席へ戻る", async () => {
  const { town, host, friends } = await gathered(2);
  const [friend] = friends as [Player];
  await town.pass(3);
  const { you } = friend.card;
  friend.reload();
  await town.pass(1);
  expect(friend.card.you).toBe(you);
  expect(friend.manned).toEqual([0, 1, 2]);
  expect(Math.abs(friend.tick - host.tick)).toBeLessThan(4);
  expect(friend.why).toBeUndefined();
});

test("1人の試合は、読み直すと同じ場面で止まって待ち、続けると言えば進む", async () => {
  const town = new Town();
  const alone = new Player(town, "alone").cook();
  await town.pass(0.2);
  alone.ready();
  const seen: (Scene | undefined)[] = [];
  for (let left = 120; left > 0; left--) {
    await town.pass(0.1);
    seen.push(alone.scene);
  }
  const { tick } = alone;
  alone.reload();
  await town.until(() => alone.party.hosting);
  const { tick: stopped } = alone;
  const was = seen.findLast((scene) => scene && scene.tick <= stopped)!.now.heroes;
  expect(stopped).toBeGreaterThan(tick - 1.5 * TICKS);
  await town.pass(3);
  expect(alone.card.held).toBe(true);
  expect(alone.tick).toBe(stopped);
  expect(alone.scene!.tick).toBe(stopped);
  for (const { id, mass, x, z } of alone.scene!.now.heroes) {
    expect(Math.abs(mass / was[id]!.mass - 1)).toBeLessThan(0.1);
    expect(Math.hypot(x - was[id]!.x, z - was[id]!.z)).toBeLessThan(10);
  }
  alone.party.host.ask({ kind: "hold", on: false });
  await town.pass(2);
  expect(alone.tick).toBeGreaterThan(stopped + 1.8 * TICKS);
  expect(alone.scene!.tick).toBeGreaterThan(stopped + 1.6 * TICKS);
  alone.party.leave();
  expect(alone.kept).toBeUndefined();
});

test("自分だけが主とつながらなくなっても、ほかの友だちに主が聞こえていれば引き継がない", async () => {
  const { town, host, friends } = await gathered(2);
  const [cutOff, other] = friends as [Player, Player];
  const mend = town.cut(host, cutOff);
  await town.pass(8);
  expect(cutOff.party.hosting).toBe(false);
  expect(other.manned).toEqual([0, 1, 2]);
  mend();
  await town.pass(2);
  expect(cutOff.manned).toEqual([0, 1, 2]);
  expect(Math.abs(cutOff.tick - host.tick)).toBeLessThan(4);
});

test("線が切れて2つに分かれた試合は、つながり直すと1つに戻る", async () => {
  const { town, host, friends } = await gathered(1);
  const [friend] = friends as [Player];
  const mend = town.cut(host, friend);
  await town.until(() => friend.party.hosting);
  expect(host.party.hosting).toBe(true);
  expect(friend.party.hosting).toBe(true);
  mend();
  await town.until(() => !friend.party.hosting);
  expect(host.party.hosting).toBe(true);
  expect(friend.party.hosting).toBe(false);
  expect(friend.manned).toEqual([0, 1]);
  expect(Math.abs(friend.tick - host.tick)).toBeLessThan(4);
});

test("主が席を外している間に来た友だちは待ち、主が戻るとそのまま入る", async () => {
  const town = new Town();
  const host = new Player(town, "host").cook();
  const inviting = host.party.invite();
  await town.pass(0.2);
  const code = await inviting;
  town.asleep.add(host);
  const friend = new Player(town, "friend").visit(code);
  await town.pass(25);
  expect(friend.why).toBeUndefined();
  town.asleep.delete(host);
  await town.until(() => friend.manned.length === 2);
  expect(friend.manned).toEqual([0, 1]);
});

test("友だちの線から壊れた荷物が続けて届いても、試合は止まらない", async () => {
  const { town, code, host, friends } = await gathered(1);
  const [friend] = friends as [Player];
  const dice = diceOf(3);
  const peers: Peer[] = [];
  town.meet(code, { came: (peer) => peers.push(peer), told: () => {}, went: () => {} });
  await town.pass(0.3);
  expect(peers).toHaveLength(2);
  const { tick } = host;
  for (let round = 0; round < 60; round++) {
    for (const peer of peers)
      for (let left = 8; left > 0; left--) {
        const size = Math.floor(dice.next() * dice.next() * 200);
        const parcel = Uint8Array.from({ length: size }, () => Math.floor(dice.next() * 256));
        if (size > 0) parcel[0] = Math.floor(dice.next() * 12);
        peer.send(parcel);
      }
    await town.pass(0.05);
  }
  expect(host.why).toBeUndefined();
  expect(friend.manned).toEqual([0, 1]);
  expect(host.tick).toBeGreaterThan(tick + 2.5 * TICKS);
  expect(Math.abs(host.tick - friend.tick)).toBeLessThan(4);
});

test("入れないときは、理由を分けて伝える", async () => {
  const { town, code } = await gathered(2);
  const refused = async (word: string, secs: number, sight?: Sight) => {
    town.sight = sight;
    const visitor = new Player(town, "visitor").visit(word);
    await town.pass(secs);
    town.sight = undefined;
    return visitor.why;
  };
  const other = codeOf(Uint8Array.of(1, 2, 3, 4));
  expect(await refused("AAAAC", 0.2)).toBe("typo");
  expect(await refused(code, 1)).toBe("full");
  expect(await refused(other, 41)).toBe("unknown");
  expect(await refused(other, 9, "calling")).toBe("relay");
  expect(await refused(other, 16, "meeting")).toBe("blocked");
  const old = codeOf(Uint8Array.of(4, 3, 2, 1));
  town.meet(old, {
    came: (peer) => {
      peer.send(claimWith({ company: 1, tick: 9 }, 12345));
    },
    told: () => {},
    went: () => {},
  });
  expect(await refused(old, 1)).toBe("version");
});

test("画面が固まっている間は、待った時間に数えない", async () => {
  const town = new Town();
  town.sight = "calling";
  const visitor = new Player(town, "visitor").visit(codeOf());
  await town.pass(1);
  town.asleep.add(visitor);
  await town.pass(20);
  town.asleep.delete(visitor);
  await town.pass(4);
  expect(visitor.why).toBeUndefined();
  await town.pass(5);
  expect(visitor.why).toBe("relay");
});
