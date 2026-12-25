import { mkdirSync } from "node:fs";
import { parseArgs } from "node:util";
import { again, alone, finale, follow, lead, refused, Stand, start } from "#/pair/index.ts";
import type { Browser } from "#/pair/index.ts";

const { values } = parseArgs({
  options: {
    only: { type: "string", default: "alone,start,again,late,refused" },
    left: { type: "string", default: "80" },
    word: { type: "string" },
    part: { type: "string", default: "0" },
    on: { type: "string", default: "chrome" },
    built: { type: "boolean", default: false },
  },
});
const { word, built } = values;
const on = values.on as Browser;
const plays: Record<string, (stand: Stand) => Promise<void>> = {
  alone,
  start,
  again,
  late: (stand) => finale(stand, Number(values.left)),
  refused,
};

async function perform(play: (stand: Stand) => Promise<void>): Promise<void> {
  const stand = await Stand.open({ near: !word, built });
  try {
    await play(stand);
  } catch (error) {
    process.exitCode = 1;
    console.log(error instanceof Error ? error.message : error);
    await stand.shoot();
  }
  await stand.close();
}

mkdirSync("out", { recursive: true });
if (word)
  await perform((stand) => (values.part === "0" ? lead(stand, word) : follow(stand, word, on)));
else for (const name of values.only.split(",")) await perform(plays[name]!);
process.exit();
