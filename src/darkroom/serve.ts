import type { AddressInfo } from "node:net";
import { createServer } from "vite-plus";

const root = new URL("../../", import.meta.url).pathname;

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
