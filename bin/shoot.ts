import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { launch, serve } from "#/darkroom/index.ts";
import { HEROES } from "#/rules/index.ts";
import type { HeroId, Slot } from "#/rules/index.ts";

const { values } = parseArgs({
  options: {
    out: { type: "string", default: "out" },
    seed: { type: "string", default: "1" },
    heroes: { type: "string", default: "ebi,tofu,negi/gyu,kani,shiitake" },
    you: { type: "string", default: "0" },
    ticks: { type: "string" },
    size: { type: "string", default: "1280x720" },
    ratio: { type: "string", default: "1" },
    trial: { type: "string" },
    drama: { type: "string" },
    still: { type: "string" },
    shot: { type: "string" },
    bare: { type: "boolean", default: false },
    sheet: { type: "string" },
  },
});

const SLOTS: readonly Slot[] = ["attack", "a", "b", "ult", "dive"];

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

function trialsOf(text: string): [HeroId, Slot][] {
  return text.split(",").flatMap((part) => {
    const [who = "", slot] = part.split(":");
    const heroes = who === "all" ? HEROES : HEROES.filter((hero) => hero === who);
    const slots = SLOTS.filter((each) => slot === undefined || each === slot);
    if (heroes.length * slots.length === 0) throw new Error(`知らない具か技 ${part}`);
    return heroes.flatMap((hero) => slots.map((each): [HeroId, Slot] => [hero, each]));
  });
}

type Opening = "openFilm" | "openDrama" | "openTrial" | "openStill";

const [browser, served] = await Promise.all([launch(), serve()]);
const [width = 1280, height = 720] = values.size.split("x").map(Number);
const page = await browser.newPage({ viewport: { width, height } });
page.on("console", (message) => {
  if (message.type() !== "debug" && message.type() !== "info") console.log(message.text());
});
page.on("pageerror", (error) => {
  console.log(error.stack ?? error.message);
});
await page.goto(served.url + "film.html");
await page.waitForFunction(() => "openFilm" in window);

const take = {
  width,
  height,
  ratio: Number(values.ratio),
  hud: values.bare ? undefined : "whole",
  shot: values.shot && (JSON.parse(values.shot) as object),
};

async function open(opening: Opening, plan: object): Promise<void> {
  await page.evaluate(
    async ([name, cut]) => {
      await (window as unknown as Record<Opening, (cut: object) => Promise<void>>)[name](cut);
    },
    [opening, { ...take, ...plan }] as const,
  );
}

async function shoot(folder: string, ticks: string): Promise<void> {
  mkdirSync(folder, { recursive: true });
  for (const tick of ticksOf(ticks)) {
    await page.evaluate(async (at) => {
      const { film } = window as unknown as {
        film: { seek(tick: number): void; settled(): Promise<void> };
      };
      film.seek(at);
      await film.settled();
    }, tick);
    await page.screenshot({ path: join(folder, `${tick.toString().padStart(5, "0")}.png`) });
  }
  if (!values.sheet) return;
  const shots = ["-pattern_type", "glob", "-i", join(folder, "[0-9]*.png")];
  const tile = ["-vf", "scale=iw/2:-1,tile=" + values.sheet, "-frames:v", "1"];
  execFileSync("ffmpeg", ["-v", "error", "-y", ...shots, ...tile, `${folder}.png`]);
}

function planIn(path: string): object {
  return JSON.parse(readFileSync(path, "utf8")) as object;
}

if (values.still) {
  mkdirSync(values.out, { recursive: true });
  for (const [name, plan] of Object.entries(planIn(values.still))) {
    await open("openStill", plan as object);
    await page.screenshot({ path: join(values.out, `${name}.png`) });
  }
} else if (values.trial) {
  for (const [hero, slot] of trialsOf(values.trial)) {
    await open("openTrial", { trial: [hero, slot], hud: undefined });
    await shoot(join(values.out, `${hero}-${slot}`), values.ticks ?? "60-102:6");
  }
} else if (values.drama) {
  await open("openDrama", { drama: planIn(values.drama) });
  await shoot(values.out, values.ticks ?? "30,90,150");
} else {
  await open("openFilm", {
    seed: Number(values.seed),
    heroes: values.heroes.split("/").map((team) => team.split(",")),
    you: Number(values.you),
  });
  await shoot(values.out, values.ticks ?? "300,900,1800");
}
await browser.close();
await served.close();
