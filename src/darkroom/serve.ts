import type { AddressInfo } from "node:net";
import { createServer } from "vite-plus";

const root = new URL("../../", import.meta.url).pathname;

const WITNESS = `
window.faults = [];
for (const kind of ["error", "unhandledrejection"])
  addEventListener(kind, (event) => {
    const { reason, error, message } = event;
    faults.push(String((reason ?? error)?.stack ?? reason ?? message));
  });
for (const kind of ["error", "warn"]) {
  const say = console[kind];
  console[kind] = (...words) => {
    faults.push(kind + ": " + words.join(" "));
    say.apply(console, words);
  };
}`;

export interface Served {
  url: string;
  close(): Promise<void>;
}

export async function serve(): Promise<Served> {
  const running = process.env["URL"];
  if (running) return { url: running, close: async () => {} };
  const server = await createServer({
    root,
    logLevel: "error",
    server: { port: 0, host: "127.0.0.1", hmr: false, watch: null },
    plugins: [
      {
        name: "witness",
        transformIndexHtml: () => [
          { tag: "script", children: WITNESS, injectTo: "head-prepend" as const },
        ],
      },
    ],
  });
  await server.listen();
  const { port } = server.httpServer!.address() as AddressInfo;
  return {
    url: "http://127.0.0.1:" + port.toString() + server.config.base,
    close: async () => {
      await server.close();
    },
  };
}
