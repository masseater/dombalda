import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { MATERIALS } from "#/studio/index.ts";
import materials from "#/sound/materials.json" with { type: "json" };
import pressed from "#/sound/pressed.json" with { type: "json" };

const shop = new URL("../../public/sound/", import.meta.url).pathname;
const files = readdirSync(shop);
const BUDGET = 6_000_000;

test("届ける音は、全部合わせて 6 MB に収まる", () => {
  const total = files.reduce((sum, name) => sum + statSync(join(shop, name)).size, 0);
  expect(total).toBeLessThan(BUDGET);
});

test("目録の名前と印は、書き出した音と一致する", () => {
  const sealed = Object.fromEntries(
    files.map((name) => {
      const bytes = readFileSync(join(shop, name));
      const seal = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
      return [name.replace(".webm", ""), seal];
    }),
  );
  const listed = Object.entries(pressed.discs).map(([name, { seal }]) => [name, seal]);
  expect(sealed).toEqual(Object.fromEntries(listed));
});

test("素材の一覧は、棚にある録音と一致する", () => {
  expect(materials).toEqual(JSON.parse(JSON.stringify(MATERIALS)));
});
