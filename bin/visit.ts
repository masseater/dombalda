import { parseArgs } from "node:util";
import {
  chromeVisitor,
  faultsOf,
  pairOf,
  perform,
  safariVisitor,
  servePublished,
  webkitVisitor,
} from "#/darkroom/index.ts";

const { values } = parseArgs({
  options: {
    on: { type: "string", default: "chrome" },
    url: { type: "string" },
    limit: { type: "string", default: "300" },
    out: { type: "string", default: "out" },
    size: { type: "string", default: "1280x720" },
    ratio: { type: "string", default: "1" },
    touch: { type: "boolean", default: false },
    frame: { type: "string" },
    webgl: { type: "boolean", default: false },
    do: { type: "string", default: "wait:4000,shot:front" },
  },
});

const [width, height] = pairOf(values.size);
const look = { width, height, ratio: Number(values.ratio), touch: values.touch };
setTimeout(
  () => {
    console.error(values.limit + " 秒たっても終わらない");
    process.exit(1);
  },
  Number(values.limit) * 1000,
).unref();
const served = values.url ? undefined : await servePublished(values.webgl);
const visitor = await {
  chrome: async () => await chromeVisitor(look, values.frame ? Number(values.frame) : undefined),
  webkit: async () => await webkitVisitor(look),
  safari: async () => await safariVisitor(look, false),
  iphone: async () => await safariVisitor(look, true),
}[values.on as "chrome"]();
await visitor.open(values.url ?? served!.url);
try {
  for (const line of await perform(visitor, values.do, values.out)) console.log(line);
} finally {
  for (const fault of await faultsOf(visitor)) console.log(fault);
  await visitor.close();
  await served?.close();
}
