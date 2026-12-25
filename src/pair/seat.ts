import { setTimeout as rest } from "node:timers/promises";
import { inflated } from "#/wire/index.ts";
import type { Booth } from "./booth.ts";
import type { Wiring } from "./wiring.ts";

const LOOK_EVERY = 50;
const NOTE = ".front .machine-note";
const SEEKING = "鍋を探している";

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

export class Seat {
  readonly name: string;
  readonly #booth: Booth;
  readonly #url: string;

  constructor(name: string, booth: Booth, url: string) {
    this.name = name;
    this.#booth = booth;
    this.#url = url;
  }

  async #run<T, A>(deed: (arg: A) => T | Promise<T>, arg: A): Promise<T> {
    const code = `(${deed.toString()})(${JSON.stringify(arg) ?? ""})`;
    return (await this.#booth.read(code)) as T;
  }

  async #wait(what: string, secs: number, good: () => Promise<boolean>): Promise<void> {
    const limit = performance.now() + secs * 1000;
    while (!(await good().catch(() => false))) {
      if (performance.now() > limit) throw new Error(`${this.name} ${what} ${secs}秒待った`);
      await rest(LOOK_EVERY);
    }
  }

  async go(code = ""): Promise<void> {
    await this.#booth.open(this.#url + (code && "#" + code));
  }

  async leave(): Promise<void> {
    await this.#run(() => {
      location.href = "about:blank";
    }, undefined);
    await this.#wait("席を立てない", 30, async () =>
      this.#run(() => location.href === "about:blank", undefined),
    );
  }

  async reload(): Promise<void> {
    await this.#run(() => {
      Object.assign(window, { stale: true });
      location.reload();
    }, undefined);
    await this.#wait("読み直せない", 30, async () =>
      this.#run(() => !("stale" in window) && document.body !== null, undefined),
    );
  }

  async press(words: string): Promise<void> {
    await this.#run((name) => {
      const names = [...document.querySelectorAll<HTMLElement>("button b, button")];
      names.find((each) => each.textContent.trim() === name)!.click();
    }, words);
  }

  async write(selector: string, words: string): Promise<void> {
    await this.#run(
      ([where, text]) => {
        const field = document.querySelector<HTMLInputElement>(where)!;
        field.value = text;
        field.dispatchEvent(new Event("input", { bubbles: true }));
      },
      [selector, words] as const,
    );
  }

  async sees(selector: string, secs: number): Promise<void> {
    await this.#wait(`${selector} が出ない`, secs, async () =>
      this.#run((each) => document.querySelector(each) !== null, selector),
    );
  }

  async says(selector: string): Promise<string> {
    return await this.#run(
      (each) => document.querySelector(each)?.textContent?.trim() ?? "",
      selector,
    );
  }

  async refusal(secs: number, entered = ".match"): Promise<string | undefined> {
    let heard = "";
    let inside = false;
    await this.#wait("返事がない", secs, async () => {
      inside = await this.#run((each) => document.querySelector(each) !== null, entered);
      heard = await this.says(NOTE);
      return inside || (heard !== "" && heard !== SEEKING);
    });
    return inside ? undefined : heard;
  }

  async record(): Promise<string | undefined> {
    const kept = await this.#run(() => sessionStorage.getItem("dombalda.kept"), undefined);
    return kept ?? undefined;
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
    let last: Save | undefined;
    await this.#wait(what, secs, async () => {
      last = await this.kept();
      return last !== undefined && good(last);
    }).catch((error: unknown) => {
      const seen = JSON.stringify({ ...last, result: undefined });
      throw new Error(`${this.name} ${what} ${seen}`, { cause: error });
    });
    return last!;
  }

  async wiring(): Promise<Omit<Wiring, "wires"> | undefined> {
    return await this.#run(() => {
      const { wiring } = window as unknown as { wiring?: Wiring };
      if (!wiring) return undefined;
      const { made, found, joined, arrivals } = wiring;
      return { made, found, joined, arrivals };
    }, undefined);
  }

  async wires(): Promise<Wire[]> {
    return await this.#run(async () => {
      const { wiring } = window as unknown as { wiring?: Wiring };
      const live = (wiring?.wires ?? []).filter((wire) => wire.connectionState === "connected");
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
    }, undefined);
  }

  async shot(path: string): Promise<void> {
    await this.#booth.shot(path);
  }

  async close(): Promise<void> {
    await this.#booth.close();
  }
}
