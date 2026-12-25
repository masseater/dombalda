import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import type { Draft } from "./blueprint.ts";
import { forge } from "./forge.ts";

const ROOT = new URL("../../", import.meta.url).pathname;
const DRAFTS = join(ROOT, "src/drafts");
const OUT = join(ROOT, "public/forged");
const FORGE = join(ROOT, "src/forge/forge.ts");
const FROM = /\bfrom "((?:#|\.)[^"]*)"/gu;

function readBy(file: string, known = new Map<string, string>()): Map<string, string> {
  if (known.has(file)) return known;
  const text = readFileSync(file, "utf8");
  known.set(file, text);
  for (const [, to = ""] of text.matchAll(FROM))
    readBy(to.startsWith("#") ? join(ROOT, "src", to.slice(1)) : join(dirname(file), to), known);
  return known;
}

export function draftNames(): string[] {
  return readdirSync(DRAFTS)
    .filter((name) => name.endsWith(".ts"))
    .map((name) => name.slice(0, -3))
    .toSorted();
}

function sumOf(name: string): string {
  const read = readBy(join(DRAFTS, name + ".ts"), readBy(FORGE));
  const hash = createHash("sha256");
  for (const file of [...read.keys()].toSorted()) hash.update(read.get(file)!);
  return hash.digest("hex");
}

const pathOf = (name: string, kind: "bin" | "sum") => join(OUT, `${name}.${kind}`);

const everyWorktree = resolve(
  ROOT,
  execFileSync("git", ["rev-parse", "--git-common-dir"], { cwd: ROOT, encoding: "utf8" }).trim(),
  "forged",
);
const storeOf = (sum: string) => join(everyWorktree, sum + ".bin");

function borrowed(name: string): boolean {
  const sum = sumOf(name);
  if (!existsSync(storeOf(sum))) return false;
  mkdirSync(OUT, { recursive: true });
  copyFileSync(storeOf(sum), pathOf(name, "bin"));
  writeFileSync(pathOf(name, "sum"), sum);
  return true;
}

function kept(sum: string, file: Uint8Array): void {
  mkdirSync(everyWorktree, { recursive: true });
  const half = storeOf(sum) + "." + process.pid;
  writeFileSync(half, file);
  renameSync(half, storeOf(sum));
}

function stale(name: string): boolean {
  const sum = pathOf(name, "sum");
  return !existsSync(sum) || readFileSync(sum, "utf8") !== sumOf(name);
}

export async function forgeOne(name: string): Promise<string> {
  const { default: draft } = (await import(join(DRAFTS, name + ".ts"))) as { default: Draft };
  const { file, head, secs } = await forge(draft);
  mkdirSync(OUT, { recursive: true });
  const sum = sumOf(name);
  writeFileSync(pathOf(name, "bin"), file);
  writeFileSync(pathOf(name, "sum"), sum);
  kept(sum, file);
  const tris = head.levels.map((level) => level.tris).join("/");
  const size = Math.round(file.length / 1024);
  return `${name} 三角形 ${tris} 札 ${head.sheet.size} ${size} KB ${secs.toFixed(1)} 秒`;
}

export async function freshen(names = draftNames()): Promise<string[]> {
  const run = promisify(execFile);
  const told = await Promise.all(
    names.filter(stale).map(async (name) => {
      if (borrowed(name)) return "";
      const command = [join(ROOT, "bin/forge.ts"), name];
      const { stdout } = await run(process.execPath, command, { maxBuffer: 1e8 });
      return stdout.trim();
    }),
  );
  return told.filter(Boolean);
}
