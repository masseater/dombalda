import { expect, test } from "vite-plus/test";
import { dealt } from "./deal.ts";
import { played } from "./play.ts";

test("同じ種からは、最後まで同じ試合が出る", () => {
  const [deal] = dealt({
    count: 1,
    from: 7,
    crews: "each",
    wits: ["novice", "easy", "plain", "keen", "keen", "keen"],
  });
  expect(played(deal!)).toEqual(played(deal!));
});
