import { gap, mix, mixTurn } from "#/math.ts";
import { ahead, joined, presses, repeated } from "#/net/index.ts";
import type { Frame } from "#/net/index.ts";
import { doneOf, idle, MARK, ticks } from "#/rules/index.ts";
import type { Arena, Cue, Intent, PostState, Slot } from "#/rules/index.ts";
import { COOLS, stepBody } from "#/sim/index.ts";
import type { Body, BodyVerbs } from "#/sim/index.ts";

const nothing = () => {};
const PENDING = 45;
const JUMP = 4;
const FADE = 6.7;
const HURRY = 3;

export class Foresight {
  readonly #arena: Arena;
  readonly #posts: PostState[] = [];
  readonly #body = {} as Body;
  readonly #next = {} as Body;
  #acting = this.#body;
  #known = false;
  #offX = 0;
  #offZ = 0;
  #given: Intent[] = [];
  #last = idle();
  #dive = 0;
  #live = false;
  #cues: Cue[] = [];
  readonly #verbs: BodyVerbs;

  constructor(arena: Arena) {
    this.#arena = arena;
    const announce = (kind: "act" | "release", body: Body, slot: Slot) => {
      if (!this.#live) return;
      this.#cues.push({
        kind,
        ago: 0,
        by: body.id,
        act: slot,
        step: body.step,
        prime: slot === "ult" || doneOf(body.done) === "prime",
        x: body.x,
        z: body.z,
        face: body.face,
      });
    };
    this.#verbs = {
      begun: (body, slot) => {
        announce("act", body, slot);
      },
      fired: (body, slot) => {
        announce("release", body, slot);
      },
      strike: () => 0,
      aid: () => 0,
      shoot: nothing,
      lay: nothing,
      rush: (_, face, far, secs) => {
        const body = this.#acting;
        body.rush = Math.max(1, ticks(secs));
        body.rushX = (Math.cos(face) * far) / secs;
        body.rushZ = (Math.sin(face) * far) / secs;
        body.hopSpan = 0;
      },
      hop: (_, x, z, secs) => {
        const body = this.#acting;
        const span = Math.max(1, ticks(secs));
        const speed = gap(x, z, body.x, body.z) / (span / 30);
        const face = Math.atan2(z - body.z, x - body.x);
        body.rush = span;
        body.hopSpan = span;
        body.rushX = Math.cos(face) * speed;
        body.rushZ = Math.sin(face) * speed;
      },
      vanish: (_, secs) => {
        this.#dive = ticks(secs);
      },
      carry: nothing,
      steel: nothing,
      haste: nothing,
      heal: nothing,
      guard: nothing,
      splash: nothing,
      refund: (_, slot, share) => {
        const body = this.#acting;
        body[COOLS[slot]] = Math.round(body[COOLS[slot]] * (1 - share));
      },
    };
  }

  #step(body: Body, intent: Intent): void {
    this.#acting = body;
    if (body.held > 0) body.held -= 1;
    if (body.rooted > 0) body.rooted -= 1;
    if (this.#dive > 0) this.#dive -= 1;
    stepBody(body, intent, { arena: this.#arena, posts: this.#posts }, this.#verbs);
    if (this.#dive > 0) body.marks |= MARK.dive;
    else body.marks &= ~MARK.dive;
  }

  #lookAhead(): void {
    Object.assign(this.#next, this.#body);
    if (this.#body.out > 0) return;
    const dive = this.#dive;
    this.#live = false;
    this.#step(this.#next, repeated(this.#last, this.#last.seq));
    this.#dive = dive;
  }

  #owed(seq: number, missed: number): Intent | undefined {
    let late: Intent | undefined;
    for (const intent of this.#given) {
      const gap = ahead(intent.seq, seq);
      if (gap <= 0 && gap > -missed && presses(intent)) late = late ? joined(late, intent) : intent;
    }
    return late;
  }

  correct({ sheet, seat, note }: Frame, share: number): void {
    const n = sheet.heroes.find(seat);
    if (n < 0) return;
    const x = this.#at("x", share);
    const z = this.#at("z", share);
    const lost = !this.#known || this.#body.out > 0;
    const body = sheet.heroes.unpack(n, this.#body) as Body;
    sheet.own(seat, body);
    this.#known = true;
    this.#posts.length = sheet.posts.count;
    for (let at = 0; at < sheet.posts.count; at++)
      this.#posts[at] = sheet.posts.unpack(at, this.#posts[at]);
    let late = this.#owed(body.seq, note.missed);
    this.#given = this.#given.filter((intent) => ahead(intent.seq, body.seq) > 0);
    if (body.out > 0) {
      this.#given = [];
      this.#dive = 0;
    } else {
      const dive = this.#dive;
      this.#dive = body.marks & MARK.dive ? Math.max(1, dive) : dive;
      this.#live = false;
      for (const intent of this.#given) {
        this.#step(body, late ? joined(late, intent) : intent);
        late = undefined;
      }
      this.#dive = dive;
    }
    this.#lookAhead();
    this.#shift(x, z, share);
    if (lost || body.out > 0 || this.slip > JUMP) this.#offX = this.#offZ = 0;
  }

  #at(axis: "x" | "z", share: number): number {
    return mix(this.#body[axis], this.#next[axis], share);
  }

  #shift(x: number, z: number, share: number): void {
    this.#offX += x - this.#at("x", share);
    this.#offZ += z - this.#at("z", share);
  }

  advance(intent: Intent, share: number): void {
    if (!this.#known || this.#body.out > 0 || this.#given.length > PENDING) return;
    if (ahead(intent.seq, this.#body.seq) <= 0) return;
    const x = this.#at("x", share);
    const z = this.#at("z", share);
    this.#given.push(intent);
    this.#last = intent;
    this.#live = true;
    this.#step(this.#body, intent);
    this.#lookAhead();
    this.#shift(x, z, 0);
  }

  forget(): void {
    this.#given = [];
  }

  seen(share: number, secs: number, into: Body): Body | undefined {
    if (!this.#known) return undefined;
    const fade = Math.exp(-secs * (FADE + this.slip * HURRY));
    this.#offX *= fade;
    this.#offZ *= fade;
    Object.assign(into, this.#body);
    into.x = this.#at("x", share) + this.#offX;
    into.z = this.#at("z", share) + this.#offZ;
    into.lift = mix(this.#body.lift, this.#next.lift, share);
    into.face = mixTurn(this.#body.face, this.#next.face, share);
    return into;
  }

  drain(): Cue[] {
    const cues = this.#cues;
    this.#cues = [];
    return cues;
  }

  get slip(): number {
    return Math.sqrt(this.#offX * this.#offX + this.#offZ * this.#offZ);
  }
}
