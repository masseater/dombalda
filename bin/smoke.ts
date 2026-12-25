import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { arrive, launch, leafOf, serve } from "#/darkroom/index.ts";
import {
  drawMark,
  FRAMES,
  MARK_PLANES,
  MARK_SIDE,
  MARKS,
  PLANES,
  spread,
  type BookName,
} from "#/smoke/index.ts";

interface Page {
  openKiln(name: BookName, cells: number, res: number): Promise<void>;
  nextFrame(seen: boolean): Promise<string>;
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

function stamped(): void {
  const wide = MARK_SIDE * MARKS.length;
  const sheet = new Uint8Array(wide * MARK_SIDE * MARK_PLANES);
  MARKS.forEach((mark, at) => {
    const drawn = drawMark(mark);
    for (let plane = 0; plane < MARK_PLANES; plane++)
      for (let y = 0; y < MARK_SIDE; y++)
        for (let x = 0; x < MARK_SIDE; x++)
          sheet[(plane * MARK_SIDE + y) * wide + at * MARK_SIDE + x] =
            drawn[(y * MARK_SIDE + x) * MARK_PLANES + plane]!;
  });
  encoded(sheet, wide, MARK_SIDE * MARK_PLANES, join(values.out, "scars.webp"));
}

mkdirSync(values.out, { recursive: true });
if (positionals.includes("scars")) stamped();
const books = positionals.filter((name) => name !== "scars") as BookName[];
if (!books.length) process.exit(0);
const served = await serve();
const browser = await launch();
for (const name of books) {
  const page = await leafOf(browser);
  await arrive(page, served.url + "kiln.html", "openKiln");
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
      async (look) => await (window as unknown as Page).nextFrame(look),
      wanted,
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
