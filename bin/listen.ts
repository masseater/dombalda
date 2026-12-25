import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { freshen } from "#/forge/index.ts";
import { heardFrom } from "#/hearing/index.ts";
import { TICKS } from "#/rules/index.ts";
import { gauge, saveWav, takeFrom } from "#/studio/index.ts";

const { values } = parseArgs({
  options: {
    out: { type: "string", default: "out/heard" },
    seed: { type: "string", default: "1" },
    heroes: { type: "string", default: "futo,kanjo,kaitai/kaitai,futo,kanjo" },
    you: { type: "string", default: "0" },
    clip: { type: "string", default: "90+30" },
    fps: { type: "string", default: "30" },
    trial: { type: "string" },
    mass: { type: "string", default: "1500" },
    far: { type: "string", default: "40" },
    at: { type: "string", default: "-30x0" },
    step: { type: "string", default: "0" },
    clock: { type: "string", default: "0" },
    music: { type: "string", default: "0.8" },
    effects: { type: "string", default: "0.8" },
    onto: { type: "string" },
  },
});

const [from = 0, secs = 4] = values.clip.split("+").map(Number);
const [hero, slot, foe = "futo"] = (values.trial ?? "").split(":");
const [x = 0, z = 0] = values.at.split("x").map(Number);
const [mass, far, step, clock] = [values.mass, values.far, values.step, values.clock].map(Number);
const heroes = values.heroes.split("/").map((team) => team.split(","));
const plan = values.trial
  ? { trial: { hero, slot, foe, mass, far, x, z, step, clock } }
  : { card: { seed: Number(values.seed), heroes } };
const path = [values.out, "wav"].join(".");
for (const line of await freshen()) console.log(line);
const moments = await heardFrom(
  {
    ...plan,
    you: Number(values.you),
    from,
    secs,
    fps: Number(values.fps),
    music: Number(values.music),
    effects: Number(values.effects),
  },
  path,
);
writeFileSync([values.out, "json"].join("."), JSON.stringify(moments));
const { wave, rate } = takeFrom(path);
const start = Math.round((Math.min(from, 2 * TICKS) / TICKS) * rate);
const cut = [wave[0].subarray(start), wave[1].subarray(start)] as const;
saveWav(path, cut);
console.log(JSON.stringify(gauge(cut)));
if (values.onto) {
  const both = ["-i", values.onto, "-i", path, "-map", "0:v", "-map", "1:a"];
  const coded = ["-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest"];
  const film = values.onto.replace(/(\.\w+)$/, "-heard$1");
  execFileSync("ffmpeg", ["-v", "error", "-y", ...both, ...coded, film]);
}
