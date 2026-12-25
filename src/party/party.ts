import { codeOf, genuine } from "#/friends/index.ts";
import type { Crowd, Meeting, Peer, Sight } from "#/friends/index.ts";
import {
  claimIn,
  claimWith,
  goneFor,
  knockIn,
  knockWith,
  OPCODE,
  talkIn,
  talkWith,
} from "#/net/index.ts";
import type { Claim, Ear, Gone, Parcel, Stage } from "#/net/index.ts";
import { Guest, House, warmed } from "#/play/index.ts";
import type { Start, Stove } from "#/play/index.ts";
import type { TemperId } from "#/rules/index.ts";

export interface Kept {
  code: string | undefined;
  alone: boolean;
  save: Parcel;
}

export interface Means {
  readonly token: string;
  clock(): number;
  every(beat: () => void): () => void;
  parting(part: () => void): () => void;
  stove(): Stove;
  meet(code: string, meeting: Meeting): Crowd;
  keep(kept: Kept | undefined): void;
}

interface Friend {
  ear: Ear | undefined;
  heard: number;
  lost: { seat: number; at: number } | undefined;
}

const CLAIM_EVERY = 1000;
const SILENT: Record<Stage, number> = { gather: 8000, play: 3500, over: 12_000 };
const FAINT = 1500;
const LIVELY = 2500;
const SLEPT = 1500;
const WAKING = 1000;
const ASKED = 500;
const NEXT_HEIR = 3000;
const LOST = 25_000;
const ALONE_KEPT = 5000;
const WAITS: Record<Sight, number> = {
  calling: 8000,
  alone: 40_000,
  meeting: 15_000,
  met: 40_000,
};
const LONGEST = 60_000;
const BLINK = 300;
const FAILS: Record<Sight, Gone> = {
  calling: "relay",
  alone: "unknown",
  meeting: "blocked",
  met: "unknown",
};
const CLOSE_CALL = 15;
const FAREWELL = 400;

export class Party {
  readonly host: Guest;
  readonly #means: Means;
  readonly #friends = new Map<Peer, Friend>();
  readonly #rest: () => void;
  readonly #stay: () => void;
  #code: string | undefined;
  #crowd: Crowd | undefined;
  #house: House | undefined;
  #seat: Peer | undefined;
  #former: Peer | undefined;
  #save: Parcel | undefined;
  #warming = false;
  #over = false;
  #beaten = 0;
  #patience = 0;
  #woke = -Infinity;
  #claimed = 0;
  #heard = 0;
  #lost: number | undefined;
  #others = -Infinity;
  #sight: Sight = "calling";
  #sighted = 0;
  #sought = 0;

