import type { Browser, Page, WebSocketRoute } from "playwright-core";
import { launch } from "#/darkroom/index.ts";
import { inflated } from "#/wire/index.ts";
import { record } from "./wiring.ts";
import type { Wiring } from "./wiring.ts";

const FLAGS = [
  "--disable-features=WebRtcHideLocalIpsWithMdns",
  "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows",
];
const LIGHT = JSON.stringify({ grade: "light" });

export interface Save {
  stage: string;
  tick: number;
  host: number;
  linked: number[];
  result: string;
}

interface Stored {
  stage: string;
  host: number;
  chairs: { card: { id: number; human: boolean; linked: boolean } }[];
  world?: { tick: number; flow: object; heroes: { price: number; painted: number }[] };
}

export interface Wire {
  ways: string;
  round: number;
  sent: number;
  got: number;
  at: number;
}

interface Opening {
  name: string;
  url: string;
  call: ((socket: WebSocketRoute) => void) | undefined;
  kept: string | undefined;
}

export class Seat {
  readonly name: string;
  readonly page: Page;
  readonly #browser: Browser;
  readonly #url: string;

  private constructor(name: string, browser: Browser, page: Page, url: string) {
    this.name = name;
    this.page = page;
    this.#browser = browser;
    this.#url = url;
  }

  static async open({ name, url, call, kept }: Opening): Promise<Seat> {
    const browser = await launch(FLAGS);
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    if (call) await page.routeWebSocket(/^wss:/, call);
    await page.addInitScript(record);
    await page.addInitScript(
      ([light, token, left]) => {
        if (!location.host) return;
        localStorage.setItem("dombalda.taste", light);
        if (!left || sessionStorage.getItem("dombalda.token")) return;
        sessionStorage.setItem("dombalda.token", token);
        sessionStorage.setItem("dombalda.kept", left);
      },
      [LIGHT, name, kept ?? ""] as const,
    );
    page.on("pageerror", (error) => {
      console.log(name, error.message);
    });
    return new Seat(name, browser, page, url);
  }

  async go(code = ""): Promise<void> {
    await this.page.goto(this.#url + (code && "#" + code));
  }

  async press(words: string): Promise<void> {
    await this.page.getByText(words, { exact: true }).first().dispatchEvent("click");
  }

  async sees(selector: string, secs: number): Promise<void> {
    await this.page
      .locator(selector)
      .first()
      .waitFor({ state: "attached", timeout: secs * 1000 });
  }

  async says(selector: string): Promise<string> {
    return (await this.page.locator(selector).allTextContents()).join(" ");
  }

  async record(): Promise<string | undefined> {
    return (await this.page.evaluate(() => sessionStorage.getItem("dombalda.kept"))) ?? undefined;
  }

  async kept(): Promise<Save | undefined> {
    const text = await this.record();
    if (!text) return undefined;
    const { save } = JSON.parse(text) as { save: string };
    const opened = await inflated(Uint8Array.from(Buffer.from(save, "base64")));
    const { stage, host, chairs, world } = JSON.parse(opened) as Stored;
    const linked = chairs.filter(({ card }) => card.human && card.linked);
    return {
      stage,
      host,
      tick: world?.tick ?? 0,
      linked: linked.map(({ card }) => card.id),
      result: JSON.stringify([
        world?.flow,
        world?.heroes.map((hero) => [hero.price, hero.painted]),
      ]),
    };
  }

  async until(what: string, secs: number, good: (save: Save) => boolean): Promise<Save> {
    const limit = performance.now() + secs * 1000;
    for (;;) {
      const save = await this.kept();
      if (save && good(save)) return save;
      if (performance.now() > limit) {
        const seen = JSON.stringify({ ...save, result: undefined });
        throw new Error(`${this.name} ${what} ${seen}`);
      }
      await this.page.waitForTimeout(50);
    }
  }

  async wiring(): Promise<Omit<Wiring, "wires">> {
    return await this.page.evaluate(() => {
      const { made, found, joined, arrivals } = (window as unknown as { wiring: Wiring }).wiring;
      return { made, found, joined, arrivals };
    });
  }

  async wires(): Promise<Wire[]> {
    return await this.page.evaluate(async () => {
      const { wires } = (window as unknown as { wiring: Wiring }).wiring;
      const live = wires.filter((wire) => wire.connectionState === "connected");
      return await Promise.all(
        live.map(async (wire) => {
          const all: Record<string, unknown>[] = [];
          (await wire.getStats()).forEach((each: Record<string, unknown>) => all.push(each));
          const transport = all.find((each) => each["type"] === "transport");
          const pair = all.find((each) => each["id"] === transport?.["selectedCandidatePairId"]);
          const way = (end: string) =>
            String(all.find((each) => each["id"] === pair?.[end])?.["candidateType"]);
          return {
            ways: way("localCandidateId") + "-" + way("remoteCandidateId"),
            round: Number(pair?.["currentRoundTripTime"]) * 1000,
            sent: Number(pair?.["bytesSent"]),
            got: Number(pair?.["bytesReceived"]),
            at: performance.now(),
          };
        }),
      );
    });
  }

  async close(): Promise<void> {
    await this.#browser.close();
  }
}
