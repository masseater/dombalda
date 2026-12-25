import "#/type/index.ts";
import "./main.css";
import { Round } from "#/match/index.ts";
import type { RoomCard } from "#/net/index.ts";
import { join } from "#/party/index.ts";
import { HEROES } from "#/rules/index.ts";

const app = document.querySelector<HTMLElement>("#app")!;
const asked = new URLSearchParams(location.search).get("hero");
const hero = HEROES.find((each) => each === asked) ?? HEROES[0];
const small = matchMedia("(pointer: coarse)").matches;
const means = {
  quality: small ? "low" : "high",
  ratio: Math.min(devicePixelRatio, small ? 1.5 : 1),
} as const;

const { host } = join(location.hash.slice(1).toUpperCase(), "plain");
let round: Round | undefined;
let opened = false;

async function open(card: RoomCard): Promise<void> {
  opened = true;
  round?.close();
  host.ask({ kind: "hold", on: true });
  const next = await Round.open(app, host, card, means);
  round = next;
  host.ask({ kind: "hold", on: false });
  requestAnimationFrame(function frame(now) {
    if (next.frame(now)) requestAnimationFrame(frame);
  });
}

host.onRoom((card) => {
  round?.update(card);
  if (card.stage === "play" && !opened) void open(card);
});
host.ask({ kind: "hero", hero });
host.ask({ kind: "ready" });
