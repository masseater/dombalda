import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Page } from "playwright-core";
import { launch, serve } from "#/darkroom/index.ts";
import { Pace, storyboard } from "#/reel/index.ts";
import type { Cut, Score } from "#/reel/index.ts";

const { values } = parseArgs({
  options: {
    out: { type: "string", default: "out/reel" },
    score: { type: "string", default: "/mnt/project-files/dombalda/sound/trailer.json" },
    only: { type: "string" },
    part: { type: "string", default: "0" },
    parts: { type: "string", default: "1" },
    size: { type: "string", default: "1920x1080" },
    ratio: { type: "string", default: "1" },
    fps: { type: "string", default: "60" },
    still: { type: "string" },
    song: { type: "string" },
  },
});
const [width = 1920, height = 1080] = values.size.split("x").map(Number);
const fps = Number(values.fps);
const ratio = Number(values.ratio);
const PHONE = { width: 390, height: 844 };

type Reel = Window & {
  openCut(cutting: object): Promise<void>;
  film: {
    seek(tick: number): void;
    settled(): Promise<void>;
    roll(span: number, speed?: number): void;
  };
};

function mine(cuts: readonly Cut[]): Cut[] {
  if (values.only) {
    const names = values.only.split(",");
    return cuts.filter(({ name }) => names.some((each) => name.startsWith(each)));
  }
  const loads = Array.from({ length: Number(values.parts) }, () => 0);
  return cuts
    .toSorted((a, b) => b.to - b.from - (a.to - a.from))
    .filter((cut) => {
      const least = loads.indexOf(Math.min(...loads));
      loads[least]! += cut.to - cut.from + 4;
      return least === Number(values.part);
    });
}

function takesOf(cut: Cut): object[] {
  const source = cut.drama ? { drama: cut.drama } : { match: cut.match };
  if (!cut.phones) return [{ width, height, ratio, hud: cut.hud, track: cut.track, ...source }];
  const zoom = (height * 0.86) / PHONE.height;
  return cut.phones.map((you) => ({
    ...PHONE,
    ratio,
    zoom,
    hud: "whole",
    match: { ...cut.match, you },
  }));
}

async function setUp(page: Page, cut: Cut, pace: Pace): Promise<void> {
  await page.goto(served.url + "film.html");
  await page.waitForFunction(() => "openCut" in window);
  await page.evaluate(
    async ([cutting, tick]) => {
      const reel = window as unknown as Reel;
      await reel.openCut(cutting);
      reel.film.seek(tick);
      await reel.film.settled();
    },
    [
      { takes: takesOf(cut), captions: cut.captions ?? [], from: cut.from },
      pace.opening(cut.from, cut.land),
    ] as const,
  );
}

async function shoot(page: Page, cut: Cut, take: (picture: Buffer) => Promise<void>) {
  const pace = new Pace(cut.gears);
  const camera = await page.context().newCDPSession(page);
  await setUp(page, cut, pace);
  const [first, last] = [Math.round(cut.from * fps), Math.round(cut.to * fps)];
  for (let frame = first; frame < last; frame++) {
    await page.evaluate(
      async ([span, speed]) => {
        (window as unknown as Reel).film.roll(span, speed);
        await new Promise(requestAnimationFrame);
      },
      [1000 / fps, pace.speed((frame + 0.5) / fps)] as const,
    );
    const { data } = await camera.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 97,
      optimizeForSpeed: true,
    });
    await take(Buffer.from(data, "base64"));
  }
}

async function film(page: Page, cut: Cut): Promise<string> {
  const file = join(values.out, `${cut.name}.mp4`);
  const input = ["-f", "image2pipe", "-c:v", "mjpeg", "-framerate", values.fps, "-i", "-"];
  const code = ["-c:v", "libx264", "-preset", "medium", "-crf", "12", "-pix_fmt", "yuv420p"];
  const press = spawn("ffmpeg", ["-v", "error", "-y", ...input, ...code, file], {
    stdio: ["pipe", "inherit", "inherit"],
  });
  const closed = once(press, "close");
  await shoot(page, cut, async (picture) => {
    if (!press.stdin.write(picture)) await once(press.stdin, "drain");
  });
  press.stdin.end();
  await closed;
  return file;
}

async function stills(page: Page, cut: Cut): Promise<string> {
  let count = 0;
  await shoot(page, cut, async (picture) => {
    const name = `${cut.name}-${count.toString().padStart(3, "0")}.jpg`;
    if (count++ % Number(values.still) === 0) writeFileSync(join(values.out, name), picture);
    await Promise.resolve();
  });
  return cut.name;
}

function joined(cuts: readonly Cut[], song: string): string {
  const [list, file] = [join(values.out, "cuts.txt"), join(values.out, "trailer.mp4")];
  writeFileSync(list, cuts.map(({ name }) => "file '" + name + ".mp4'\n").join(""));
  const input = [
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    list,
    "-i",
    song,
    "-map",
    "0:v",
    "-map",
    "1:a",
  ];
  const picture = ["-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p"];
  const sound = ["-c:a", "aac", "-b:a", "320k", "-shortest", "-movflags", "+faststart"];
  execFileSync("ffmpeg", ["-v", "error", "-y", ...input, ...picture, ...sound, file]);
  return file;
}

const score = JSON.parse(readFileSync(values.score, "utf8")) as Score;
const cuts = storyboard(score);
mkdirSync(values.out, { recursive: true });
if (values.song) {
  console.log(joined(cuts, values.song));
  process.exit();
}
const [browser, served] = await Promise.all([launch(), serve()]);
for (const cut of mine(cuts)) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: ratio,
  });
  page.on("pageerror", (error) => {
    throw error;
  });
  console.log(await (values.still ? stills(page, cut) : film(page, cut)));
  await page.close();
}
await browser.close();
await served.close();
