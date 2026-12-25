import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { launch, serve } from "#/darkroom/index.ts";
import { FRAMES, PLANES, spread, type BookName } from "#/smoke/index.ts";

interface Page {
  openKiln(name: BookName, cells: number, res: number): Promise<void>;
  nextFrame(frame: number, seen: boolean): Promise<string>;
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    cells: { type: "string", default: "192" },
    res: { type: "string", default: "192" },
    every: { type: "string", default: "1" },
    until: { type: "string", default: String(FRAMES) },
    cols: { type: "string", default: "8" },
    quality: { type: "string", default: "84" },
    out: { type: "string", default: "public/fx" },
  },
});
const [cells, res, every, until, cols] = [
  values.cells,
  values.res,
  values.every,
  values.until,
  values.cols,
].map(Number) as [number, number, number, number, number];

function encoded(sheet: Uint8Array, wide: number, high: number, file: string): void {
  const size = ["-size", `${wide}x${high}`, "-depth", "8", "gray:-"];
  const best = ["-quality", values.quality, "-define", "webp:method=6"];
  execFileSync("convert", [...size, ...best, file], { input: sheet });
}

mkdirSync(values.out, { recursive: true });
const served = await serve();
const browser = await launch();
for (const name of positionals as BookName[]) {
  const page = await browser.newPage();
  page.on("console", (message) => {
    if (message.type() !== "info") console.log(message.text());
  });
  page.on("pageerror", (error) => {
    console.log(error.stack ?? error.message);
  });
  await page.goto(served.url + "kiln.html");
  await page.waitForFunction(() => "openKiln" in window);
  await page.evaluate(
    async ([book, n, size]) => {
      await (window as unknown as Page).openKiln(book, n, size);
    },
    [name, cells, res] as const,
  );
  const started = Date.now();
  const seen = Math.ceil(until / every);
  const [wide, high] = [cols * res, Math.ceil(seen / cols) * res];
  const sheet = new Uint8Array(wide * high * PLANES);
  for (let frame = 0; frame < until; frame++) {
    const wanted = frame % every === 0;
    const sent = await page.evaluate(
      async ([at, look]) => await (window as unknown as Page).nextFrame(at, look),
      [frame, wanted] as const,
    );
    if (!wanted) continue;
    const taken = spread(Buffer.from(sent, "base64"), res);
    const k = frame / every;
    const [left, top] = [(k % cols) * res, Math.floor(k / cols) * res];
    for (let plane = 0; plane < PLANES; plane++)
      for (let y = 0; y < res; y++)
        for (let x = 0; x < res; x++)
          sheet[(plane * high + top + y) * wide + left + x] =
            taken[(y * res + x) * PLANES + plane]!;
  }
  const file = join(values.out, `${name}.webp`);
  encoded(sheet, wide, high * PLANES, file);
  console.log(`${file} ${((Date.now() - started) / 1000).toFixed(0)} 秒`);
  await page.close();
}
await browser.close();
await served.close();
