import type { Device } from "#/controls/index.ts";
import { gap } from "#/math.ts";
import { label, make, mark, sign, wear } from "#/paper/index.ts";
import type { Sign } from "#/paper/index.ts";
import type { Scene } from "#/play/index.ts";
import { AKA, DONENESS, heatAt, MARK, tint } from "#/rules/index.ts";
import type { Slot } from "#/rules/index.ts";
import type { Learned } from "./learned.ts";
import { shore } from "./shore.ts";
import type { Lens, Shore } from "./shore.ts";
import { KEYS } from "./tray.ts";

interface Place {
  x: number;
  z: number;
  high?: number;
}

export type Part = Slot | "stick" | "base";

type Anchor = Part | Place;

interface Hint {
  id: string;
  at(scene: Scene, device: Device): Anchor | undefined;
  done(scene: Scene, spent: number): boolean;
  text?: string | ((scene: Scene) => string);
  signs?: (device: Device) => readonly Sign[];
  keys?: (device: Device) => readonly string[];
}

const SEEN = 13;
const MARGIN = 8;
const cap = (slot: Slot) => (device: Device) => [KEYS[device][slot]];

function nearest<T extends { x: number; z: number }>(
  list: readonly T[],
  from: { x: number; z: number },
): T | undefined {
  return list.toSorted((a, b) => gap(a.x, a.z, from.x, from.z) - gap(b.x, b.z, from.x, from.z))[0];
}

function warmest(scene: Scene): Place | undefined {
  const me = scene.me!;
  const cells = Math.sqrt(scene.soup.length);
  const wide = (scene.arena.radius * 2) / cells;
  let best: Place | undefined;
  let least = Infinity;
  for (let row = 0; row < cells; row += 2)
    for (let column = 0; column < cells; column += 2) {
      const own = (scene.soup[row * cells + column]! / 7.5 - 1) * tint(me.side);
      if (own < 0.4) continue;
      const x = (column + 0.5) * wide - scene.arena.radius;
      const z = (row + 0.5) * wide - scene.arena.radius;
      if (gap(x, z, 0, 0) > scene.arena.radius - 6 || heatAt(scene.arena, x, z) < 0.9) continue;
      const far = gap(x, z, me.x, me.z);
      if (far >= least) continue;
      least = far;
      best = { x, z, high: 0.4 };
    }
  return least < 4 ? undefined : best;
}

const HINTS: readonly Hint[] = [
  {
    id: "dive",
    text: "もぐる",
    signs: () => ["hashi"],
    keys: cap("dive"),
    at: ({ flow, you }) => (flow.hashiPrey === you && flow.hashi === "seek" ? "dive" : undefined),
    done: ({ me }) => (me!.marks & MARK.dive) > 0,
  },
  {
    id: "ult",
    text: "食べごろ",
    keys: cap("ult"),
    at: ({ me, heroes }) =>
      me!.done >= DONENESS.prime &&
      heroes.some(
        (hero) =>
          hero.side !== me!.side && hero.out <= 0 && gap(hero.x, hero.z, me!.x, me!.z) < SEEN,
      )
        ? "ult"
        : undefined,
    done: ({ me }) => me!.act === "ult",
  },
  {
    id: "move",
    signs: (device) => (device === "touch" ? ["ways"] : []),
    keys: (device) => (device === "desk" ? ["W", "A", "S", "D"] : []),
    at: (_, device) => (device === "desk" ? "base" : "stick"),
    done: ({ me }, spent) => spent > 1.2 && Math.hypot(me!.vx, me!.vz) > 4,
  },
  {
    id: "attack",
    signs: (device) => (device === "desk" ? ["mouse"] : []),
    text: "たたく",
    at: ({ me, mobs, heroes }, device) => {
      if (device === "touch") return undefined;
      const foe = nearest(
        [...mobs, ...heroes.filter((hero) => hero.out <= 0 && !(hero.marks & MARK.unseen))].filter(
          (each) => each.side !== me!.side,
        ),
        me!,
      );
      if (!foe || gap(foe.x, foe.z, me!.x, me!.z) > SEEN) return undefined;
      return { x: foe.x, z: foe.z, high: 2 };
    },
    done: ({ me }) => me!.xp > 0.18 || me!.level > 1,
  },
  {
    id: "cook",
    text: ({ me }) => (me!.side === AKA ? "紅いだしで煮える" : "白いだしで煮える"),
    at: (scene) => (scene.me!.done < DONENESS.warm ? warmest(scene) : undefined),
    done: ({ me }) => me!.done >= DONENESS.warm,
  },
  {
    id: "core",
    text: "だしの素",
    at: ({ me, posts }) => {
      const core = posts.find((post) => post.side !== me!.side && post.post === "core");
      return core && !core.shut ? { x: core.x, z: core.z, high: 5 } : undefined;
    },
    done: ({ me, posts }) =>
      posts.some(
        (post) => post.side !== me!.side && post.post === "core" && post.hp < post.hpMax * 0.5,
      ),
  },
  {
    id: "bag",
    text: "もち巾着",
    at: ({ me, posts, flow }) => {
      const bag = nearest(
        posts.filter((post) => post.side !== me!.side && post.post === "bag" && post.hp > 0),
        me!,
      );
      return bag && flow.clock > 50 ? { x: bag.x, z: bag.z, high: 5 } : undefined;
    },
    done: ({ me, posts }) =>
      posts.some(
        (post) =>
          post.side !== me!.side &&
          post.post === "bag" &&
          post.hp < post.hpMax * 0.7 &&
          gap(post.x, post.z, me!.x, me!.z) < SEEN,
      ),
  },
];

