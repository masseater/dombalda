import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { launch, serve } from "#/darkroom/index.ts";

const { values } = parseArgs({
  options: {
    out: { type: "string", default: "out" },
    seed: { type: "string", default: "1" },
    heroes: { type: "string", default: "ebi,tofu,negi/gyu,kani,shiitake" },
    you: { type: "string", default: "0" },
    ticks: { type: "string", default: "300,900,1800" },
    size: { type: "string", default: "1280x720" },
    ratio: { type: "string", default: "1" },
    still: { type: "string" },
    bare: { type: "boolean", default: false },
    sheet: { type: "string" },
  },
});

function ticksOf(text: string): number[] {
  return text.split(",").flatMap((part) => {
    const [span = "", step = "1"] = part.split(":");
    const [from = 0, to = from] = span.split("-").map(Number);
    return Array.from(
      { length: Math.floor((to - from) / Number(step)) + 1 },
      (_, at) => from + at * Number(step),
    );
  });
}

interface Page {
  openFilm(cut: unknown): Promise<void>;
  openStill(plan: unknown): Promise<void>;
  film: { seek(tick: number): void };
}

const [browser, served] = await Promise.all([launch(), serve()]);
const [width = 1280, height = 720] = values.size.split("x").map(Number);
const ratio = Number(values.ratio);
const page = await browser.newPage({ viewport: { width, height } });
page.on("console", (message) => {
  if (message.type() !== "debug" && message.type() !== "info") console.log(message.text());
});
page.on("pageerror", (error) => {
  console.log(error.stack ?? error.message);
});
await page.goto(served.url + "film.html");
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
  for (const tick of ticksOf(values.ticks)) {
    await page.evaluate((at) => {
      (window as unknown as Page).film.seek(at);
    }, tick);
    const name = tick.toString().padStart(5, "0");
    await page.screenshot({ path: join(values.out, `${name}.png`) });
  }
}
await browser.close();
await served.close();
if (values.sheet) {
  const shots = ["-pattern_type", "glob", "-i", join(values.out, "[0-9]*.png")];
  const tile = ["-vf", "scale=iw/2:-1,tile=" + values.sheet, "-frames:v", "1"];
  execFileSync("ffmpeg", ["-v", "error", "-y", ...shots, ...tile, join(values.out, "sheet.png")]);
}
