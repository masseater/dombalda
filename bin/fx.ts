import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { launch, serve } from "#/darkroom/index.ts";

const { values, positionals: names } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", default: "out/fx" },
    ages: { type: "string", default: "0,0.05,0.1,0.2,0.4,0.8,1.6,3,6" },
    hours: { type: "string", default: "day" },
    view: { type: "string", default: "70:16:78:11:38" },
    size: { type: "string", default: "640x360" },
    cols: { type: "string", default: "3" },
    quality: { type: "string", default: "high" },
  },
});

interface Booth {
  aim(gaze: object): void;
  play(name: string): void;
  until(age: number): Promise<number>;
}

type Page = Window & { openBooth(show: object): Promise<void>; booth: Booth };

const [browser, served] = await Promise.all([launch(), serve()]);
const [width = 640, height = 360] = values.size.split("x").map(Number);
const [turn = 70, tilt = 16, far = 78, high = 11, wide = 38] = values.view.split(":").map(Number);
const gaze = { turn, tilt, far, high, wide };
const ages = values.ages.split(",").map(Number);
rmSync(values.out, { recursive: true, force: true });

for (const hour of values.hours.split(",")) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("console", (message) => {
    if (message.type() !== "debug" && message.type() !== "info") console.log(message.text());
  });
  page.on("pageerror", (error) => {
    console.log(error.stack ?? error.message);
  });
  await page.goto(served.url + "fx.html");
  await page.waitForFunction(() => "openBooth" in window);
  await page.evaluate(
    async (show) => {
      await (window as unknown as Page).openBooth(show);
    },
    { width, height, hour, quality: values.quality },
  );
  for (const name of names) {
    await page.evaluate(
      ([which, from]) => {
        const { booth } = window as unknown as Page;
        booth.aim(from);
        booth.play(which);
      },
      [name, gaze] as const,
    );
    const folder = join(values.out, `${name}-${hour}`);
    mkdirSync(folder, { recursive: true });
    let slowest = 0;
    for (const [n, age] of ages.entries()) {
      const spent = await page.evaluate(
        async (until) => await (window as unknown as Page).booth.until(until),
        age,
      );
      slowest = Math.max(slowest, spent);
      await page.screenshot({ path: join(folder, String(n).padStart(3, "0") + ".png") });
    }
    const tile = `tile=${values.cols}x${Math.ceil(ages.length / Number(values.cols))}`;
    const shots = ["-pattern_type", "glob", "-i", join(folder, "*.png")];
    const sheet = ["-vf", tile, "-frames:v", "1", `${folder}.png`];
    execFileSync("ffmpeg", ["-v", "error", "-y", ...shots, ...sheet]);
    console.log(`${folder}.png 1 枚の計算 ${slowest.toFixed(2)} ms`);
  }
  await page.close();
}
await browser.close();
await served.close();
