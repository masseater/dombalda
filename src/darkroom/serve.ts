import { mkdtemp, rm } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, createServer, preview } from "vite-plus";

const root = new URL("../../", import.meta.url).pathname;

const WITNESS = `
window.faults = [];
for (const kind of ["error", "unhandledrejection"])
  addEventListener(kind, (event) => {
    const { reason, error, message } = event;
    const cause = reason ?? error ?? message;
    const stack = String(cause?.stack ?? "");
    faults.push(stack.includes(String(cause)) ? stack : cause + " " + stack);
  });
for (const kind of ["error", "warn"]) {
  const say = console[kind];
  console[kind] = (...words) => {
    faults.push(kind + ": " + words.join(" "));
    say.apply(console, words);
  };
}`;

const ONLY_WEBGL = 'Object.defineProperty(navigator, "gpu", { value: undefined });';

const slipped = (name: string, children: string) => ({
  name,
  transformIndexHtml: () => [{ tag: "script", children, injectTo: "head-prepend" as const }],
});
const shared = { root, logLevel: "error" } as const;
const near = { port: 0, host: "127.0.0.1" };

export interface Served {
  url: string;
  close(): Promise<void>;
}

function urlOf(address: AddressInfo | string | null, base: string): string {
  return "http://127.0.0.1:" + (address as AddressInfo).port.toString() + base;
}

export async function serve(): Promise<Served> {
  const running = process.env["URL"];
  if (running) return { url: running, close: async () => {} };
  const server = await createServer({
    ...shared,
    plugins: [slipped("witness", WITNESS)],
    server: { ...near, hmr: false, watch: null },
  });
  await server.listen();
  return {
    url: urlOf(server.httpServer!.address(), server.config.base),
    close: async () => {
      await server.close();
    },
  };
}

export async function servePublished(webgl = false): Promise<Served> {
  const outDir = await mkdtemp(join(tmpdir(), "dombalda-"));
  const plugins = [slipped("witness", WITNESS), ...(webgl ? [slipped("webgl", ONLY_WEBGL)] : [])];
  await build({ ...shared, plugins, build: { outDir, emptyOutDir: true } });
  const server = await preview({ root, logLevel: "error", preview: near, build: { outDir } });
  return {
    url: urlOf(server.httpServer.address(), server.config.base),
    close: async () => {
      await server.close();
      await rm(outDir, { recursive: true });
    },
  };
}
