import { parseArgs } from "node:util";
import {
  chromeVisitor,
  faultsOf,
  pairOf,
  perform,
  safariVisitor,
  servePublished,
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
const served = values.url ? undefined : await servePublished();
const visitor =
  values.on === "chrome"
    ? await chromeVisitor(look)
    : await safariVisitor(look, values.on === "iphone");
await visitor.open(values.url ?? served!.url);
try {
  for (const line of await perform(visitor, values.do, values.out)) console.log(line);
} finally {
  for (const fault of await faultsOf(visitor)) console.log(fault);
  await visitor.close();
  await served?.close();
}
