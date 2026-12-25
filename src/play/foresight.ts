import { gap } from "#/math.ts";
import type { Frame } from "#/net/index.ts";
import { doneOf, MARK, ticks } from "#/rules/index.ts";
import type { Arena, Cue, Intent, PostState, Slot } from "#/rules/index.ts";
import { COOLS, stepBody } from "#/sim/index.ts";
import type { Body, BodyVerbs } from "#/sim/index.ts";

const nothing = () => {};

function newer(a: number, b: number): boolean {
  const ahead = (a - b) & 0xffff;
  return ahead > 0 && ahead < 0x8000;
}

export class Foresight {
  readonly #arena: Arena;
  #posts: readonly PostState[] = [];
  #body: Body | undefined;
  #fromX = 0;
  #fromZ = 0;
  #fromLift = 0;
  #offX = 0;
  #offZ = 0;
  #pending: Intent[] = [];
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
        const body = this.#body!;
        body.rush = Math.max(1, ticks(secs));
        body.rushX = (Math.cos(face) * far) / secs;
        body.rushZ = (Math.sin(face) * far) / secs;
        body.hopSpan = 0;
      },
      hop: (_, x, z, secs) => {
        const body = this.#body!;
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
        const body = this.#body!;
        body[COOLS[slot]] = Math.round(body[COOLS[slot]] * (1 - share));
      },
    };
  }

  #step(intent: Intent): void {
    const body = this.#body!;
    if (body.held > 0) body.held -= 1;
    if (body.rooted > 0) body.rooted -= 1;
    if (this.#dive > 0) this.#dive -= 1;
    stepBody(body, intent, { arena: this.#arena, posts: this.#posts }, this.#verbs);
    if (this.#dive > 0) body.marks |= MARK.dive;
    else body.marks &= ~MARK.dive;
  }

  correct(frame: Frame, you: number): void {
    const hero = frame.snapshot.heroes.find((each) => each.id === you);
    if (!hero) return;
    this.#posts = frame.snapshot.posts;
    this.#pending = this.#pending.filter((intent) => newer(intent.seq, frame.own.seq));
    const before = this.#body;
    this.#body = { ...hero, ...frame.own };
    if (hero.out > 0) {
      this.#pending = [];
      this.#offX = 0;
      this.#offZ = 0;
      this.#fromX = hero.x;
      this.#fromZ = hero.z;
      this.#fromLift = 0;
      return;
    }
    const dive = this.#dive;
    this.#dive = hero.marks & MARK.dive ? Math.max(1, dive) : dive;
    this.#live = false;
    for (const intent of this.#pending) this.#step(intent);
    this.#live = true;
    this.#dive = dive;
    if (!before || before.out > 0) {
      this.#fromX = this.#body.x;
      this.#fromZ = this.#body.z;
      return;
    }
    const slipX = before.x - this.#body.x;
    const slipZ = before.z - this.#body.z;
    if (slipX * slipX + slipZ * slipZ > 16) {
      this.#fromX = this.#body.x;
      this.#fromZ = this.#body.z;
      this.#offX = 0;
      this.#offZ = 0;
    } else {
      this.#offX += slipX;
      this.#offZ += slipZ;
      this.#fromX -= slipX;
      this.#fromZ -= slipZ;
    }
  }

  advance(intent: Intent): void {
    if (!this.#body || this.#body.out > 0) return;
    this.#pending.push(intent);
    if (this.#pending.length > 40) this.#pending.shift();
    this.#fromX = this.#body.x;
    this.#fromZ = this.#body.z;
    this.#fromLift = this.#body.lift;
    this.#live = true;
    this.#step(intent);
    this.#offX *= 0.8;
    this.#offZ *= 0.8;
  }

  seen(share: number): Body | undefined {
    const body = this.#body;
    if (!body) return undefined;
    return {
      ...body,
      x: this.#fromX + (body.x - this.#fromX) * share + this.#offX,
      z: this.#fromZ + (body.z - this.#fromZ) * share + this.#offZ,
      lift: this.#fromLift + (body.lift - this.#fromLift) * share,
    };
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
