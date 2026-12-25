import "#/type/index.ts";
import "./main.css";
import { Round } from "#/match/index.ts";
import { HEROES } from "#/rules/index.ts";

const app = document.querySelector<HTMLElement>("#app")!;
const asked = new URLSearchParams(location.search).get("hero");
const hero = HEROES.find((each) => each === asked) ?? HEROES[0];
const crew = [hero, ...HEROES.filter((each) => each !== hero)];
const small = matchMedia("(pointer: coarse)").matches;

const round = await Round.open(
  app,
  { seed: Date.now() % 100_000, heroes: [crew, HEROES], temper: "plain" },
  { quality: small ? "low" : "high", ratio: Math.min(devicePixelRatio, small ? 1.5 : 1) },
);

requestAnimationFrame(function frame(now) {
  if (round.frame(now)) requestAnimationFrame(frame);
});
