import { atan2, cos, sin } from "#/math.ts";
import { actionOf } from "#/heroes/index.ts";
import { ticks } from "#/rules/index.ts";
import type { Call, Intent, Snapshot } from "#/rules/index.ts";
import { aimFor, between } from "./mind.ts";
import type { Mind } from "./mind.ts";
import { besiege } from "./posts.ts";
import { edgeAt, far, hostile, laneAt, shielded } from "./sense.ts";
import type { Look, Seen, Self } from "./sense.ts";

const SPANS: Record<Call, number> = { none: 0, come: 9, back: 7, push: 14, thanks: 1.6, aye: 0 };
const LEASH = 8;
const SPEAK_EVERY = ticks(22);
const FRESH = ticks(3);

export function hear(view: Snapshot, me: Self, mind: Mind): void {
  for (const cue of view.cues) {
    if (cue.kind === "call") {
      const by = view.heroes[cue.by];
      if (!by?.human || by.side !== me.side || by.id === me.id || SPANS[cue.call] === 0) continue;
      const weary = cue.call === "come" && me.hp < me.hpMax * 0.3;
      mind.word = weary ? "none" : cue.call;
      mind.wordBy = by.id;
      mind.wordTo = view.tick + ticks(SPANS[cue.call]);
      mind.reply = weary ? "back" : cue.call === "thanks" ? "thanks" : "aye";
      mind.replyAt = view.tick + Math.round(between(mind, 9, 26));
      mind.think = view.tick;
    }
    if (cue.kind !== "hit") continue;
    const by = view.heroes[cue.by];
    const to = view.heroes[cue.to];
    if (to && by?.id === me.id && to.side !== me.side) mind.struck = view.tick;
    if (!by?.human || !to || by.side !== me.side || to.side === me.side || by.id === me.id)
      continue;
    mind.quarry = to.id;
    mind.quarryAt = view.tick;
  }
}

export function speak(view: Snapshot, mind: Mind, intent: Intent): void {
  if (mind.reply === "none" || view.tick < mind.replyAt) return;
  intent.call = mind.reply;
  mind.reply = "none";
}

export function summon({ view, me, mates }: Look, mind: Mind): void {
  if (mind.reply !== "none" || view.tick - mind.spoke < SPEAK_EVERY) return;
  if (!mates.some((mate) => mate.human && far(mate, me) > 14)) return;
  if (mates.some((mate) => !mate.human && mate.id < me.id)) return;
  mind.spoke = view.tick;
  mind.reply = "come";
  mind.replyAt = view.tick;
}

export function havenOf({ view, me }: Look): { x: number; z: number } {
  let haven = { x: me.x, z: me.z };
  let least = Infinity;
  for (const post of view.posts) {
    if (post.side !== me.side || post.hp <= 0 || post.post === "naruto") continue;
    const away = far(post, me);
    if (away >= least) continue;
    least = away;
    const inward = atan2(-post.z, (me.side === 0 ? -56 : 56) - post.x);
    haven = { x: post.x + cos(inward) * 4, z: post.z + sin(inward) * 4 };
  }
  return haven;
}

export function heed(look: Look, mind: Mind): boolean {
  const { view, me } = look;
  if (mind.word === "none") return false;
  const caller = view.heroes[mind.wordBy];
  if (view.tick >= mind.wordTo || !caller || caller.out > 0) {
    mind.word = "none";
    return false;
  }
  if (mind.word === "thanks") {
    if (look.far < 13) return false;
    const face = me.id + (mind.wordTo - view.tick) * 0.4;
    aimFor(mind, "heed", me.x + cos(face) * 3, me.z + sin(face) * 3, view.tick);
    return true;
  }
  if (mind.word === "back") {
    const { x, z } = havenOf(look);
    aimFor(mind, "heed", x, z, view.tick);
    return true;
  }
  if (mind.word === "come") {
    if (far(caller, me) < LEASH && look.far < 15) return false;
    const face = atan2(me.z - caller.z, me.x - caller.x) + mind.stray * 0.12;
    const x = caller.x + cos(face) * 3.6;
    const z = caller.z + sin(face) * 3.6;
    aimFor(mind, "heed", x, z, view.tick);
    return true;
  }
  const goal = view.posts
    .filter((post) => hostile(post, me.side))
    .sort((a, b) => far(a, caller) - far(b, caller))[0];
  if (!goal) return false;
  mind.lane = laneAt(goal.x, goal.z);
  mind.laneAt = view.tick;
  const open = goal.post === "naruto" || shielded(view, me.side, goal);
  if (!open || edgeAt(look, goal.x, goal.z) < 0.6) return false;
  besiege(look, mind, goal);
  return true;
}

export function chased({ view }: Look, mind: Mind, foe: Seen): boolean {
  return mind.quarry === foe.id && view.tick - mind.quarryAt < FRESH;
}

export function hunterOf(look: Look, mind: Mind, foe: Seen): Seen | undefined {
  if (!chased(look, mind, foe) || foe.hp + foe.guard > foe.hpMax * 0.22) return undefined;
  return look.mates.find(
    (mate) =>
      mate.human &&
      mate.hp > mate.hpMax * 0.2 &&
      far(mate, foe) < actionOf(mate.hero, "attack", 0).reach + 5,
  );
}
