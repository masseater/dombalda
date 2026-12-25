import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { launch, serve } from "#/darkroom/index.ts";
import { freshen } from "#/forge/index.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", default: "out/bench.png" },
    views: { type: "string", default: "30:12:60:11,90:8:60:11,180:12:60:11,300:20:60:11" },
    size: { type: "string", default: "960x640" },
    cols: { type: "string", default: "2" },
    hour: { type: "string", default: "day" },
    gap: { type: "string", default: "40" },
    level: { type: "string", default: "0" },
    stage: { type: "string", default: "-1" },
    foe: { type: "boolean", default: false },
    bare: { type: "boolean", default: false },
  },
});

for (const line of await freshen(positionals)) console.log(line);
const [browser, served] = await Promise.all([launch(), serve()]);
const [width = 960, height = 640] = values.size.split("x").map(Number);
const page = await browser.newPage({ viewport: { width, height } });
page.on("console", (message) => {
  if (message.type() !== "debug" && message.type() !== "info") console.log(message.text());
});
page.on("pageerror", (error) => {
  console.log(error.stack ?? error.message);
});
await page.goto(served.url + "bench.html");
await page.waitForFunction(() => "openBench" in window);
const show = {
  width,
  height,
  models: positionals,
  hour: values.hour,
  gap: Number(values.gap),
  level: Number(values.level),
  stage: Number(values.stage),
  foe: values.foe,
  scale: !values.bare,
};
await page.evaluate(async (plan) => {
  await (window as unknown as { openBench(plan: object): Promise<void> }).openBench(plan);
}, show);
const folder = values.out.replace(/\.\w+$/, "") + ".views";
rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });
mkdirSync(dirname(values.out), { recursive: true });
const views = values.views.split(",");
for (const [n, view] of views.entries()) {
  const [turn = 0, tilt = 10, far = 60, high = 11, x = 0, z = 0, wide = 30] = view
    .split(":")
    .map(Number);
  await page.evaluate(
    async (gaze) => {
      await (window as unknown as { bench: { look(gaze: object): Promise<void> } }).bench.look(
        gaze,
      );
    },
    { turn, tilt, far, high, x, z, wide },
  );
  await page.screenshot({ path: join(folder, String(n).padStart(2, "0") + ".png") });
}
await browser.close();
await served.close();
const rows = Math.ceil(views.length / Number(values.cols));
const shots = ["-pattern_type", "glob", "-i", join(folder, "*.png")];
const tile = ["-vf", `tile=${values.cols}x${rows}`, "-frames:v", "1", values.out];
execFileSync("ffmpeg", ["-v", "error", "-y", ...shots, ...tile]);
