import { Blueprint } from "#/forge/index.ts";
import type { Draft } from "#/forge/index.ts";
import { container, LONG } from "./gear/container.ts";

const draft: Draft = (k) => {
  const b = new Blueprint("futo-shot", k);
  b.wear = 0.6;
  const paint = k.paint({ color: 0xc8c8c8, rough: 0.55, team: "first" });
  const latin = { fill: "#f1ede2", letters: "latin" } as const;
  const marks = [
    { text: "埠頭海運", at: [3.1, 1.1], size: 1.35, fill: "#f1ede2" },
    { text: "FUTO LINE", at: [8.8, 0.85], size: 0.95, ...latin },
    { text: "FTOU 480213 7  45G1", at: [8.6, 1.75], size: 0.36, weight: 600, ...latin },
  ] as const;
  b.put("root", container(k, { long: LONG.forty, paint, marks }));
  return b;
};

export default draft;
