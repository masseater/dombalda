import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import type { Browser } from "playwright-core";

const KEPT = "/opt/pw-browsers/chromium_headless_shell";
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
];

export async function launch(more: readonly string[] = []): Promise<Browser> {
  return await chromium.launch(
    existsSync(KEPT)
      ? { executablePath: KEPT, args: [...PLAIN, ...PAINTED, ...more] }
      : { channel: "chrome", args: [...PLAIN, ...more] },
  );
}
