import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { launch, serve } from "#/darkroom/index.ts";

const { values } = parseArgs({
  options: {
    out: { type: "string", default: "out" },
    size: { type: "string", default: "1280x720" },
    ratio: { type: "string", default: "1" },
    touch: { type: "boolean", default: false },
    do: { type: "string", default: "wait:4000,shot:front" },
  },
});

const [browser, served] = await Promise.all([launch(), serve()]);
const [width = 1280, height = 720] = values.size.split("x").map(Number);
const page = await browser.newPage({
  viewport: { width, height },
  deviceScaleFactor: Number(values.ratio),
  hasTouch: values.touch,
  isMobile: values.touch,
});
page.on("console", (message) => {
  if (message.type() === "error" || message.type() === "warning") console.log(message.text());
});
page.on("pageerror", (error) => {
  console.log(error.stack ?? error.message);
});
mkdirSync(values.out, { recursive: true });
await page.goto(served.url);

const deeds: Record<string, (value: string) => Promise<unknown>> = {
  wait: async (value) => {
    await page.waitForTimeout(Number(value));
  },
  shot: async (value) => {
    await page.screenshot({ path: join(values.out, `${value}.png`) });
  },
  text: async (value) => {
    await page.getByText(value, { exact: true }).first().click();
  },
  click: async (value) => {
    await page.click(value);
  },
  tap: async (value) => {
    const [x = 0, y = 0] = value.split("x").map(Number);
    await page.mouse.click(x, y);
  },
  move: async (value) => {
    const [x = 0, y = 0] = value.split("x").map(Number);
    await page.mouse.move(x, y);
  },
  key: async (value) => {
    await page.keyboard.press(value);
  },
  down: async (value) => {
    await page.keyboard.down(value);
  },
  up: async (value) => {
    await page.keyboard.up(value);
  },
  press: async () => {
    await page.mouse.down();
  },
  release: async () => {
    await page.mouse.up();
  },
  eval: async (value) => {
    console.log(JSON.stringify(await page.evaluate(value)));
  },
};
for (const step of values.do.split(",")) {
  const [verb = "", ...rest] = step.split(":");
  const deed = deeds[verb];
  if (!deed) throw new Error(`知らない動作 ${verb}。使えるのは ${Object.keys(deeds).join(" ")}`);
  await deed(rest.join(":"));
}
await browser.close();
await served.close();
