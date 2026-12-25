import { setTimeout as rest } from "node:timers/promises";
import { keepTime } from "./held-time.ts";
import type { HeldTime } from "./held-time.ts";
import { launch } from "./launch.ts";

export interface Look {
  width: number;
  height: number;
  ratio: number;
  touch: boolean;
}

export interface Visitor {
  open(url: string): Promise<void>;
  wait(span: number): Promise<void>;
  shot(path: string): Promise<void>;
  text(words: string): Promise<void>;
  click(selector: string): Promise<void>;
  tap(x: number, y: number): Promise<void>;
  move(x: number, y: number): Promise<void>;
  press(): Promise<void>;
  release(): Promise<void>;
  finger(id: number, spot?: readonly [number, number]): Promise<void>;
  key(name: string): Promise<void>;
  down(name: string): Promise<void>;
  up(name: string): Promise<void>;
  read(code: string): Promise<unknown>;
  close(): Promise<void>;
}

type Held = Window & { heldTime: HeldTime };

const LOADING = 5000;

export async function chromeVisitor(look: Look, frame?: number): Promise<Visitor> {
  const browser = await launch();
  const page = await browser.newPage({
    viewport: { width: look.width, height: look.height },
    deviceScaleFactor: look.ratio,
    hasTouch: look.touch,
    isMobile: look.touch,
  });
  const hand = await page.context().newCDPSession(page);
  const fingers = new Map<number, readonly [number, number]>();
  if (frame) await page.addInitScript(keepTime, null);
  return {
    open: async (url) => {
      await page.goto(url);
      if (!frame) return;
      await rest(LOADING);
      await page.evaluate(() => {
        (window as unknown as Held).heldTime.hold();
      });
    },
    wait: async (span) => {
      if (!frame) return await rest(span);
      await page.evaluate(
        async ([whole, step]) => {
          await (window as unknown as Held).heldTime.advance(whole, step);
        },
        [span, frame] as const,
      );
    },
    shot: async (path) => {
      await page.screenshot({ path });
    },
    text: async (words) => {
      await page.getByText(words, { exact: true }).first().click();
    },
    click: async (selector) => {
      await page.click(selector);
    },
    tap: async (x, y) => {
      if (look.touch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
    },
    move: async (x, y) => {
      await page.mouse.move(x, y);
    },
    press: async () => {
      await page.mouse.down();
    },
    release: async () => {
      await page.mouse.up();
    },
    finger: async (id, spot) => {
      const fresh = !fingers.has(id);
      if (spot) fingers.set(id, spot);
      else fingers.delete(id);
      const kind = fresh ? "touchStart" : "touchMove";
      await hand.send("Input.dispatchTouchEvent", {
        type: fingers.size > 0 ? kind : "touchEnd",
        touchPoints: [...fingers].map(([finger, [x, y]]) => ({ id: finger, x, y })),
      });
    },
    key: async (name) => {
      await page.keyboard.press(name);
    },
    down: async (name) => {
      await page.keyboard.down(name);
    },
    up: async (name) => {
      await page.keyboard.up(name);
    },
    read: async (code) => await page.evaluate(code),
    close: async () => {
      await browser.close();
    },
  };
}
