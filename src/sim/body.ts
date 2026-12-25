import { actionOf, kitOf } from "#/heroes/index.ts";
import { atan2, clamp, cos, gap, sin, turnToward } from "#/math.ts";
import { doneOf, DONENESS, HERO_BODY, KEY, POST_BODY, TICK, ticks } from "#/rules/index.ts";
import type {
  Arena,
  HeroState,
  Intent,
  Move,
  OwnState,
  PostState,
  Slot,
  Verbs,
} from "#/rules/index.ts";

export interface Body extends HeroState, OwnState {}

export interface Ground {
  arena: Arena;
  posts: readonly PostState[];
}

const ORDER: readonly Slot[] = ["dive", "ult", "a", "b", "attack"];
export const COOLS = { attack: "coolAttack", a: "coolA", b: "coolB", dive: "coolDive" } as const;

export function readyFor(body: Body, slot: Slot): boolean {
  return slot === "ult" ? body.done >= DONENESS.prime : body[COOLS[slot]] === 0;
}

function span(body: Body, secs: number): number {
  return body.act === "attack" ? Math.max(1, Math.round(ticks(secs) / body.tempo)) : ticks(secs);
}

function free(body: Body, slot: Slot): boolean {
  if (body.act === "none") return true;
  const move = actionOf(body.hero, body.act, body.step);
  if (body.act === "dive") return body.fired && body.rush === 0;
  if (slot === "attack") return false;
  if (!body.fired) return body.act === "attack" || slot === "dive";
  return body.since >= span(body, move.windup) + ticks(move.hold ?? 0);
}

function begin(body: Body, slot: Slot, intent: Intent, verbs: BodyVerbs): void {
  const step = slot === "attack" && body.comboLeft > 0 ? body.combo : 0;
  const move = actionOf(body.hero, slot, step);
  body.act = slot;
  body.step = step;
  body.since = 0;
  body.fired = false;
  body.wish = "none";
  body.wishLeft = 0;
  const pushing = Math.abs(intent.moveX) + Math.abs(intent.moveZ) > 0.1;
  const face =
    move.aim === "move" ? (pushing ? atan2(intent.moveZ, intent.moveX) : body.face) : intent.aim;
  const reach = move.aim === "spot" ? clamp(intent.reach, 0, move.reach) : move.reach;
  body.face = face;
  body.aimX = body.x + cos(face) * reach;
  body.aimZ = body.z + sin(face) * reach;
  if (slot === "attack") {
    body.combo = step + 1;
    body.comboLeft = ticks(1.4);
  }
  verbs.begun(body, slot, move);
}

export interface BodyVerbs extends Verbs {
  begun(body: Body, slot: Slot, move: Move): void;
  fired(body: Body, slot: Slot, move: Move): void;
}

export function interrupt(body: Body): void {
  if (body.act !== "none" && !body.fired && body.act !== "attack" && body.act !== "ult")
    body[COOLS[body.act]] = ticks(1.2);
  body.act = "none";
  body.since = 0;
  body.fired = false;
}

function act(body: Body, verbs: BodyVerbs): void {
  if (body.act === "none") return;
  const slot = body.act;
  const move = actionOf(body.hero, slot, body.step);
  const windup = span(body, move.windup);
  const hold = ticks(move.hold ?? 0);
  if (!body.fired && body.since >= windup) {
    body.fired = true;
    const fighter = { ...body, prime: slot === "ult" || doneOf(body.done) === "prime" };
    if (slot === "ult") body.done = DONENESS.spent;
    else body[COOLS[slot]] = Math.max(body[COOLS[slot]], ticks(move.cool));
    move.release(verbs, fighter);
    verbs.fired(body, slot, move);
  } else if (body.fired && move.during && body.since < windup + hold) {
    move.during(verbs, { ...body, prime: true }, body.since - windup);
  }
  body.since += 1;
  if (body.since >= windup + hold + span(body, move.recover)) {
    body.act = "none";
    body.since = 0;
    body.fired = false;
  }
}

function paceOf(body: Body): number {
  if (body.act === "none") return 1;
  const move = actionOf(body.hero, body.act, body.step);
  const holding = body.fired && body.since < span(body, move.windup) + ticks(move.hold ?? 0);
  return holding ? (move.holdPace ?? move.pace) : move.pace;
}

