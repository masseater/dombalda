import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { BrowserType } from "playwright-core";

const { values } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:5230/dombalda/film.html" },
    out: { type: "string", default: "out" },
    seed: { type: "string", default: "1" },
    heroes: { type: "string", default: "ebi,tofu,negi/gyu,kani,shiitake" },
    you: { type: "string", default: "0" },
    ticks: { type: "string", default: "300,900,1800" },
    size: { type: "string", default: "1280x720" },
    ratio: { type: "string", default: "1" },
    still: { type: "string" },
    bare: { type: "boolean", default: false },
  },
});

interface Page {
  openFilm(cut: unknown): Promise<void>;
  openStill(plan: unknown): Promise<void>;
  film: { seek(tick: number): void };
}

const { chromium } = createRequire("/")("playwright") as Record<string, BrowserType>;
const browser = await chromium!.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--use-webgpu-adapter=swiftshader",
    "--use-angle=swiftshader",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--disable-vulkan-surface",
    "--ignore-gpu-blocklist",
  ],
});
const [width = 1280, height = 720] = values.size.split("x").map(Number);
const ratio = Number(values.ratio);
const page = await browser.newPage({ viewport: { width, height } });
page.on("console", (message) => {
  if (message.type() !== "debug" && message.type() !== "info") console.log(message.text());
});
page.on("pageerror", (error) => {
  console.log(error.stack ?? error.message);
});
await page.goto(values.url);
await page.waitForFunction(() => "openFilm" in window);
mkdirSync(values.out, { recursive: true });
if (values.still) {
  const plans = JSON.parse(readFileSync(values.still, "utf8")) as Record<string, object>;
  for (const [name, plan] of Object.entries(plans)) {
    await page.evaluate((cut) => (window as unknown as Page).openStill(cut), {
      width,
      height,
      ratio,
      ...plan,
    });
    await page.screenshot({ path: join(values.out, `${name}.png`) });
  }
} else {
  await page.evaluate((cut) => (window as unknown as Page).openFilm(cut), {
    seed: Number(values.seed),
    heroes: values.heroes.split("/").map((team) => team.split(",")),
    you: Number(values.you),
    hud: !values.bare,
    width,
    height,
    ratio,
  });
  for (const tick of values.ticks.split(",").map(Number)) {
    await page.evaluate((at) => {
      (window as unknown as Page).film.seek(at);
    }, tick);
    const name = tick.toString().padStart(5, "0");
    await page.screenshot({ path: join(values.out, `${name}.png`) });
  }
}
await browser.close();
