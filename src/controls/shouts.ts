import type { Call } from "#/rules/index.ts";

export const SHOUTS: Record<Call, { glyph: string; text: string }> = {
  none: { glyph: "", text: "" },
  come: { glyph: "集", text: "集まれ" },
  back: { glyph: "引", text: "引け" },
  push: { glyph: "押", text: "押せ" },
  thanks: { glyph: "礼", text: "ありがとう" },
  aye: { glyph: "応", text: "あいよ" },
};
