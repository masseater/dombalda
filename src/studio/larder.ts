import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { linePath, record } from "./booth.ts";
import { LINES } from "./lines.ts";
import type { LineId } from "./lines.ts";
import { CASES, JARS } from "./shelf.ts";
import type { CaseId, JarId } from "./shelf.ts";

const root = new URL("../../.cache/larder/", import.meta.url).pathname;

function git(folder: string, ...words: string[]): string {
  return execFileSync("git", ["-C", folder, ...words], { encoding: "utf8", stdio: "pipe" });
}

function openCase(id: CaseId): string {
  const { url, commit, folders } = CASES[id];
  const folder = join(root, id);
  const seal = join(folder, ".git", "sealed");
  const wanted = [commit, ...folders].join("\n");
  if (existsSync(seal) && readFileSync(seal, "utf8") === wanted) return folder;
  mkdirSync(folder, { recursive: true });
  if (!existsSync(join(folder, ".git"))) {
    git(folder, "init", "-q");
    git(folder, "remote", "add", "origin", url);
  }
  git(folder, "fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", commit);
  git(folder, "checkout", "-q", commit, "--", ...folders);
  writeFileSync(seal, wanted);
  return folder;
}

export function recordings(id: CaseId, folder: string): string[] {
  const home = join(openCase(id), folder);
  return readdirSync(home)
    .filter((name) => name.endsWith(".wav"))
    .sort()
    .map((name) => join(home, name));
}

function digest(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function jarPath(id: JarId | LineId): string {
  if (id in LINES) return linePath(root, id as LineId);
  return join(root, "jars", id + extname(JARS[id as JarId].url));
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
  await record(root);
}
