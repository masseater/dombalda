import type { Scene } from "#/play/index.ts";
import { MARK, TICKS } from "#/rules/index.ts";
import type { Order } from "./orders.ts";

const LOW = { enter: 0.3, leave: 0.45 };
const FAMOUS_EVERY = 9 * TICKS;
const SETTLE = 0.3;

export class Watcher {
  #price = 0;
  #most = false;
  #famed = -FAMOUS_EVERY;
  #low = false;
  #begun = false;
  readonly #aimed = new Set<number>();
  readonly #under = new Set<number>();
  #flying = new Set<number>();

  notice(scene: Scene): readonly Order[] {
    const orders = [
      ...this.#surfaced(scene),
      ...this.#targeted(scene),
      ...this.#fired(scene),
      ...this.#priced(scene),
      ...this.#weakened(scene),
    ];
    const heard = this.#begun ? orders : [];
    this.#begun = true;
    return heard;
  }

  *#surfaced({ heroes, you }: Scene): Generator<Order> {
    for (const { id, marks, x, z } of heroes) {
      if (marks & MARK.dive) this.#under.add(id);
      else if (this.#under.delete(id))
        yield { dish: "dive1", rank: "side", db: id === you ? -3 : -10, spot: { x, z } };
    }
  }

  *#targeted({ posts, you }: Scene): Generator<Order> {
    for (const { id, prey, x, z } of posts) {
      if (prey !== you) this.#aimed.delete(id);
      else if (!this.#aimed.has(id)) {
        this.#aimed.add(id);
        yield { dish: "aimed", rank: "main", db: -1, spot: { x, z }, wide: true };
      }
    }
  }

  *#fired({ shots }: Scene): Generator<Order> {
    const now = new Set<number>();
    for (const { id, shot, x, z } of shots) {
      now.add(id);
      if ((shot === "boil" || shot === "yolk") && !this.#flying.has(id))
        yield { dish: "spurt", rank: "garnish", db: -9, spot: { x, z }, crowd: "post" };
    }
    this.#flying = now;
  }

  *#priced({ me, heroes, tick }: Scene): Generator<Order> {
    if (!me) return;
    const others = heroes.filter(({ id }) => id !== me.id).map(({ price }) => price);
    const most = me.price > Math.max(0, ...others);
    if (most && !this.#most && tick - this.#famed > FAMOUS_EVERY) {
      this.#famed = tick;
      yield { dish: "wanted", rank: "main", db: -3, late: SETTLE };
    } else if (me.price > this.#price) yield { dish: "price", rank: "side", db: -7, late: SETTLE };
    this.#most = most;
    this.#price = me.price;
  }

  *#weakened({ me }: Scene): Generator<Order> {
    const left = me ? me.hp / Math.max(1, me.hpMax) : 1;
    const low = left > 0 && left < (this.#low ? LOW.leave : LOW.enter);
    if (low && !this.#low) yield { dish: "frail", rank: "main", db: -2 };
    this.#low = low;
  }
}
