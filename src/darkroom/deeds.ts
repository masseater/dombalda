import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Visitor } from "./visitor.ts";

export function pairOf(text: string): [number, number] {
  const [first = 0, second = 0] = text.split("x").map(Number);
  return [first, second];
}

export async function perform(visitor: Visitor, script: string, out: string): Promise<string[]> {
  const told: string[] = [];
  mkdirSync(out, { recursive: true });
  const deeds: Record<string, (value: string) => Promise<void>> = {
    wait: async (value) => {
      await visitor.wait(Number(value));
    },
    shot: async (value) => {
      const path = join(out, `${value}.png`);
      await visitor.shot(path);
      told.push(path);
    },
    text: async (value) => {
      await visitor.text(value);
    },
    click: async (value) => {
      await visitor.click(value);
    },
    tap: async (value) => {
      await visitor.tap(...pairOf(value));
    },
    move: async (value) => {
      await visitor.move(...pairOf(value));
    },
    press: async () => {
      await visitor.press();
    },
    release: async () => {
      await visitor.release();
    },
    finger: async (value) => {
      const [id = "0", spot] = value.split(":");
      await visitor.finger(Number(id), spot === "up" || !spot ? undefined : pairOf(spot));
    },
    key: async (value) => {
      await visitor.key(value);
    },
    down: async (value) => {
      await visitor.down(value);
    },
    up: async (value) => {
      await visitor.up(value);
    },
    eval: async (value) => {
      told.push(JSON.stringify(await visitor.read(value)));
    },
  };
  for (const step of script.split(/,(?=press\b|release\b|[a-z]+:)/)) {
    const [verb = "", ...more] = step.split(":");
    const deed = deeds[verb];
    if (!deed) throw new Error(`知らない動作 ${verb}。使えるのは ${Object.keys(deeds).join(" ")}`);
    await deed(more.join(":"));
  }
  return told;
}

export async function faultsOf(visitor: Visitor): Promise<string[]> {
  return (await visitor.read("(window.faults ?? []).splice(0)")) as string[];
}
