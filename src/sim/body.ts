import { actionOf, kitOf } from "#/heroes/index.ts";
import { atan2, clamp, cos, gap, sin, turnToward } from "#/math.ts";
import {
  BODY,
  EDGE,
  KEY,
  lotsNear,
  MASS,
  nearestIn,
  POST_BODY,
  sizeOf,
  TICK,
  ticks,
} from "#/rules/index.ts";
import type {
  Deed,
  HeroState,
  Intent,
  Lot,
  Move,
  OwnState,
  PostState,
  Slot,
  Verbs,
} from "#/rules/index.ts";

export interface Body extends HeroState, OwnState {}

export interface Ground {
  town: Uint8Array;
  posts: readonly PostState[];
}

export interface Found {
  face: number;
  far: number;
  x: number;
  z: number;
  meal: boolean;
}

export interface BodyVerbs extends Verbs {
  seek(body: Body, face: number, move: Move): Found | undefined;
  begun(body: Body, deed: Deed): void;
  fired(body: Body, deed: Deed): void;
  during(body: Body): void;
  landed(body: Body): void;
  bump(body: Body, lot: Lot, x: number, z: number): boolean;
}

const ORDER: readonly Slot[] = ["leap", "ult", "a", "b", "attack"];
export const COOLS = {
  attack: "coolAttack",
  a: "coolA",
  b: "coolB",
  ult: "coolUlt",
  leap: "coolLeap",
  eat: "coolAttack",
} as const;

export function radiusOf(body: { mass: number }): number {
  return BODY.radius * sizeOf(body.mass);
}

export function readyFor(body: Body, slot: Slot): boolean {
  return body[COOLS[slot]] === 0 && (slot !== "ult" || body.mass >= body.cap * MASS.ult);
}

export function slipping(body: Body): boolean {
  return body.act === "leap" && body.since <= ticks(BODY.slip);
}

function free(body: Body, slot: Slot): boolean {
  const { act, fired, met, riposte, since } = body;
  if (act === "none") return true;
  if (act === "leap") return slot === "attack" && riposte > 0;
  if (act === "ult") return false;
  if (act === "eat") return slot !== "attack";
  if (!fired) return slot !== "attack" && (act === "attack" || slot === "leap");
  const move = actionOf(body.hero, act, body.step);
  const held = ticks(move.windup) + ticks(move.hold ?? 0);
  return met && since >= held + (slot === "attack" ? ticks(move.recover * BODY.chain) : 0);
}

export function dashed(body: Body, face: number, far: number, secs: number, arc = 0): void {
  const span = Math.max(1, ticks(secs));
  body.rush = span;
  body.rushSpan = span;
  body.arc = arc;
  body.rushX = (cos(face) * far) / (span * TICK);
  body.rushZ = (sin(face) * far) / (span * TICK);
}

function begin(body: Body, slot: Slot, intent: Intent, verbs: BodyVerbs): void {
  const pushing = Math.abs(intent.moveX) + Math.abs(intent.moveZ) > 0.1;
  const back = slot === "attack" && body.riposte > 0;
  const last = kitOf(body.hero).attack.length - 1;
  const step = back ? last : slot === "attack" && body.comboLeft > 0 ? body.combo : 0;
  const size = sizeOf(body.mass);
  const swing = actionOf(body.hero, slot, step, size);
  if (back) swing.lunge = (swing.lunge ?? 0) * BODY.spring;
  const want =
    swing.aim === "move" ? (pushing ? atan2(intent.moveZ, intent.moveX) : body.face) : intent.aim;
  const found = swing.aim === "ahead" ? verbs.seek(body, want, swing) : undefined;
  const eat = actionOf(body.hero, "eat", 0, size);
  const bites = slot === "attack" && found?.meal === true && found.far <= (eat.lunge ?? 0);
  const [deed, move]: [Deed, Move] = bites ? ["eat", eat] : [slot, swing];
  body.act = deed;
  body.step = bites ? 0 : step;
  body.since = 0;
  body.fired = false;
  body.met = false;
  body.riposte = 0;
  body.wish = "none";
  body.wishLeft = 0;
  body.face = found?.face ?? want;
  const reach = move.aim === "spot" ? clamp(intent.reach, 0, move.reach) : move.reach;
  body.aimX = bites ? found.x : clamp(body.x + cos(body.face) * reach, -EDGE.x, EDGE.x);
  body.aimZ = bites ? found.z : clamp(body.z + sin(body.face) * reach, -EDGE.z, EDGE.z);
  if (move.lunge) {
    const far = found ? clamp(found.far, 0, move.lunge) : pushing ? move.lunge * 0.6 : 2 * size;
    dashed(body, body.face, far, move.windup);
  }
  if (slot === "attack") {
    body.combo = bites ? 0 : step + 1;
    body.comboLeft = bites ? 0 : ticks(1.1);
  }
  verbs.begun(body, deed);
}

export function interrupt(body: Body): void {
  if (body.act !== "none" && !body.fired && body.act !== "attack" && body.act !== "eat")
    body[COOLS[body.act]] = ticks(1.5);
  body.act = "none";
  body.since = 0;
  body.fired = false;
}