export class Hints {
  readonly root = make("div", "hint");
  readonly #flag = make("div", "flag");
  readonly #learned: Learned;
  readonly #placed: (part: Part) => { x: number; y: number } | undefined;
  #now: Hint | undefined;
  #printed = "";
  #since = 0;
  #wide = 0;
  #tall = 0;

  constructor(learned: Learned, placed: (part: Part) => { x: number; y: number } | undefined) {
    this.#learned = learned;
    this.#placed = placed;
    this.root.append(this.#flag, make("i", "pick"));
  }

  fit(): void {
    this.#printed = "";
  }

  #print(hint: Hint, scene: Scene, device: Device): void {
    const text = typeof hint.text === "function" ? hint.text(scene) : (hint.text ?? "");
    const keys = (hint.keys?.(device) ?? []).filter((key) => key !== "");
    const printed = [hint.id, text, ...keys].join();
    if (printed === this.#printed) return;
    this.#printed = printed;
    label(this.root, "hint", hint.id);
    this.#flag.replaceChildren(
      ...(hint.signs?.(device) ?? []).map((name) => sign(name)),
      ...(text ? [make("b", "", text)] : []),
      ...keys.map((key) => make("kbd", "cap", key)),
    );
    label(this.root, "from", "pot");
    this.#wide = this.#flag.offsetWidth;
    this.#tall = -this.#flag.offsetTop;
  }

  draw(scene: Scene, lens: Lens, water: Shore, device: Device, clock: number): void {
    const { me, flow } = scene;
    if (!me || me.out > 0 || flow.phase === "over" || flow.phase === "ready") {
      mark(this.root, "shown", false);
      return;
    }
    if (this.#now?.done(scene, clock - this.#since)) {
      this.#learned.add(this.#now.id);
      this.#now = undefined;
    }
    let anchor: Anchor | undefined;
    const next = HINTS.find((hint) => {
      if (this.#learned.times(hint.id) > 0) return false;
      anchor = hint.at(scene, device);
      return anchor !== undefined;
    });
    if (next !== this.#now) {
      this.#now = next;
      this.#since = clock;
    }
    mark(this.root, "shown", next !== undefined);
    if (!next || !anchor) return;
    this.#print(next, scene, device);
    if (typeof anchor === "string") {
      label(this.root, "from", anchor === "base" ? "base" : "part");
      this.#stand(this.#placed(anchor), water);
      return;
    }
    const under = { ...water, top: Math.max(water.top, water.eave.bottom + this.#tall) };
    const spot = shore(lens, under, me, anchor.x, anchor.high ?? 1, anchor.z);
    label(this.root, "from", spot.inside ? "pot" : "edge");
    if (!spot.inside) wear(this.root, "--turn", spot.turn.toFixed(2) + "rad");
    this.#stand(spot, under);
  }

  #stand(spot: { x: number; y: number } | undefined, water: Shore): void {
    if (!spot) return;
    const { x, y } = spot;
    const most = water.left + water.right - MARGIN;
    mark(this.root, "flipped", x + this.#wide > most);
    mark(this.root, "below", y < water.top + 1);
    const shift = Math.max(MARGIN - x, Math.min(most - this.#wide - x, this.#wide / -2));
    wear(this.root, "--shift", shift.toFixed(0) + "px");
    wear(this.root, "transform", "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)");
  }
}
