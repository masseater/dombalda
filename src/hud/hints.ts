import { heatAt, MARK, tint } from "#/rules/index.ts";
import type { Device } from "#/controls/index.ts";
import type { Scene } from "#/play/index.ts";
import { make, mark, write } from "./make.ts";

const KEPT = "dombalda.learned";

interface Hint {
  id: string;
  text(device: Device): string;
  when(scene: Scene): boolean;
  done(scene: Scene, spent: number): boolean;
}

const say = (desk: string, touch: string) => (device: Device) =>
  device === "touch" ? touch : desk;

const HINTS: readonly Hint[] = [
  {
    id: "over",
    text: () => "煮すぎてもろくなっている。必殺技を使うか、相手の色のだしへ出よう",
    when: (scene) => scene.me!.done >= 104,
    done: (scene) => scene.me!.done < 95,
  },
  {
    id: "ult",
    text: say("食べごろ。R で必殺技", "食べごろ。赤い皿で必殺技"),
    when: (scene) =>
      scene.me!.done >= 80 &&
      scene.heroes.some(
        (hero) =>
          hero.side !== scene.me!.side &&
          hero.out <= 0 &&
          Math.hypot(hero.x - scene.me!.x, hero.z - scene.me!.z) < 14,
      ),
    done: (scene) => scene.me!.act === "ult",
  },
  {
    id: "dive",
    text: say("箸につままれる前に Space でもぐろう", "箸につままれる前に「潜」でもぐろう"),
    when: (scene) => scene.flow.hashiPrey === scene.you && scene.flow.hashi === "seek",
    done: (scene) => (scene.me!.marks & MARK.dive) > 0,
  },
  {
    id: "move",
    text: say("WASD で動く。マウスでねらう", "左の指で動く"),
    when: () => true,
    done: (scene, spent) => spent > 1.2 && Math.hypot(scene.me!.vx, scene.me!.vz) > 4,
  },
  {
    id: "attack",
    text: say("左クリックでつくねをたたく", "「攻撃の皿」を押すと近い敵をたたく"),
    when: (scene) =>
      scene.mobs.some(
        (mob) =>
          mob.side !== scene.me!.side && Math.hypot(mob.x - scene.me!.x, mob.z - scene.me!.z) < 13,
      ),
    done: (scene) => scene.me!.xp > 0.18 || scene.me!.level > 1,
  },
  {
    id: "cook",
    text: () => "自分の色のだしの中にいると煮える。湯の立つ所ほど早い",
    when: (scene) => {
      const me = scene.me!;
      const cells = Math.sqrt(scene.soup.length);
      const at = (value: number) =>
        Math.min(
          cells - 1,
          Math.max(
            0,
            Math.floor(((value + scene.arena.radius) / (scene.arena.radius * 2)) * cells),
          ),
        );
      const own = (scene.soup[at(me.z) * cells + at(me.x)]! / 7.5 - 1) * tint(me.side);
      return me.done < 40 && (own <= 0 || heatAt(scene.arena, me.x, me.z) < 0.9);
    },
    done: (scene) => scene.me!.done >= 40,
  },
  {
    id: "bag",
    text: () => "つくねと一緒に、相手の巾着を破ろう",
    when: (scene) => scene.flow.clock > 75,
    done: (scene) => scene.posts.some((post) => post.side !== scene.me!.side && post.hp <= 0),
  },
  {
    id: "core",
    text: () => "相手のだしの素を溶かしきれば勝ち",
    when: (scene) =>
      scene.posts.some(
        (post) => post.side !== scene.me!.side && post.post === "core" && !post.shut,
      ),
    done: () => false,
  },
];

export class Hints {
  readonly root = make("div", "hint");
  readonly #learned: Set<string>;
  #now: Hint | undefined;
  #since = 0;

  constructor() {
    this.#learned = new Set(JSON.parse(localStorage.getItem(KEPT) ?? "[]") as string[]);
  }

  draw(scene: Scene, device: Device, clock: number): void {
    if (!scene.me || scene.me.out > 0 || scene.flow.phase === "over") {
      mark(this.root, "shown", false);
      return;
    }
    if (this.#now && this.#now.done(scene, clock - this.#since)) {
      this.#learned.add(this.#now.id);
      localStorage.setItem(KEPT, JSON.stringify([...this.#learned]));
      this.#now = undefined;
    }
    const next = HINTS.find((hint) => !this.#learned.has(hint.id) && hint.when(scene));
    if (next !== this.#now) {
      this.#now = next;
      this.#since = clock;
    }
    mark(this.root, "shown", this.#now !== undefined);
    if (this.#now) write(this.root, this.#now.text(device));
  }
}