function act(body: Body, verbs: BodyVerbs): void {
  if (body.act === "none") return;
  const slot = body.act;
  const move = actionOf(body.hero, slot, body.step);
  const windup = ticks(move.windup);
  const hold = ticks(move.hold ?? 0);
  if (!body.fired && body.since >= windup) {
    body.fired = true;
    if (body.riposte === 0) body[COOLS[slot]] = Math.max(body[COOLS[slot]], ticks(move.cool));
    actionOf(body.hero, slot, body.step, sizeOf(body.mass)).release(verbs, { ...body });
    verbs.fired(body, slot);
  }
  body.since += 1;
  if (body.act === slot && body.since >= windup + hold + ticks(move.recover)) {
    body.act = "none";
    body.since = 0;
    body.fired = false;
  }
}

function paceOf(body: Body): number {
  if (body.act === "none") return 1;
  const move = actionOf(body.hero, body.act, body.step);
  const holding = body.fired && body.since < ticks(move.windup) + ticks(move.hold ?? 0);
  return holding ? (move.holdPace ?? move.pace) : move.pace;
}

function parted(body: Body, x: number, z: number, need: number, else_: [number, number]): void {
  const far = gap(body.x, body.z, x, z);
  if (far >= need) return;
  const [nx, nz] = far > 0.01 ? [(body.x - x) / far, (body.z - z) / far] : else_;
  body.x = x + nx * need;
  body.z = z + nz * need;
}

function shoved(body: Body, lot: Lot, radius: number): void {
  const near = nearestIn(lot, body.x, body.z);
  if (near.far >= radius) return;
  if (near.far > 0.01) {
    parted(body, near.x, near.z, radius, [1, 0]);
    return;
  }
  const outX = lot.w / 2 + radius - Math.abs(body.x - lot.x);
  const outZ = lot.d / 2 + radius - Math.abs(body.z - lot.z);
  if (outX < outZ) body.x += body.x < lot.x ? -outX : outX;
  else body.z += body.z < lot.z ? -outZ : outZ;
}

export function settleOut(ground: Ground, body: Body, verbs: BodyVerbs): void {
  const radius = radiusOf(body);
  for (const lot of lotsNear(body.x, body.z, radius)) {
    if (ground.town[lot.id] === 0 || body.lift >= lot.h) continue;
    const near = nearestIn(lot, body.x, body.z);
    if (near.far >= radius) continue;
    if (!verbs.bump(body, lot, near.x, near.z)) shoved(body, lot, radius);
  }
  for (const post of ground.posts)
    if (post.hp > 0 && post.side !== body.side)
      parted(body, post.x, post.z, POST_BODY[post.post].radius + radius, [post.x < 0 ? 1 : -1, 0]);
  body.x = clamp(body.x, radius - EDGE.x, EDGE.x - radius);
  body.z = clamp(body.z, radius - EDGE.z, EDGE.z - radius);
}

export function stepBody(body: Body, intent: Intent, ground: Ground, verbs: BodyVerbs): void {
  for (const slot of ORDER) {
    const name = COOLS[slot];
    if (body[name] > 0) body[name] -= 1;
  }
  if (body.comboLeft > 0) body.comboLeft -= 1;
  if (body.riposte > 0) body.riposte -= 1;
  if (body.wishLeft > 0) body.wishLeft -= 1;
  else body.wish = "none";
  for (const slot of ORDER)
    if (slot !== "attack" && intent.keys & KEY[slot]) {
      body.wish = slot;
      body.wishLeft = ticks(BODY.buffer);
      break;
    }
  if (body.held === 0) {
    if (body.wish !== "none" && readyFor(body, body.wish) && free(body, body.wish))
      begin(body, body.wish, intent, verbs);
    else if (intent.keys & KEY.attack && readyFor(body, "attack") && free(body, "attack"))
      begin(body, "attack", intent, verbs);
    act(body, verbs);
  }
  move(body, intent, ground, verbs);
}

function rushed(body: Body, verbs: BodyVerbs): void {
  body.rush -= 1;
  body.x += body.rushX * TICK;
  body.z += body.rushZ * TICK;
  const share = 1 - body.rush / body.rushSpan;
  body.lift = body.arc > 0 ? 4 * body.arc * share * (1 - share) : body.lift * BODY.sinks;
  verbs.during(body);
  if (body.rush > 0) return;
  body.lift = 0;
  body.arc = 0;
  body.vx = body.rushX * 0.25;
  body.vz = body.rushZ * 0.25;
  verbs.landed(body);
}

function move(body: Body, intent: Intent, ground: Ground, verbs: BodyVerbs): void {
  if (body.rush > 0) rushed(body, verbs);
  else {
    const size = Math.min(1, Math.sqrt(intent.moveX * intent.moveX + intent.moveZ * intent.moveZ));
    const pace = body.held > 0 ? 0 : kitOf(body.hero).body.pace * body.pace * paceOf(body) * size;
    const goalX = size > 0.05 ? (intent.moveX / Math.max(size, 0.001)) * pace : 0;
    const goalZ = size > 0.05 ? (intent.moveZ / Math.max(size, 0.001)) * pace : 0;
    const share = Math.min(1, BODY.swift * TICK);
    body.vx += (goalX - body.vx) * share;
    body.vz += (goalZ - body.vz) * share;
    body.x += body.vx * TICK;
    body.z += body.vz * TICK;
    if (size > 0.05 && body.held === 0) {
      const want = atan2(intent.moveZ, intent.moveX);
      const turning = body.act === "none" ? BODY.turn : body.fired ? BODY.turn * 0.45 : 0;
      body.face = turnToward(body.face, want, turning * TICK);
    }
  }
  settleOut(ground, body, verbs);
}
