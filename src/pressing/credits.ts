import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { MATERIALS, OWED } from "#/studio/index.ts";

const row = (...cells: string[]) => `| ${cells.join(" | ")} |`;

export function saveCredits(path: string): void {
  const tables = Object.entries(MATERIALS).flatMap(([name, materials]) => [
    `## ${name}（${materials.length}）`,
    "",
    row("名前", "作者", "使用条件", "取得元"),
    row("---", "---", "---", "---"),
    ...materials.map(({ title, by, terms, page }) => row(title, by, terms, page)),
    "",
  ]);
  const shown = `画面と、動画を公開するページに出す文は「${OWED.join("」「")}」。`;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, ["# DOMBALDA の音の素材", "", shown, "", ...tables].join("\n"));
}
