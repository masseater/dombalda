import { parseArgs } from "node:util";
import { arrive, launch, leafOf, serve } from "#/darkroom/index.ts";
import { freshen } from "#/forge/index.ts";

const { values } = parseArgs({
  options: {
    size: { type: "string", default: "1920x1080" },
    ratio: { type: "string", default: "1" },
    throttle: { type: "string", default: "1" },
    seed: { type: "string", default: "1" },
    from: { type: "string", default: "1800" },
    secs: { type: "string", default: "20" },
    quality: { type: "string", default: "high" },
    webgl: { type: "boolean", default: false },
  },
});

interface Beat {
  own: number;
  whole: number;
  calls: number;
  triangles: number;
}

interface Stand {
  openFilm(take: object): Promise<void>;
  film: {
    rehearse(): Promise<number>;
    seek(tick: number): Promise<object>;
    gauge(count: number): Promise<Beat[]>;
  };
}

for (const line of await freshen()) console.log(line);
const [browser, served] = await Promise.all([launch(), serve()]);
const [width = 1920, height = 1080] = values.size.split("x").map(Number);
const page = await leafOf(browser, {
  viewport: { width, height },
  deviceScaleFactor: Number(values.ratio),
});
if (values.webgl)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "gpu", { value: undefined });
  });
await arrive(page, served.url + "film.html", "openFilm");
const camera = await page.context().newCDPSession(page);
await camera.send("Emulation.setCPUThrottlingRate", { rate: Number(values.throttle) });
const { readied, beats } = await page.evaluate(
  async ({ take, from, count }) => {
    const stand = window as unknown as Stand;
    await stand.openFilm(take);
    const readied = await stand.film.rehearse();
    await stand.film.seek(from);
    return { readied, beats: await stand.film.gauge(count) };
  },
  {
    take: {
      card: {
        seed: Number(values.seed),
        heroes: [
          ["futo", "kanjo", "kaitai"],
          ["kaitai", "futo", "kanjo"],
        ],
      },
      you: 0,
      hud: true,
      width,
      height,
      ratio: Number(values.ratio),
      quality: values.quality,
    },
    from: Number(values.from),
    count: Number(values.secs) * 60,
  },
);
await browser.close();
await served.close();

function spread(pick: (beat: Beat) => number, digits: number): string {
  const sorted = beats.map(pick).sort((a, b) => a - b);
  const at = (share: number) => sorted[Math.floor((sorted.length - 1) * share)]!.toFixed(digits);
  return `中央 ${at(0.5)} 95% ${at(0.95)} 99% ${at(0.99)} 最大 ${at(1)}`;
}

const slow = beats.flatMap((beat, at) =>
  beat.whole > 50 ? [`${(at / 60).toFixed(1)}s:${beat.whole.toFixed(0)}`] : [],
);
console.log(`${beats.length}枚 ${values.size} ${values.webgl ? "WebGL2" : "WebGPU"}`);
console.log(`支度 ${(readied / 1000).toFixed(1)} 秒`);
console.log(`全体 ms ${spread((beat) => beat.whole, 1)}`);
console.log(`手元の計算 ms ${spread((beat) => beat.own, 1)}`);
console.log(`描く回数 ${spread((beat) => beat.calls, 0)}`);
console.log(`三角形 ${spread((beat) => beat.triangles, 0)}`);
console.log(`50ms 超え ${slow.length}枚 ${slow.slice(0, 12).join(" ")}`);
