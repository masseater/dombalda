import { parseArgs } from "node:util";
import { Brain, TEMPERS } from "#/brains/index.ts";
import { seatFor, Session, WireHost } from "#/play/index.ts";
import type { Scene } from "#/play/index.ts";
import { idle } from "#/rules/index.ts";

const { values } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:5230" },
    count: { type: "string", default: "2" },
    secs: { type: "string", default: "40" },
    cut: { type: "string", default: "20" },
    mode: { type: "string", default: "quick" },
  },
});

const mode = values.mode === "solo" ? "solo" : "quick";
const until = Number(values.secs) * 1000;

interface Tally {
  frames: number;
  gaps: number[];
  slips: number[];
  pings: number[];
  back: number;
  ended: string;
}

async function visit(at: number): Promise<Tally> {
  const ticket = await seatFor({ mode }, values.url);
  const host = new WireHost(ticket, values.url);
  const tally: Tally = { frames: 0, gaps: [], slips: [], pings: [], back: -1, ended: "" };
  return await new Promise((resolve) => {
    let session: Session | undefined;
    let scene: Scene | undefined;
    let last = 0;
    let cutAt = 0;
    let began = 0;
    const timer = setInterval(() => {
      if (!session) return;
      const now = performance.now();
      began ||= now;
      const next = session.frame(now);
      if (next && next.tick !== scene?.tick) {
        if (cutAt > 0 && tally.back < 0 && now - last > 60) tally.back = now - cutAt;
        if (last > 0) tally.gaps.push(now - last);
        last = now;
        tally.frames += 1;
      }
      scene = next ?? scene;
      tally.slips.push(session.lag.slip);
      tally.pings.push(session.lag.ping);
      if (cutAt === 0 && now - began > Number(values.cut) * 1000 && at === 0) {
        cutAt = now;
        host.cut();
      }
      if (now - began > until || next?.flow.phase === "over") {
        tally.ended = next?.flow.winner ?? "";
        clearInterval(timer);
        session.close();
        resolve(tally);
      }
    }, 1000 / 60);
    host.onGone((why) => {
      clearInterval(timer);
      tally.ended = why;
      resolve(tally);
    });
    host.onRoom((card) => {
      if (card.stage === "gather") host.ready();
      else if (!session) {
        const brain = new Brain(TEMPERS.keen, card.arena, 77 + at);
        session = new Session(host, card, () =>
          scene?.me && scene.flow.phase !== "ready" ? brain.decide(scene, scene.me) : idle(),
        );
      }
    });
  });
}

const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
const worst = (list: number[], share: number) =>
  list.toSorted((a, b) => a - b)[Math.floor(list.length * share)] ?? 0;
const tallies = await Promise.all(
  Array.from({ length: Number(values.count) }, async (_, at) => await visit(at)),
);
tallies.forEach((tally, at) => {
  const facts = [
    `描いた回数 ${tally.frames}`,
    `往復 ${mean(tally.pings).toFixed(1)}ms`,
    `予測のずれ 平均 ${mean(tally.slips).toFixed(3)} 99% ${worst(tally.slips, 0.99).toFixed(3)}`,
    `描く間隔 99% ${worst(tally.gaps, 0.99).toFixed(1)}ms`,
    tally.back < 0 ? "切断なし" : `復帰まで ${tally.back.toFixed(0)}ms`,
    tally.ended,
  ];
  console.log(`客${at} ${facts.join(" ")}`);
});
process.exit(0);
