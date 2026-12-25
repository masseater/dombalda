import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "vite-plus";
import { expect, test } from "vite-plus/test";

const root = new URL("../../", import.meta.url).pathname;
const ONLY_FILM = "src/reel/captions.css";

test("公開する形に組み立てても、どの部品の css も抜け落ちない", async () => {
  const built = await build({ root, logLevel: "error", build: { write: false } });
  const files = [built].flat().flatMap((each) => ("output" in each ? each.output : []));
  const styles = files
    .map((file) => (file.type === "asset" && file.fileName.endsWith(".css") ? file.source : ""))
    .join("");
  const sheets = globSync("src/**/*.css", { cwd: root }).filter((path) => path !== ONLY_FILM);
  expect(sheets.length).toBeGreaterThan(3);
  for (const sheet of sheets) {
    const names = readFileSync(join(root, sheet), "utf8").match(/^[.#][a-z][\w-]*/gm) ?? [];
    expect(
      names.filter((name) => !styles.includes(name)),
      sheet,
    ).toEqual([]);
  }
});
