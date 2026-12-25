import { parseArgs } from "node:util";
import { Brain } from "#/brains/index.ts";
import type { Parcel } from "#/net/index.ts";
import { Guest, Session } from "#/play/index.ts";
import type { Scene } from "#/play/index.ts";
import { diceOf, idle } from "#/rules/index.ts";
import { Table } from "#/table/index.ts";

const { values } = parseArgs({
  options: {
    count: { type: "string", default: "3" },
    secs: { type: "string", default: "120" },
    cut: { type: "string", default: "40" },
    away: { type: "string", default: "5" },
    lag: { type: "string", default: "40" },
    jitter: { type: "string", default: "15" },
    loss: { type: "string", default: "1" },
    seed: { type: "string", default: "7" },
  },
});

const FRAME = 1000 / 60;
const lag = Number(values.lag);
const jitter = Number(values.jitter);
const loss = Number(values.loss) / 100;
const cutAt = Number(values.cut) * 1000;
const backAt = cutAt + Number(values.away) * 1000;
const dice = diceOf(Number(values.seed));
const table = new Table({ seed: Number(values.seed), temper: "keen" });
let clock = 0;

class Wire {
  readonly #hear: (parcel: Parcel) => void;
  #sent: { due: number; parcel: Parcel }[] = [];
  #last = 0;

  constructor(hear: (parcel: Parcel) => void) {
    this.#hear = hear;
  }

  push(parcel: Parcel): void {
    const resent = dice.next() < loss ? lag * 2 + 100 : 0;
    this.#last = Math.max(this.#last, clock + lag + dice.next() * jitter + resent);
    this.#sent.push({ due: this.#last, parcel });
  }

  pass(): void {
    while (this.#sent[0] && this.#sent[0].due <= clock) this.#hear(this.#sent.shift()!.parcel);
  }
}

class Visitor {
  readonly gaps: number[] = [];
  readonly slips: number[] = [];
  returned = -1;
  readonly #token: string;
  readonly #guest = new Guest(() => clock);
  readonly #brain: Brain;
  #down: Wire | undefined;
  #up: Wire | undefined;
  #session: Session | undefined;
  #scene: Scene | undefined;
  #drawn = 0;
  #away = false;
  #leave = () => {};

  constructor(at: number) {
    this.#token = "guest" + at.toString();
    this.#brain = new Brain("keen", 77 + at);
    this.#guest.onRoom((card) => {
      if (card.stage === "gather" && !card.seats[card.you]!.ready)
        this.#guest.ask({ kind: "ready" });
      if (card.stage === "play")
        this.#session ??= new Session(this.#guest, card, () => {
          const scene = this.#scene;
          return scene?.me && scene.flow.phase !== "ready"
            ? this.#brain.decide(scene, scene.me)
            : idle();
        });
    });
    this.join();
  }

  get lag() {
    return this.#session?.lag;
  }

  join(): void {
    const down = new Wire((parcel) => {
      this.#guest.hear(parcel);
    });
    const ear = table.sit(this.#token, {
      send: (parcel) => {
        down.push(parcel);
      },
      close: () => {},
    });
    const up = new Wire((parcel) => {
      ear.hear(parcel);
    });
    this.#guest.join({
      send: (parcel) => {
        up.push(parcel);
      },
      close: () => {},
    });
    this.#down = down;
    this.#up = up;
    this.#leave = () => {
      ear.leave();
    };
  }

  cut(): void {
    this.#away = true;
    this.#down = undefined;
    this.#up = undefined;
    this.#leave();
  }

  frame(): void {
    this.#up?.pass();
    this.#down?.pass();
    const next = this.#session?.frame(clock);
    if (!next || next.tick === this.#scene?.tick) return;
    if (this.#drawn > 0) this.gaps.push(clock - this.#drawn);
    if (this.#away && clock > backAt) {
      this.#away = false;
      this.returned = clock - backAt;
    }
    this.#drawn = clock;
    this.#scene = next;
    this.slips.push(this.#session!.lag.slip);
  }
}

function worst(list: number[], share: number): number {
  return list.toSorted((a, b) => a - b)[Math.floor(list.length * share)] ?? 0;
}

const visitors = Array.from({ length: Number(values.count) }, (_, at) => new Visitor(at));
const [first] = visitors;
for (let frame = 1; clock < Number(values.secs) * 1000; frame++) {
  const before = clock;
  clock = frame * FRAME;
  if (before < cutAt && clock >= cutAt) first?.cut();
  if (before < backAt && clock >= backAt) first?.join();
  table.beat(clock);
  for (const visitor of visitors) visitor.frame();
}
visitors.forEach((visitor, at) => {
  const facts = [
    `往復 ${visitor.lag?.ping.toFixed(0) ?? "-"}ms`,
    `表示の遅れ ${visitor.lag?.delay.toFixed(0) ?? "-"}ms`,
    `予測のずれ 99% ${worst(visitor.slips, 0.99).toFixed(2)}`,
    `描く間隔 99% ${worst(visitor.gaps, 0.99).toFixed(0)}ms`,
    visitor.returned < 0 ? "切断なし" : `戻ってから描くまで ${visitor.returned.toFixed(0)}ms`,
  ];
  console.log(`客${at} ${facts.join(" ")}`);
});
