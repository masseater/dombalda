import { createServer } from "node:http";
import type { IncomingMessage } from "node:http";
import { text } from "node:stream/consumers";
import { parseArgs } from "node:util";
import { chromeVisitor, faultsOf, pairOf, perform, servePublished } from "#/darkroom/index.ts";

const { values } = parseArgs({
  options: {
    seat: { type: "string", default: "1" },
    do: { type: "string" },
    url: { type: "string" },
    out: { type: "string", default: "out" },
    size: { type: "string", default: "640x360" },
    ratio: { type: "string", default: "1" },
    touch: { type: "boolean", default: false },
    frame: { type: "string", default: "50" },
  },
});
const port = 4190 + Number(values.seat);

async function sit(): Promise<void> {
  const [width, height] = pairOf(values.size);
  const look = { width, height, ratio: Number(values.ratio), touch: values.touch };
  const served = values.url ? undefined : await servePublished();
  const visitor = await chromeVisitor(look, Number(values.frame));
  await visitor.open(values.url ?? served!.url);
  const obey = async (request: IncomingMessage) => {
    const script = await text(request);
    if (script === "leave") {
      server.close();
      await visitor.close();
      await served?.close();
      return ["席を立った"];
    }
    const told = await perform(visitor, script, values.out);
    return [...told, ...(await faultsOf(visitor))];
  };
  const server = createServer((request, response) => {
    obey(request).then(
      (told) => response.end(told.join("\n")),
      (cause: unknown) => response.writeHead(500).end(String(cause)),
    );
  });
  server.requestTimeout = 0;
  server.listen(port, "127.0.0.1", () => {
    console.log(`席 ${values.seat} に着いた`);
  });
}

if (values.do === undefined) await sit();
else {
  const answer = await fetch(`http://127.0.0.1:${port}`, { method: "POST", body: values.do });
  console.log(await answer.text());
  process.exitCode = answer.ok ? 0 : 1;
}
