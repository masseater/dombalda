import { launch } from "./launch.ts";

export interface Look {
  width: number;
  height: number;
  ratio: number;
  touch: boolean;
}

export interface Visitor {
  open(url: string): Promise<void>;
  shot(path: string): Promise<void>;
  text(words: string): Promise<void>;
  click(selector: string): Promise<void>;
  tap(x: number, y: number): Promise<void>;
  move(x: number, y: number): Promise<void>;
  press(): Promise<void>;
  release(): Promise<void>;
  key(name: string): Promise<void>;
  down(name: string): Promise<void>;
  up(name: string): Promise<void>;
  read(code: string): Promise<unknown>;
  close(): Promise<void>;
}

export async function chromeVisitor(look: Look): Promise<Visitor> {
  const browser = await launch();
  const page = await browser.newPage({
    viewport: { width: look.width, height: look.height },
    deviceScaleFactor: look.ratio,
    hasTouch: look.touch,
    isMobile: look.touch,
  });
  return {
    open: async (url) => {
      await page.goto(url);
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
      await page.mouse.click(x, y);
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
