import { atan2, cos, sin } from "#/math.ts";
import { kitOf } from "#/heroes/index.ts";
import { POST_BODY } from "#/rules/index.ts";
import type { PostState } from "#/rules/index.ts";
import { aimFor } from "./mind.ts";
import type { Mind } from "./mind.ts";
import { far } from "./sense.ts";
import type { Look } from "./sense.ts";

export function besiege({ view, me }: Look, mind: Mind, post: PostState): void {
  const { range } = kitOf(me.hero).brain;
  const near = view.flow.ladle === "away" ? 9 : 5.5;
  const stand = Math.min(range * 0.9, near) + POST_BODY[post.post].radius;
  const face = atan2(me.z - post.z, me.x - post.x) + mind.sway * 0.12;
  mind.post = post.id;
  aimFor(mind, "siege", post.x + cos(face) * stand, post.z + sin(face) * stand, view.tick);
}

export function defend({ view, me, foes }: Look, mind: Mind, post: PostState): void {
  let threat = { x: 0, z: 0 };
  let least = 20;
  for (const each of [...foes, ...view.mobs.filter((mob) => mob.side !== me.side)]) {
    const away = far(each, post);
    if (away >= least) continue;
    least = away;
    threat = each;
  }
  const face = atan2(threat.z - post.z, threat.x - post.x) + mind.stray * 0.1;
  const stand = POST_BODY[post.post].radius + (kitOf(me.hero).brain.range > 5 ? 2.5 : 5);
  mind.post = post.id;
  aimFor(mind, "guard", post.x + cos(face) * stand, post.z + sin(face) * stand, view.tick);
}
