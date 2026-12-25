import { BODY, NOBODY, TICKS } from "#/rules/index.ts";
import type { Heard } from "./orders.ts";
import { deepOf, spotOf } from "./order.ts";
import type { Order } from "./order.ts";

const MORSELS = ["morsel0", "morsel1", "morsel2"] as const;
const LADDER = [0, 2, 4, 7, 9, 12] as const;
const STREAK = 38;
const RIPOSTE = BODY.riposte * TICKS + 1;

export class Watcher {
  readonly #aimed = new Set<number>();
  readonly #shut = new Map<number, boolean>();
  readonly #dodged = new Map<number, number>();
  readonly #answering = new Set<number>();
  #meal = { tick: -STREAK, count: 0 };

  notice(scene: Heard): readonly Order[] {
    return [
      ...this.#targeted(scene),
      ...this.#bared(scene),
      ...this.#picked(scene),
      ...this.#answered(scene),
    ];
  }

  *#targeted({ now: { posts }, you }: Heard): Generator<Order> {
    for (const { id, prey, x, z, hp } of posts) {
      if (prey !== you || hp <= 0) this.#aimed.delete(id);
      else if (!this.#aimed.has(id)) {
        this.#aimed.add(id);
        yield { dish: "aimed", rank: "main", db: -1, spot: { x, z }, carry: 90 };
      }
    }
  }

  *#bared({ now: { posts } }: Heard): Generator<Order> {
    for (const post of posts) {
      if (this.#shut.get(post.id) && !post.shut && post.hp > 0)
        yield { dish: "shut", rank: "main", db: 0, spot: spotOf(post), carry: 190, echo: 0.6 };
      this.#shut.set(post.id, post.shut);
    }
  }

  *#picked({ now: { tick }, cues, you }: Heard): Generator<Order> {
    for (const cue of cues) {
      if (cue.kind !== "eat" || cue.lot !== NOBODY || cue.by !== you) continue;
      this.#meal = {
        count: tick - this.#meal.tick > STREAK ? 0 : this.#meal.count + 1,
        tick,
      };
      const { count } = this.#meal;
      yield {
        dish: MORSELS[count % MORSELS.length]!,
        rank: "side",
        db: 0,
        shift: LADDER[Math.min(count, LADDER.length - 1)]!,
        echo: 0,
      };
    }
  }

  *#answered({ now: { tick, heroes }, cues, you }: Heard): Generator<Order> {
    for (const cue of cues) {
      if (cue.kind === "dodge") this.#dodged.set(cue.by, tick);
      if (cue.kind === "act") {
        const since = tick - (this.#dodged.get(cue.by) ?? -Infinity);
        if (cue.act === "attack" && cue.step > 0 && since <= RIPOSTE) this.#answering.add(cue.by);
        else this.#answering.delete(cue.by);
      }
      if (cue.kind !== "hit" || cue.act !== "attack" || !this.#answering.delete(cue.by)) continue;
      const near = cue.by === you || cue.to === you;
      yield {
        dish: "riposte",
        rank: near ? "star" : "side",
        db: near ? 1 : -9,
        shift: deepOf(heroes[cue.by]?.mass ?? 1000) * 0.3,
        spot: spotOf(cue),
        blow: near,
        echo: 0.5,
      };
    }
  }
}
