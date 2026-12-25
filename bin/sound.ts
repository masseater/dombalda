import { parseArgs } from "node:util";
import { pressDiscs } from "#/pressing/index.ts";
import { stock } from "#/studio/index.ts";

const { values } = parseArgs({ options: { discs: { type: "string", default: "all" } } });

await stock();
console.table(pressDiscs(values.discs === "all" ? [] : values.discs.split(",")));
