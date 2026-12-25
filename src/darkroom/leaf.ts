import type { Browser, BrowserContextOptions, Page } from "playwright-core";

const QUIET = new Set(["debug", "info"]);
const PATIENCE = 300_000;

export async function leafOf(browser: Browser, options?: BrowserContextOptions): Promise<Page> {
  const page = await browser.newPage(options);
  page.setDefaultTimeout(PATIENCE);
  page.on("console", (message) => {
    if (!QUIET.has(message.type())) console.log(message.text());
  });
  page.on("pageerror", (error) => {
    console.log(error.stack ?? error.message);
  });
  return page;
}

export async function arrive(page: Page, url: string, ready: string): Promise<void> {
  await page.goto(url);
  await page.waitForFunction((name) => name in window, ready);
}
