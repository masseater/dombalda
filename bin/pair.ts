import { mkdirSync } from "node:fs";
import { parseArgs } from "node:util";
import { alone, finale, follow, lead, Stand, start } from "#/pair/index.ts";

const { values } = parseArgs({
  options: {
    only: { type: "string", default: "alone,start,late" },
    left: { type: "string", default: "80" },
    word: { type: "string" },
    part: { type: "string", default: "0" },
  },
});
const { word } = values;
const plays: Record<string, (stand: Stand) => Promise<void>> = {
  alone,
  start,
  late: (stand) => finale(stand, Number(values.left)),
  far: async (stand) => {
    await Promise.all([lead(stand, "手元"), follow(stand, "手元")]);
  },
};
const chosen = word
  ? [(stand: Stand) => (values.part === "0" ? lead(stand, word) : follow(stand, word))]
  : values.only.split(",").map((name) => plays[name]!);

mkdirSync("out", { recursive: true });
for (const play of chosen) {
  const stand = await Stand.open(!word);
  try {
    await play(stand);
  } catch (error) {
    process.exitCode = 1;
    console.log(error instanceof Error ? error.message : error);
    await stand.shoot();
  }
  await stand.close();
}
process.exit();
