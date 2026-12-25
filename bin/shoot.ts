import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { arrive, launch, leafOf, serve } from "#/darkroom/index.ts";
import { freshen } from "#/forge/index.ts";
import { HEROES } from "#/rules/index.ts";
import type { HeroId, Slot } from "#/rules/index.ts";

const { values } = parseArgs({
  options: {
    out: { type: "string", default: "out" },
    seed: { type: "string", default: "1" },
    heroes: { type: "string", default: "futo,kanjo,kaitai/kaitai,futo,kanjo" },
    you: { type: "string", default: "0" },
    ticks: { type: "string" },
    size: { type: "string", default: "1280x720" },
    hour: { type: "string" },
    clock: { type: "string", default: "0" },
    quality: { type: "string", default: "high" },
    trial: { type: "string" },
    mass: { type: "string", default: "1500" },
    far: { type: "string", default: "40" },
    at: { type: "string", default: "-30x0" },
    step: { type: "string", default: "0" },
    clip: { type: "string" },
    fps: { type: "string", default: "30" },
    part: { type: "string", default: "0/1" },
    sheet: { type: "string" },
    view: { type: "string" },
    hud: { type: "boolean", default: false },
  },
});

const SLOTS: readonly Slot[] = ["attack", "a", "b", "ult", "leap"];
const DRIVES = ["idle", "walk", "eat", "hurt", "flung", "fall", "break"] as const;
type Deed = Slot | (typeof DRIVES)[number];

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

function rivalOf(deed: Deed, n: number): HeroId {
  return DRIVES.some((each) => each === deed) ? "futo" : HEROES[(n + 1) % HEROES.length]!;
}

function trialsOf(text: string): [HeroId, Deed, HeroId][] {
  return text.split(",").flatMap((part) => {
    const [who = "", slot, foe] = part.split(":");
    const heroes = HEROES.filter((hero) => who === "all" || hero === who);
    const all = !slot || slot === "all";
    const slots: Deed[] = all ? [...SLOTS] : [...SLOTS, ...DRIVES].filter((each) => each === slot);
    if (heroes.length * slots.length === 0) throw new Error(`知らない巨獣か技 ${part}`);
    return heroes.flatMap((hero, n) =>
      slots.map((each): [HeroId, Deed, HeroId] => [
        hero,
        each,
        HEROES.find((id) => id === foe) ?? rivalOf(each, n),
      ]),
    );
  });
}

for (const line of await freshen()) console.log(line);
const [browser, served] = await Promise.all([launch(), serve()]);
const [width = 1280, height = 720] = values.size.split("x").map(Number);
const page = await leafOf(browser, { viewport: { width, height } });

const [turn = 90, tilt = 8, far = 2.8, aim = 0.5, wide = 34] = (values.view ?? "")
  .split(":")
  .filter(Boolean)
  .map(Number);
const orbit = values.view ? { turn, tilt, far, aim, wide } : undefined;
const take = { width, height, hour: values.hour, quality: values.quality, orbit, hud: values.hud };

async function open(plan: object): Promise<void> {
  await arrive(page, served.url + "film.html", "openFilm");
  await page.evaluate(
    async (cut) => {
      await (window as unknown as { openFilm(cut: object): Promise<void> }).openFilm(cut);
    },
    { ...take, ...plan },
  );
}

type Verb = "seek" | "skip" | "roll";

async function moved(verb: Verb, ...given: number[]): Promise<object> {
  return await page.evaluate(
    async ([name, values]) => {
      const { film } = window as unknown as {
        film: Record<Verb, (...values: number[]) => Promise<object>>;
      };
      return await film[name](...values);
    },
    [verb, given] as const,
  );
}

function fresh(folder: string): void {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
}

async function shoot(folder: string, ticks: string): Promise<void> {
  fresh(folder);
  for (const tick of ticksOf(ticks)) {
    console.log(JSON.stringify(await moved("seek", tick)));
    await page.screenshot({ path: join(folder, `${String(tick).padStart(5, "0")}.png`) });
  }
  if (!values.sheet) return;
  const shots = ["-pattern_type", "glob", "-i", join(folder, "[0-9]*.png")];
  const tile = ["-vf", "scale=iw/2:-1,tile=" + values.sheet, "-frames:v", "1"];
  execFileSync("ffmpeg", ["-v", "error", "-y", ...shots, ...tile, `${folder}.png`]);
}

async function film(folder: string, clip: string): Promise<void> {
  fresh(folder);
  const [from = 0, secs = 4] = clip.split("+").map(Number);
  const fps = Number(values.fps);
  const [part = 0, parts = 1] = values.part.split("/").map(Number);
  const [first = 0, last = 0] = [part, part + 1].map((n) => Math.floor((secs * fps * n) / parts));
  await moved("seek", from);
  await moved("skip", first, 1 / fps);
  for (let frame = first; frame < last; frame++) {
    await moved("roll", 1 / fps);
    const path = join(folder, `${String(frame).padStart(5, "0")}.jpg`);
    await page.screenshot({ path, type: "jpeg", quality: 94 });
  }
  if (parts > 1) return;
  const shots = ["-framerate", values.fps, "-i", join(folder, "%05d.jpg")];
  const coded = ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "17", "-preset", "medium"];
  execFileSync("ffmpeg", ["-v", "error", "-y", ...shots, ...coded, `${folder}.mp4`]);
}

async function act(folder: string, ticks: string): Promise<void> {
  if (values.clip) await film(folder, values.clip);
  else await shoot(folder, ticks);
}

if (values.trial) {
  const [x = 0, z = 0] = values.at.split("x").map(Number);
  for (const [hero, slot, foe] of trialsOf(values.trial)) {
    const [mass, far, step] = [Number(values.mass), Number(values.far), Number(values.step)];
    const clock = Number(values.clock);
    await open({ you: 0, trial: { hero, slot, foe, mass, far, x, z, step, clock } });
    await act(join(values.out, `${hero}-${slot}`), values.ticks ?? "12-57:5");
  }
} else {
  const heroes = values.heroes.split("/").map((team) => team.split(","));
  await open({ you: Number(values.you), card: { seed: Number(values.seed), heroes } });
  await act(values.out, values.ticks ?? "900,1800,3600");
}
await browser.close();
await served.close();
