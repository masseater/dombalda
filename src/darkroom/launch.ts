import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import type { Browser } from "playwright-core";

const KEPT = "/opt/pw-browsers/chromium_headless_shell";
const PAINTER = "/dev/dri/renderD128";
const PAINTED = [
  "--use-webgpu-adapter=swiftshader",
  "--use-angle=swiftshader",
  "--enable-features=Vulkan",
  "--use-vulkan=swiftshader",
  "--disable-vulkan-surface",
];
const PLAIN = [
  "--enable-unsafe-webgpu",
  "--ignore-gpu-blocklist",
  "--autoplay-policy=no-user-gesture-required",
  "--disable-gpu-watchdog",
];

export async function launch(more: readonly string[] = []): Promise<Browser> {
  const painted = process.platform === "linux" && !existsSync(PAINTER);
  const args = [...PLAIN, ...(painted ? PAINTED : []), ...more];
  if (existsSync(KEPT)) return await chromium.launch({ executablePath: KEPT, args });
  return await chromium.launch(painted ? { args } : { channel: "chrome", args });
}