export function settleOut(ground: Ground, body: { x: number; z: number }, radius: number): void {
  for (const rock of ground.arena.rocks) {
    const far = gap(body.x, body.z, rock.x, rock.z);
    const need = rock.r + radius;
    if (far >= need) continue;
    const nx = far > 0.001 ? (body.x - rock.x) / far : 1;
    const nz = far > 0.001 ? (body.z - rock.z) / far : 0;
    body.x = rock.x + nx * need;
    body.z = rock.z + nz * need;
  }
  for (const post of ground.posts) {
    if (post.hp <= 0) continue;
    const need = POST_BODY[post.post].radius + radius;
    const far = gap(body.x, body.z, post.x, post.z);
    if (far >= need) continue;
    const nx = far > 0.001 ? (body.x - post.x) / far : 1;
    const nz = far > 0.001 ? (body.z - post.z) / far : 0;
    body.x = post.x + nx * need;
    body.z = post.z + nz * need;
  }
  const out = Math.sqrt(body.x * body.x + body.z * body.z);
  const most = ground.arena.radius - radius;
  if (out > most) {
    body.x *= most / out;
    body.z *= most / out;
  }
}

export function stepBody(body: Body, intent: Intent, ground: Ground, verbs: BodyVerbs): void {
  for (const slot of ["attack", "a", "b", "dive"] as const) {
    const name = COOLS[slot];
    if (body[name] > 0) body[name] -= 1;
  }
  if (body.comboLeft > 0) body.comboLeft -= 1;
  if (body.wishLeft > 0) body.wishLeft -= 1;
  else body.wish = "none";
  for (const slot of ORDER)
    if (slot !== "attack" && intent.keys & KEY[slot]) {
      body.wish = slot;
      body.wishLeft = ticks(HERO_BODY.buffer);
      break;
    }
  if (body.held === 0) {
    if (body.wish !== "none" && readyFor(body, body.wish) && free(body, body.wish))
      begin(body, body.wish, intent, verbs);
    else if (intent.keys & KEY.attack && readyFor(body, "attack") && free(body, "attack"))
      begin(body, "attack", intent, verbs);
    act(body, verbs);
  }
  move(body, intent, ground);
}

function steers(body: Body): boolean {
  if (body.act === "none") return true;
  return body.act === "ult" || actionOf(body.hero, body.act, body.step).during !== undefined;
}

function move(body: Body, intent: Intent, ground: Ground): void {
  if (body.rush > 0) {
    body.rush -= 1;
    body.x += body.rushX * TICK;
    body.z += body.rushZ * TICK;
    if (body.hopSpan > 0) {
      const share = 1 - body.rush / body.hopSpan;
      body.lift = 4 * 2.6 * share * (1 - share);
    }
    body.vx = body.rushX * 0.35;
    body.vz = body.rushZ * 0.35;
    if (body.rush === 0) {
      body.lift = 0;
      body.hopSpan = 0;
    }
  } else {
    const stuck = body.held > 0 || body.rooted > 0;
    const size = Math.min(1, Math.sqrt(intent.moveX * intent.moveX + intent.moveZ * intent.moveZ));
    const pace = stuck ? 0 : kitOf(body.hero).body.pace * body.pace * paceOf(body) * size;
    const goalX = size > 0.05 ? (intent.moveX / Math.max(size, 0.001)) * pace : 0;
    const goalZ = size > 0.05 ? (intent.moveZ / Math.max(size, 0.001)) * pace : 0;
    const share = Math.min(1, HERO_BODY.swift * TICK);
    body.vx += (goalX - body.vx) * share;
    body.vz += (goalZ - body.vz) * share;
    body.x += body.vx * TICK;
    body.z += body.vz * TICK;
    if (body.act === "none" && size > 0.05 && !stuck)
      body.face = turnToward(body.face, atan2(intent.moveZ, intent.moveX), 14 * TICK);
    else if (body.fired && size > 0.05 && steers(body))
      body.face = turnToward(body.face, atan2(intent.moveZ, intent.moveX), 6 * TICK);
  }
  if (body.hopSpan === 0) settleOut(ground, body, HERO_BODY.radius);
}
