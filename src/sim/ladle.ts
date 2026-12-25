import { gap } from "#/math.ts";
import { LADLE_RULE, NOBODY, rival, ticks } from "#/rules/index.ts";
import type { Side } from "#/rules/index.ts";
import { hurtPost } from "./combat.ts";
import { strikeArea } from "./verbs.ts";
import { cue } from "./world.ts";
import type { World } from "./world.ts";

const POOL = { form: "disc", size: LADLE_RULE.size, wide: 0 } as const;

function turnTo(world: World, stage: World["flow"]["ladle"]): void {
  const flow = world.flow;
  flow.ladle = stage;
  flow.ladleSince = 0;
  cue(world, {
    kind: "ladle",
    ago: 0,
    stage,
    side: flow.ladleSide,
    x: flow.ladleX,
    z: flow.ladleZ,
  });
}

export function pourFor(world: World, side: Side): void {
  const last = world.flow.phase === "shime";
  const goal = world.posts
    .filter(
      (post) =>
        post.side === rival(side) &&
        post.hp > 0 &&
        !post.shut &&
        post.post !== "naruto" &&
        (!last || post.post === "core"),
    )
    .sort(
      (a, b) => a.hp / a.hpMax - b.hp / b.hpMax || gap(a.x, a.z, 0, 0) - gap(b.x, b.z, 0, 0),
    )[0];
  if (!goal) return;
  const flow = world.flow;
  flow.ladleSide = side;
  flow.ladleX = goal.x;
  flow.ladleZ = goal.z;
  world.ladleTo = goal.id;
  turnTo(world, "aim");
}

function pour(world: World): void {
  const flow = world.flow;
  const side = flow.ladleSide;
  const at = { x: flow.ladleX, z: flow.ladleZ, face: 0 };
  world.field.paint(side, at.x, at.z, LADLE_RULE.paint, 0.8);
  const blow = { harm: LADLE_RULE.harm, slow: { share: 0.3, secs: 0.6 } };
  strikeArea(world, undefined, side, POOL, blow, at, 1);
  const post = world.posts.find((each) => each.id === world.ladleTo);
  if (post) hurtPost(world, post, LADLE_RULE.post, undefined, NOBODY, "none");
}

export function stepLadle(world: World): void {
  const flow = world.flow;
  if (flow.ladle === "away") return;
  flow.ladleSince += 1;
  if (flow.ladle === "aim") {
    if (flow.ladleSince >= ticks(LADLE_RULE.aim)) turnTo(world, "pour");
    return;
  }
  if (flow.ladleSince % ticks(LADLE_RULE.every) === 0) pour(world);
  if (flow.ladleSince >= ticks(LADLE_RULE.pour)) turnTo(world, "away");
}
