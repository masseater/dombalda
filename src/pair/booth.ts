import type { WebSocketRoute } from "playwright-core";
import { launch, safariVisitor } from "#/darkroom/index.ts";
import { record } from "./wiring.ts";

const WIDE = { width: 640, height: 360 };
const FLAGS = [
  "--disable-features=WebRtcHideLocalIpsWithMdns",
  "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows",
];

export type Browser = "chrome" | "safari" | "iphone";

export interface Booth {
  open(url: string): Promise<void>;
  read(code: string): Promise<unknown>;
  shot(path: string): Promise<void>;
  close(): Promise<void>;
}

export interface Outfit {
  call: ((socket: WebSocketRoute) => void) | undefined;
  flags: readonly string[];
  luggage: Readonly<Record<string, string>>;
  onFault: (message: string) => void;
}

export async function chrome({ call, flags, luggage, onFault }: Outfit): Promise<Booth> {
  const browser = await launch([...FLAGS, ...flags]);
  const page = await browser.newPage({ viewport: WIDE });
  if (call) await page.routeWebSocket(/^wss:/, call);
  await page.addInitScript(record);
  await page.addInitScript((left) => {
    if (!location.host) return;
    localStorage.setItem("dombalda.taste", JSON.stringify({ grade: "light" }));
    if (sessionStorage.getItem("dombalda.token")) return;
    for (const [key, value] of Object.entries(left)) sessionStorage.setItem(key, value);
  }, luggage);
  page.on("pageerror", ({ message }) => {
    onFault(message);
  });
  return {
    open: async (url) => {
      await page.goto(url);
    },
    read: async (code) => await page.evaluate(code),
    shot: async (path) => {
      await page.screenshot({ path });
    },
    close: async () => {
      await browser.close();
    },
  };
}

export async function safari(onPhone: boolean): Promise<Booth> {
  const visitor = await safariVisitor({ ...WIDE, ratio: 1, touch: onPhone }, onPhone);
  return {
    ...visitor,
    open: async (url) => {
      await visitor.open(url);
      await visitor.read(`(${record.toString()})()`);
    },
  };
}
