import { EDITION } from "#/net/index.ts";
import { POT, TICKS } from "#/rules/index.ts";
import type { PostState } from "#/rules/index.ts";
import { Table } from "#/table/index.ts";
import { deflated } from "#/wire/index.ts";

const STEP = 1000 / TICKS;
const HEALTHY = 0.7;

function played(seed: number, token: string, until: number): string | undefined {
  let now = 0;
  const table = new Table({ seed, temper: "plain" }, () => now);
  const nobody = { send: () => {}, toss: () => {}, close: () => {} };
  table.sit(token, nobody).leave();
  table.start(0);
  for (; now < until * 1000; now += STEP) table.beat(now);
  const save = table.save();
  const { posts } = (JSON.parse(save) as { world: { posts: PostState[] } }).world;
  const sound = posts.every(({ post, hp, hpMax }) => post !== "core" || hp > hpMax * HEALTHY);
  return sound ? save : undefined;
}

export async function late(code: string, token: string, left: number): Promise<string> {
  const until = POT.times.end - left;
  for (let seed = 1; ; seed++) {
    const text = played(seed, token, until);
    if (!text) continue;
    const save = Buffer.from(await deflated(text)).toString("base64");
    return JSON.stringify({ edition: EDITION, code, alone: true, save });
  }
}
