import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as rest } from "node:timers/promises";
import { parseArgs } from "node:util";
import { chromeVisitor, safariVisitor, servePublished } from "#/darkroom/index.ts";

const { values } = parseArgs({
  options: {
    on: { type: "string", default: "chrome" },
    url: { type: "string" },
    limit: { type: "string", default: "300" },
    out: { type: "string", default: "out" },
    size: { type: "string", default: "1280x720" },
    ratio: { type: "string", default: "1" },
    touch: { type: "boolean", default: false },
    do: { type: "string", default: "wait:4000,shot:front" },
  },
});

function pair(text: string): [number, number] {
  const [first = 0, second = 0] = text.split("x").map(Number);
  return [first, second];
}

const [width, height] = pair(values.size);
const look = { width, height, ratio: Number(values.ratio), touch: values.touch };
setTimeout(
  () => {
    console.error(values.limit + " 秒たっても終わらない");
    process.exit(1);
  },
  Number(values.limit) * 1000,
).unref();
const served = values.url ? undefined : await servePublished();
const visitor =
  values.on === "chrome"
    ? await chromeVisitor(look)
    : await safariVisitor(look, values.on === "iphone");
mkdirSync(values.out, { recursive: true });

const deeds: Record<string, (value: string) => Promise<void>> = {
  wait: async (value) => {
    await rest(Number(value));
  },
  shot: async (value) => {
    await visitor.shot(join(values.out, `${value}.png`));
  },
  text: async (value) => {
    await visitor.text(value);
  },
  click: async (value) => {
    await visitor.click(value);
  },
  tap: async (value) => {
    await visitor.tap(...pair(value));
  },
  move: async (value) => {
    await visitor.move(...pair(value));
  },
  key: async (value) => {
    await visitor.key(value);
  },
  down: async (value) => {
    await visitor.down(value);
  },
  up: async (value) => {
    await visitor.up(value);
  },
  press: async () => {
    await visitor.press();
  },
  release: async () => {
    await visitor.release();
  },
  eval: async (value) => {
    console.log(JSON.stringify(await visitor.read(value)));
  },
};

await visitor.open(values.url ?? served!.url);
try {
  for (const step of values.do.split(/,(?=press\b|release\b|[a-z]+:)/)) {
    const [verb = "", ...more] = step.split(":");
    const deed = deeds[verb];
    if (!deed) throw new Error(`知らない動作 ${verb}。使えるのは ${Object.keys(deeds).join(" ")}`);
    await deed(more.join(":"));
  }
} finally {
  for (const fault of (await visitor.read("window.faults ?? []")) as string[]) console.log(fault);
  await visitor.close();
  await served?.close();
}
