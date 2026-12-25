import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { launch, serve } from "#/darkroom/index.ts";
import { Pace, STORYBOARD } from "#/reel/index.ts";
import type { Cut } from "#/reel/index.ts";

const { values } = parseArgs({
  options: {
    out: { type: "string", default: "out/reel" },
    only: { type: "string" },
    part: { type: "string", default: "0" },
    parts: { type: "string", default: "1" },
    size: { type: "string", default: "1920x1080" },
    ratio: { type: "string", default: "1" },
    fps: { type: "string", default: "60" },
  },
});
const [width = 1920, height = 1080] = values.size.split("x").map(Number);
const fps = Number(values.fps);
const parts = Number(values.parts);

function mine(): Cut[] {
  if (values.only) return STORYBOARD.filter((cut) => values.only!.split(",").includes(cut.name));
  const loads = Array.from({ length: parts }, () => 0);
  const heavy = [...STORYBOARD].sort((a, b) => b.secs - a.secs);
  return heavy.filter((cut) => {
    const least = loads.indexOf(Math.min(...loads));
    loads[least]! += cut.secs + 4;
    return least === Number(values.part);
  });
}

type Reel = Record<"openFilm" | "openDrama", (take: object) => Promise<void>> & {
  film: { seek(tick: number): void; roll(span: number, speed?: number): void };
};

mkdirSync(values.out, { recursive: true });
const [browser, served] = await Promise.all([launch(), serve()]);
for (const cut of mine()) {
  const pace = new Pace(cut.gears);
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: Number(values.ratio),
  });
  page.on("pageerror", (error) => {
    throw error;
  });
  const camera = await page.context().newCDPSession(page);
  await page.goto(served.url + "film.html");
  await page.waitForFunction(() => "openFilm" in window);
  await page.evaluate(
    async ([take, from]) => {
      const reel = window as unknown as Reel;
      await ("drama" in take ? reel.openDrama(take) : reel.openFilm(take));
      reel.film.seek(from);
    },
    [
      {
        width,
        height,
        ratio: Number(values.ratio),
        hud: cut.hud ?? false,
        track: cut.track,
        ...(cut.drama ? { drama: cut.drama } : cut.match),
      },
      pace.opening(cut.land),
    ] as const,
  );
  const file = join(values.out, `${cut.name}.mp4`);
  const input = ["-f", "image2pipe", "-c:v", "mjpeg", "-framerate", values.fps, "-i", "-"];
  const code = ["-c:v", "libx264", "-preset", "medium", "-crf", "12", "-pix_fmt", "yuv420p"];
  const press = spawn("ffmpeg", ["-v", "error", "-y", ...input, ...code, file], {
    stdio: ["pipe", "inherit", "inherit"],
  });
  const closed = once(press, "close");
  for (let frame = 0; frame < Math.round(cut.secs * fps); frame++) {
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
    if (!press.stdin.write(Buffer.from(data, "base64"))) await once(press.stdin, "drain");
  }
  press.stdin.end();
  await closed;
  await page.close();
  console.log(file);
}
await browser.close();
await served.close();
