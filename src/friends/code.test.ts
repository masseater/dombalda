import { expect, test } from "vite-plus/test";
import { CODE, codeOf, genuine } from "./code.ts";

const LETTERS = "ACDEFHJKLMNPRTUVWXY3479";

test("合言葉は、1文字の打ち間違いと、隣り合う2文字の入れ替えを必ず見分ける", () => {
  for (let round = 0; round < 40; round++) {
    const code = codeOf();
    expect(code).toMatch(CODE.pattern);
    expect(genuine(code)).toBe(true);
    for (let at = 0; at < code.length; at++) {
      for (const letter of LETTERS)
        if (letter !== code[at])
          expect(genuine(code.slice(0, at) + letter + code.slice(at + 1))).toBe(false);
      const [here, next] = [code[at]!, code[at + 1]];
      if (next && next !== here)
        expect(genuine(code.slice(0, at) + next + here + code.slice(at + 2))).toBe(false);
    }
  }
});

test("使わない文字や長さの違う合言葉は、本物と見なさない", () => {
  for (const code of ["", "ACDE", "ACDEFH", "OOOOO", "acdef"]) expect(genuine(code)).toBe(false);
});
