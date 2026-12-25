import { atan2, chase, gap, mix, mixTurn } from "#/math.ts";
import { ahead, joined, presses, repeated } from "#/net/index.ts";
import type { Frame } from "#/net/index.ts";
import { idle, MARK, TICK, ticks } from "#/rules/index.ts";
import type { Cue, Deed, HeroState, Intent, Lot } from "#/rules/index.ts";
import { crowded, dashed, nearestFoe, pushed, sought, stepBody } from "#/sim/index.ts";
import type { Body, BodyVerbs, Sight } from "#/sim/index.ts";

const nothing = () => {};
const PENDING = 45;
const JUMP = 22;
const FADE = 6.7;
const HURRY = 0.5;
const ALOFT = 8;
const GROWS = 12;
const NOWHERE: Sight = { heroes: [], mobs: [], posts: [], trains: [], town: new Uint8Array() };

const loose = ({ marks }: HeroState) => (marks & (MARK.safe | MARK.held)) === 0;

export class Foresight {
  readonly #body = {} as Body;
  readonly #next = {} as Body;
  readonly #verbs: BodyVerbs;
  #acting = this.#body;
  #sight = NOWHERE;
  #walls = new Map<number, number>();
  #known = false;
  #offX = 0;
  #offZ = 0;
  #mass = 0;
  #given: Intent[] = [];
  #last = idle();
  #live = false;
  #cues: Cue[] = [];

  constructor() {
    const announce = (kind: "act" | "release", body: Body, act: Deed) => {
      const { id: by, step, x, z, face } = body;
      if (this.#live) this.#cues.push({ kind, ago: 0, by, act, step, x, z, face });
    };
    this.#verbs = {
      begun: (body, deed) => {
        announce("act", body, deed);
      },
      fired: (body, deed) => {
        announce("release", body, deed);
      },
      seek: (body, face, move) => sought(this.#sight, body, face, move),
      rush: (_, { face, far, secs }) => {
        this.#acting.face = face;
        dashed(this.#acting, face, far, secs);
      },
      hop: (_, { x, z, secs, high }) => {
        const body = this.#acting;
        const far = gap(x, z, body.x, body.z);
        if (far > 0.5) body.face = atan2(z - body.z, x - body.x);
        dashed(body, body.face, far, secs, high);
      },
      grab: (_, { area, hold }) => {
        const body = this.#acting;
        if (!nearestFoe(this.#sight.heroes, body, area, loose)) body.since += ticks(hold);
      },
      landed: (body) => {
        if (body.held > 0 && body.downLeft > 0) body.held = body.downLeft;
      },
      bump: (body, lot, x, z) => this.#bump(body, lot, x, z),
      strike: (_, area) => {
        const body = this.#acting;
        const open = ({ marks }: HeroState) => (marks & MARK.safe) === 0;
        if (nearestFoe(this.#sight.heroes, body, area, open)) body.met = true;
        return 0;
      },
      bite: nothing,
      lay: nothing,
      hook: nothing,
      steel: nothing,
      spill: nothing,
      during: nothing,
    };
  }

  #bump(body: Body, lot: Lot, x: number, z: number): boolean {
    const left = this.#walls.get(lot.id) ?? (this.#sight.town[lot.id]! / 255) * lot.hp;
    if (left <= 0) return true;
    return pushed(body, lot, x, z, (harm) => {
      this.#walls.set(lot.id, left - harm);
      return left <= harm;
    });
  }

  #step(body: Body, intent: Intent): void {
    this.#acting = body;
    if (body.held > 0) {
      body.held -= 1;
      if (body.held === 0) body.downLeft = 0;
    }
    if (body.marks & MARK.held) return;
    stepBody(body, intent, this.#sight, this.#verbs);
    if (body.lift > ALOFT) return;
    for (const other of this.#sight.heroes) {
      if (other.id === body.id || other.mass <= 0 || other.lift > ALOFT) continue;
      const away = crowded(body, other);
      if (!away || other.marks & MARK.held) continue;
      body.x += away[0];
      body.z += away[1];
    }
  }

  #lookAhead(): void {
    Object.assign(this.#next, this.#body);
    if (this.#body.out > 0) return;
    const walls = new Map(this.#walls);
    this.#live = false;
    this.#step(this.#next, repeated(this.#last, this.#last.seq));
    this.#walls = walls;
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
    this.#sight = sheet.snapshot;
    this.#walls.clear();
    let late = this.#owed(body.seq, note.missed);
    this.#given = this.#given.filter((intent) => ahead(intent.seq, body.seq) > 0);
    if (body.out > 0) this.#given = [];
    else {
      this.#live = false;
      for (const intent of this.#given) {
        this.#step(body, late ? joined(late, intent) : intent);
        late = undefined;
      }
    }
    this.#lookAhead();
    this.#shift(x, z, share);
    if (lost) this.#mass = body.mass;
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
    const [body, next] = [this.#body, this.#next];
    const fade = Math.exp(-secs * (FADE + this.slip * HURRY));
    this.#offX *= fade;
    this.#offZ *= fade;
    this.#mass = body.out > 0 ? body.mass : chase(this.#mass, body.mass, GROWS, secs);
    Object.assign(into, body);
    into.x = this.#at("x", share) + this.#offX;
    into.z = this.#at("z", share) + this.#offZ;
    into.lift = mix(body.lift, next.lift, share);
    into.face = mixTurn(body.face, next.face, share);
    into.mass = this.#mass;
    into.vx = (next.x - body.x) / TICK;
    into.vz = (next.z - body.z) / TICK;
    if (next.act === body.act && next.step === body.step && next.since > body.since)
      into.since = mix(body.since, next.since, share);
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
