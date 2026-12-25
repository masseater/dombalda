import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { arrive, launch, leafOf, serve } from "#/darkroom/index.ts";

export interface Moment {
  at: number;
  tick: number;
  phase: string;
  cues: string[];
  bites: { dish: string; rank: string; at: number; db: number; rate: number }[];
}

export async function heardFrom(wish: object, path: string): Promise<Moment[]> {
  mkdirSync(dirname(path), { recursive: true });
  const [served, browser] = await Promise.all([serve(), launch()]);
  try {
    const page = await leafOf(browser);
    await arrive(page, new URL("listen.html", served.url).href, "recite");
    const [download, moments] = await Promise.all([
      page.waitForEvent("download"),
      page.evaluate(
        async (asked) =>
          (window as unknown as { recite: (asked: object) => Promise<Moment[]> }).recite(asked),
        wish,
      ),
    ]);
    await download.saveAs(path);
    return moments;
  } finally {
    await browser.close();
    await served.close();
  }
}
