import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { launch, serve } from "#/darkroom/index.ts";
import type { HeroId } from "#/rules/index.ts";

interface Wish {
  seed: number;
  heroes: [HeroId[], HeroId[]];
  you: number;
  from: number;
  secs: number;
  music: number;
  effects: number;
}

export interface Moment {
  at: number;
  score: string;
  share: number;
  done: number;
  phase: string;
  cues: string[];
  bites: { dish: string; rank: string; at: number; db: number; rate: number }[];
}

interface Heard {
  path: string;
  moments: Moment[];
  faults: string[];
}

export async function heardFrom(wish: Wish, folder: string): Promise<Heard> {
  mkdirSync(folder, { recursive: true });
  const served = await serve();
  const browser = await launch();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(0);
    await page.goto(new URL("listen.html", served.url).href);
    await page.waitForFunction(() => "recite" in window);
    const [download, moments] = await Promise.all([
      page.waitForEvent("download"),
      page.evaluate(
        async (asked) =>
          (window as unknown as { recite: (asked: Wish) => Promise<Moment[]> }).recite(asked),
        wish,
      ),
    ]);
    const path = join(folder, "match.wav");
    await download.saveAs(path);
    const faults = await page.evaluate(() => (window as unknown as { faults: string[] }).faults);
    return { path, moments, faults };
  } finally {
    await browser.close();
    await served.close();
  }
}
