import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { JARS } from "./shelf.ts";
import type { JarId } from "./shelf.ts";

const root = new URL("../../.cache/larder/", import.meta.url).pathname;

function digest(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function jarPath(id: JarId): string {
  return join(root, "jars", id + extname(JARS[id].url));
}

export async function stock(): Promise<void> {
  mkdirSync(join(root, "jars"), { recursive: true });
  for (const id of Object.keys(JARS) as JarId[]) {
    const { url, sha256 } = JARS[id];
    const path = jarPath(id);
    if (existsSync(path) && digest(readFileSync(path)) === sha256) continue;
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`${id} を取れない ${answer.status}`);
    const bytes = new Uint8Array(await answer.arrayBuffer());
    if (digest(bytes) !== sha256) throw new Error(`${id} の要約値が違う ${digest(bytes)}`);
    writeFileSync(path, bytes);
  }
}
