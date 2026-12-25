import { atan2, gap } from "#/math.ts";
import { DAY, NOBODY, POST_BODY, rival, ticks } from "#/rules/index.ts";
import { radiusOf } from "./body.ts";
import { hurtHero, hurtMob } from "./combat.ts";
import { nearestMob } from "./mobs.ts";
import { alive, cue } from "./world.ts";
import type { World } from "./world.ts";

export function stepPosts(world: World): void {
  const { clock } = world.flow;
  const surge = clock > DAY.night ? 1.7 : clock > DAY.dusk ? 1.3 : 1;
  for (const post of world.posts) {
    post.prey = NOBODY;
    if (post.hp <= 0) continue;
    const body = POST_BODY[post.post];
    if (post.wait > 0) post.wait -= 1;
    const mob = nearestMob(world, rival(post.side), post.x, post.z, body.reach);
    const hero = mob
      ? undefined
      : world.heroes
          .filter((each) => each.side !== post.side && alive(each) && each.safe === 0)
          .map((each) => ({ each, far: gap(each.x, each.z, post.x, post.z) - radiusOf(each) }))
          .filter(({ far }) => far <= body.reach)
          .sort((a, b) => a.far - b.far)[0]?.each;
    const prey = mob ?? hero;
    if (!prey) continue;
    post.prey = prey.id;
    if (post.wait > 0) continue;
    post.wait = ticks(body.every);
    cue(world, { kind: "zap", ago: 0, by: post.id, to: prey.id, x: prey.x, z: prey.z });
    if (mob) hurtMob(world, mob, body.harm * 1.8, undefined);
    else if (hero) {
      const face = atan2(hero.z - post.z, hero.x - post.x);
      hurtHero(world, hero, body.harm * surge, undefined, face, false, "none", post.id);
    }
  }
}
