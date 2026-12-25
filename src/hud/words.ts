import { SHOUTS } from "#/controls/index.ts";
import { actionOf, kitOf, spiceOf } from "#/heroes/index.ts";
import { tone } from "#/paper/index.ts";
import { HEROES, SPICES } from "#/rules/index.ts";
import { STATES } from "./dial.ts";

const SIGNED =
  "¥0123456789,+:%集まれねらわれた勝ち負け引き分けつなぎ直し中もち巾着だしの素なると灰汁おたまシメ";

export function wet(): void {
  const words = [
    SIGNED,
    ...Object.values(STATES),
    ...Object.values(SHOUTS).map(({ glyph, text }) => glyph + text),
    ...SPICES.map((spice) => spiceOf(spice).name),
    ...HEROES.flatMap((hero) => [
      kitOf(hero).name,
      ...(["attack", "a", "b", "ult", "dive"] as const).map((slot) => {
        const { glyph, name } = actionOf(hero, slot, 0);
        return glyph + name;
      }),
    ]),
  ].join("");
  for (const font of [tone("head"), tone("hand")]) void document.fonts.load("16px " + font, words);
}
