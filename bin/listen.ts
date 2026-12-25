import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { heardFrom, statesOf } from "#/hearing/index.ts";
import type { HeroId } from "#/rules/index.ts";
import { gauge, takeFrom } from "#/studio/index.ts";

const { values } = parseArgs({
  options: {
    seed: { type: "string", default: "3" },
    heroes: { type: "string", default: "ebi,tofu,negi/gyu,kani,shiitake" },
    you: { type: "string", default: "0" },
    from: { type: "string", default: "0" },
    secs: { type: "string", default: "60" },
    music: { type: "string", default: "0.8" },
    effects: { type: "string", default: "0.8" },
    out: { type: "string", default: "out/heard" },
  },
});

const [aka = [], shiro = []] = values.heroes.split("/").map((side) => side.split(",") as HeroId[]);
const { path, moments, faults } = await heardFrom(
  {
    seed: Number(values.seed),
    heroes: [aka, shiro],
    you: Number(values.you),
    from: Number(values.from),
    secs: Number(values.secs),
    music: Number(values.music),
    effects: Number(values.effects),
  },
  values.out,
);
writeFileSync(join(values.out, "match.json"), JSON.stringify(moments));
const { wave } = takeFrom(path);
console.table(statesOf(wave, moments).map(({ octaves, ...state }) => ({ ...state, ...octaves })));
console.log(JSON.stringify(gauge(wave)));
for (const fault of faults) console.log(fault);