  private constructor(means: Means) {
    this.#means = means;
    this.host = new Guest(() => means.clock());
    this.#beaten = means.clock();
    this.host.onSave((save) => {
      this.#remember(save);
    });
    this.#rest = means.every(() => {
      this.#beat(means.clock());
    });
    this.#stay = means.parting(() => {
      if (this.#house) this.#tellAll();
    });
  }

  static cook(means: Means, temper: TemperId, seed: number): Party {
    const party = new Party(means);
    party.#open({ kind: "cook", plan: { seed, temper } });
    return party;
  }

  static visit(means: Means, code: string): Party {
    const party = new Party(means);
    if (genuine(code)) party.#enter(code);
    else party.#code = code;
    return party;
  }

  static resume(means: Means, { code, alone, save }: Kept): Party {
    const party = new Party(means);
    party.#save = save;
    if (code) party.#enter(code);
    if (alone) void party.#warm(true);
    return party;
  }

  get code(): string | undefined {
    return this.#code;
  }

  get hosting(): boolean {
    return this.#house !== undefined;
  }

  async invite(): Promise<string> {
    if (!this.#crowd) this.#enter(codeOf());
    const from = this.#patience;
    return await new Promise((resolve, reject) => {
      const rest = this.#means.every(() => {
        const calling = this.#crowd?.sight === "calling";
        if (calling && this.#patience - from < WAITS.calling) return;
        rest();
        if (calling || !this.#code) reject(new Error(FAILS.calling));
        else resolve(this.#code);
      });
    });
  }

  #enter(code: string): void {
    this.#code = code;
    this.#sighted = this.#sought = this.#patience;
    this.#crowd = this.#means.meet(code, {
      came: (peer) => {
        this.#came(peer);
      },
      told: (peer, parcel) => {
        this.#told(peer, parcel);
      },
      went: (peer) => {
        this.#friends.get(peer)?.ear?.leave();
        this.#friends.delete(peer);
        if (this.#seat === peer) this.#lose();
      },
    });
  }

  #open(start: Start): void {
    this.#forsake();
    this.#seat = undefined;
    this.#lost = undefined;
    this.#house = new House(start, this.#means.token, this.host, this.#means.stove());
    this.#claimAll("send");
  }

  async #warm(held: boolean): Promise<void> {
    if (this.#warming || !this.#save) return;
    this.#warming = true;
    const start = await warmed(this.#save, held);
    this.#warming = false;
    if (this.#over || this.#house || this.#seat) return;
    if (start) this.#open(start);
    else this.#finish("left");
  }

  #remember(save: Parcel): void {
    this.#save = save;
    const card = this.host.card;
    if (card?.stage === "over" && !this.#code) this.#means.keep(undefined);
    else {
      const others = card?.seats.some((seat) => seat.human && seat.id !== card.you);
      this.#means.keep({ code: this.#code, alone: this.hosting && !others, save });
    }
  }

  #claim(): Claim {
    const now = this.#means.clock();
    const seated = [...this.#friends.values()].filter(
      ({ ear, heard }) => ear && now - heard < LIVELY,
    );
    return { company: 1 + seated.length, tick: this.host.tick };
  }

  #claimAll(how: "send" | "toss"): void {
    this.#claimed = this.#means.clock();
    const claim = claimWith(this.#claim());
    for (const peer of this.#friends.keys()) peer[how](claim);
  }

  #tellAll(): void {
    for (const peer of this.#friends.keys()) peer.send(talkWith({ kind: "rest" }));
  }

  #forsake(next?: Peer): void {
    if (this.#former && this.#former !== next) this.#former.send(talkWith({ kind: "rest" }));
    this.#former = undefined;
  }

  #came(peer: Peer): void {
    this.#friends.set(peer, { ear: undefined, heard: -Infinity, lost: undefined });
    if (this.#house) this.#answer(peer);
    else if (this.#lost !== undefined) this.#cry(peer);
  }

  #waking(now: number): boolean {
    if (now - this.#beaten > SLEPT) this.#woke = this.#heard = this.#claimed = now;
    return now - this.#woke < WAKING;
  }

  #answer(peer: Peer): void {
    if (!this.#waking(this.#means.clock())) peer.send(claimWith(this.#claim()));
  }

  #cry(peer: Peer): void {
    peer.send(talkWith({ kind: "lost", seat: this.host.card?.you ?? 0xff }));
  }

  #told(peer: Peer, parcel: Parcel): void {
    const friend = this.#friends.get(peer);
    if (this.#over || !friend) return;
    const now = this.#means.clock();
    const code = parcel[0];
    friend.heard = now;
    if (peer === this.#seat && code !== OPCODE.talk) this.#heard = now;
    if (code === OPCODE.order || code === OPCODE.ask) friend.ear?.hear(parcel);
    else if (code === OPCODE.knock) this.#admit(peer, friend, parcel);
    else if (code === OPCODE.claim) this.#rival(peer, parcel, now);
    else if (code === OPCODE.talk) this.#talked(peer, friend, parcel, now);
    else if (peer === this.#seat) {
      if (code === OPCODE.gone) this.#shut();
      this.host.hear(parcel);
    }
  }

  #admit(peer: Peer, friend: Friend, parcel: Parcel): void {
    const token = knockIn(parcel);
    if (!token || !this.#house) return;
    friend.ear?.leave();
    friend.ear = this.#house.sit(token, {
      send: peer.send,
      toss: peer.toss,
      close: () => {
        peer.send(goneFor("left"));
      },
    });
  }

  #rival(peer: Peer, parcel: Parcel, now: number): void {
    const claim = claimIn(parcel);
    if (!claim) return;
    if (claim === "version") {
      if (!this.#house && !this.#seat) this.#finish("version");
    } else if (this.#house) this.#compare(peer, claim);
    else if (peer !== this.#seat && (!this.#seat || now - this.#heard > FAINT)) this.#knock(peer);
  }

  #compare(peer: Peer, theirs: Claim): void {
    if (this.#crowd!.id > peer.id || this.#waking(this.#means.clock())) return;
    const mine = this.#claim();
    const lead = mine.tick - theirs.tick;
    const wins =
      mine.company === theirs.company
        ? lead > 0 || -lead < CLOSE_CALL
        : mine.company > theirs.company;
    if (wins) peer.send(talkWith({ kind: "yield" }));
    else this.#yield(peer);
  }

  #yield(peer: Peer): void {
    this.#house?.close();
    this.#house = undefined;
    for (const [other, friend] of this.#friends) {
      friend.ear = undefined;
      if (other !== peer) other.send(talkWith({ kind: "rest" }));
    }
    this.host.lose();
    this.#knock(peer);
  }

  #knock(peer: Peer): void {
    this.#former = this.#seat ?? this.#former;
    this.#forsake(peer);
    this.#seat = peer;
    this.#lost = undefined;
    this.#heard = this.#means.clock();
    this.host.join({ send: peer.send, toss: peer.toss, close: () => {} });
    peer.send(knockWith(this.#means.token));
  }

  #talked(peer: Peer, friend: Friend, parcel: Parcel, now: number): void {
    const talk = talkIn(parcel);
    if (!talk) return;
    if (talk.kind === "yield" && this.#house) this.#yield(peer);
    if (talk.kind === "rest") {
      friend.ear?.leave();
      friend.ear = undefined;
      if (this.#seat === peer) this.#lose();
    }
    if (talk.kind === "here") this.#others = now;
    if (talk.kind !== "lost") return;
    friend.lost = { seat: talk.seat, at: now };
    if (this.#house) this.#answer(peer);
    else if (this.#seat && this.#seat !== peer && now - this.#heard < FAINT)
      peer.send(talkWith({ kind: "here" }));
  }

  #lose(): void {
    this.#former = this.#seat;
    this.#seat = undefined;
    this.#lost = this.#claimed = this.#means.clock();
    this.#others = -Infinity;
    this.host.lose();
    for (const peer of this.#friends.keys()) this.#cry(peer);
  }

  #beat(now: number): void {
    this.#waking(now);
    this.#patience += Math.min(now - this.#beaten, BLINK);
    this.#beaten = now;
    const due = now - this.#claimed >= CLAIM_EVERY;
    if (this.#house) {
      if (this.#crowd && due) this.#claimAll("toss");
    } else if (this.#seat) {
      if (now - this.#heard > SILENT[this.host.card?.stage ?? "gather"]) this.#lose();
      else if (due) {
        this.#claimed = now;
        this.#seat.toss(talkWith({ kind: "nod" }));
      }
    } else if (!this.#warming) {
      if (this.#lost === undefined) this.#seek();
      else this.#inherit(now, this.#lost);
    }
  }

  #seek(): void {
    if (!this.#crowd) {
      this.#finish("typo");
      return;
    }
    const { sight } = this.#crowd;
    if (sight !== this.#sight) {
      this.#sight = sight;
      this.#sighted = this.#patience;
    }
    const waited = this.#patience - this.#sighted;
    if (this.#save && waited > Math.min(ALONE_KEPT, WAITS[sight])) void this.#warm(true);
    else if (waited > WAITS[sight] || this.#patience - this.#sought > LONGEST)
      this.#finish(FAILS[sight]);
  }

  #inherit(now: number, lost: number): void {
    const waited = now - lost;
    if (waited > LOST) {
      this.#finish("left");
      return;
    }
    if (now - this.#claimed >= CLAIM_EVERY) {
      this.#claimed = now;
      for (const peer of this.#friends.keys()) this.#cry(peer);
    }
    const heard = now - this.#others < CLAIM_EVERY * 2;
    if (heard || waited < ASKED || (waited < NEXT_HEIR && !this.#first(now))) return;
    void this.#warm(false);
  }

  #first(now: number): boolean {
    const mine = this.host.card?.you ?? 0xff;
    return [...this.#friends.values()].every(
      ({ lost }) => !lost || now - lost.at > CLAIM_EVERY * 2 || lost.seat > mine,
    );
  }

  #shut(): void {
    this.#over = true;
    this.#rest();
    this.#stay();
    this.#means.keep(undefined);
    this.#house?.close();
    this.#crowd?.close();
  }

  #finish(why: Gone): void {
    this.#shut();
    this.host.leave(why);
  }

  leave(): void {
    if (this.#over) return;
    this.#over = true;
    this.#rest();
    this.#stay();
    this.#means.keep(undefined);
    void this.#depart();
  }

  async #depart(): Promise<void> {
    this.host.ask({ kind: "leave" });
    await this.#house?.finish();
    this.#tellAll();
    this.#house?.close();
    const from = this.#means.clock();
    const rest = this.#means.every(() => {
      if (this.#means.clock() - from < FAREWELL) return;
      rest();
      this.#crowd?.close();
    });
  }
}
