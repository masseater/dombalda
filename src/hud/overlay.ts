import { clamp, TAU } from "#/math.ts";
import { kitOf } from "#/heroes/index.ts";
import type { Scene } from "#/play/index.ts";
import type { Eye } from "#/stage/index.ts";
import { doneOf, DONENESS, MARK } from "#/rules/index.ts";
import type { Cue, HeroState, MobState, PostState } from "#/rules/index.ts";
import { yen } from "./make.ts";

const INK = "#1c1f1a";
const PAPER = "#fbf3df";
const FOE = "#f6a91e";
const ALLY = "#57a83f";
const DONE_INK = { raw: "#93a39c", warm: "#dba04c", prime: "#e0371c", over: "#4a2412" } as const;
const MARGIN = { bag: 5.2, core: 5.2, naruto: 3.2 } as const;

export type Lens = Pick<Eye, "project">;

interface Tag {
  text: string;
  x: number;
  y: number;
  z: number;
  dx: number;
  born: number;
  big: boolean;
  tone: "mine" | "hurt" | "heal";
  turn: number;
}

export class Overlay {
  readonly canvas = document.createElement("canvas");
  readonly #pen: CanvasRenderingContext2D;
  #width = 1;
  #height = 1;
  #tags: Tag[] = [];
  #shown = new Map<number, number>();

  constructor() {
    this.canvas.className = "overlay";
    this.#pen = this.canvas.getContext("2d")!;
  }

  fit(width: number, height: number, ratio: number): void {
    this.#width = width;
    this.#height = height;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.#pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  hear(cue: Cue, scene: Scene, clock: number): void {
    if (cue.kind === "heal" && cue.to === scene.you && cue.amount > 8) {
      const me = scene.heroes.find((hero) => hero.id === cue.to);
      if (me) this.#tag("+" + cue.amount.toString(), me.x, me.z, clock, false, "heal");
      return;
    }
    if (cue.kind !== "hit") return;
    if (cue.by === scene.you)
      this.#tag(cue.harm.toString(), cue.x, cue.z, clock, cue.heavy, "mine");
    else if (cue.to === scene.you)
      this.#tag(cue.harm.toString(), cue.x, cue.z, clock, cue.heavy, "hurt");
  }

  #tag(text: string, x: number, z: number, clock: number, big: boolean, tone: Tag["tone"]): void {
    const seed = Math.sin(clock * 91.7 + x * 13.1) * 43758.5;
    const spread = seed - Math.floor(seed) - 0.5;
    this.#tags.push({
      text,
      x,
      y: 2.6,
      z,
      dx: spread * 46,
      born: clock,
      big,
      tone,
      turn: spread * 0.3,
    });
    if (this.#tags.length > 40) this.#tags.shift();
  }

  #bar(x: number, y: number, wide: number, high: number, share: number, tone: string): void {
    const pen = this.#pen;
    pen.fillStyle = INK;
    pen.fillRect(x - 2, y - 2, wide + 4, high + 4);
    pen.fillStyle = "#6c655a";
    pen.fillRect(x, y, wide, high);
    pen.fillStyle = tone;
    pen.fillRect(x, y, wide * clamp(share, 0, 1), high);
  }

  #hero(hero: HeroState, scene: Scene, lens: Lens, mine: number, top: number): void {
    if (hero.out > 0 || hero.marks & MARK.dive) return;
    const spot = lens.project(hero.x, hero.lift + kitOf(hero.hero).body.high, hero.z);
    if (!spot.seen) return;
    const pen = this.#pen;
    const own = hero.id === scene.you;
    const foe = hero.side !== mine;
    const wide = own ? 92 : 80;
    const high = own ? 11 : 9;
    const x = Math.round(spot.x - wide / 2);
    const y = Math.round(spot.y - 18);
    const share = hero.hp / hero.hpMax;
    const kept = this.#shown.get(hero.id) ?? share;
    const lag = kept > share ? Math.max(share, kept - 0.012) : share;
    this.#shown.set(hero.id, lag);
    this.#bar(x, y, wide, high, lag, "#fffaf0");
    pen.fillStyle = foe ? FOE : ALLY;
    pen.fillRect(x, y, wide * clamp(share, 0, 1), high);
    if (hero.guard > 0) {
      const from = wide * clamp(share, 0, 1);
      pen.fillStyle = "#fff";
      pen.fillRect(x + from, y, Math.min(wide - from, (wide * hero.guard) / hero.hpMax), high);
    }
    pen.fillStyle = INK;
    for (let at = 250; at < hero.hpMax; at += 250)
      pen.fillRect(x + (wide * at) / hero.hpMax, y, 1, high * 0.55);
    this.#bar(x, y + high + 3, wide, 5, hero.done / DONENESS.most, DONE_INK[doneOf(hero.done)]);
    pen.fillStyle = PAPER;
    pen.fillRect(x + (wide * DONENESS.prime) / DONENESS.most, y + high + 2, 1.5, 7);
    pen.fillRect(x + (wide * DONENESS.over) / DONENESS.most, y + high + 2, 1.5, 7);
    pen.fillStyle = INK;
    pen.fillRect(x - 21, y - 2, 20, high + 12);
    pen.fillStyle = PAPER;
    pen.font = '13px "Dela Gothic One"';
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(hero.level.toString(), x - 11, y + high / 2 + 4);
    this.#price(hero, spot.x, y - 14, hero.price === top && hero.price > 700);
    if (hero.marks & MARK.unseen) {
      pen.font = '12px "Yusei Magic"';
      pen.fillStyle = PAPER;
      pen.strokeStyle = INK;
      pen.lineWidth = 3;
      pen.strokeText("かくれている", spot.x, y + high + 20);
      pen.fillText("かくれている", spot.x, y + high + 20);
    }
  }

  #price(hero: HeroState, x: number, y: number, hot: boolean): void {
    const pen = this.#pen;
    pen.font = '13px "Yusei Magic"';
    const text = yen(hero.price);
    const wide = pen.measureText(text).width + 14;
    pen.save();
    pen.translate(x, y);
    pen.rotate(-0.04);
    pen.beginPath();
    pen.moveTo(-wide / 2, -8);
    pen.lineTo(wide / 2 - 5, -8);
    pen.lineTo(wide / 2 + 3, 0);
    pen.lineTo(wide / 2 - 5, 8);
    pen.lineTo(-wide / 2, 8);
    pen.closePath();
    pen.fillStyle = hot ? "#cf2016" : PAPER;
    pen.fill();
    pen.strokeStyle = INK;
    pen.lineWidth = 1.5;
    pen.stroke();
    pen.fillStyle = hot ? "#fff6dc" : INK;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(text, -1, 1);
    pen.restore();
  }

  #mob(mob: MobState, lens: Lens, mine: number): void {
    if (mob.hp >= 0.999) return;
    const boss = mob.mob === "aku";
    const spot = lens.project(mob.x, boss ? 5 : 2.3, mob.z);
    const wide = boss ? 120 : 34;
    if (spot.seen)
      this.#bar(
        spot.x - wide / 2,
        spot.y - 4,
        wide,
        boss ? 8 : 4,
        mob.hp,
        mob.side === mine ? ALLY : FOE,
      );
  }

  #post(post: PostState, lens: Lens, mine: number): void {
    if (post.hp <= 0) return;
    const spot = lens.project(post.x, MARGIN[post.post], post.z);
    if (!spot.seen) return;
    const wide = post.post === "core" ? 128 : post.post === "bag" ? 104 : 72;
    const x = Math.round(spot.x - wide / 2);
    this.#bar(x, spot.y, wide, 9, post.hp / post.hpMax, post.side === mine ? ALLY : FOE);
    if (!post.shut || post.side === mine) return;
    const pen = this.#pen;
    pen.font = '12px "Yusei Magic"';
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.strokeStyle = INK;
    pen.lineWidth = 3;
    pen.strokeText("先に巾着を破る", spot.x, spot.y - 12);
    pen.fillStyle = PAPER;
    pen.fillText("先に巾着を破る", spot.x, spot.y - 12);
  }

  #burst(x: number, y: number, size: number, tone: string, turn: number): void {
    const pen = this.#pen;
    pen.beginPath();
    for (let at = 0; at < 24; at++) {
      const a = (at / 24) * TAU + turn;
      const r = at % 2 === 0 ? size : size * 0.74;
      pen.lineTo(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r);
    }
    pen.closePath();
    pen.fillStyle = tone;
    pen.fill();
    pen.strokeStyle = INK;
    pen.lineWidth = 2;
    pen.stroke();
  }

  #numbers(lens: Lens, clock: number): void {
    const pen = this.#pen;
    this.#tags = this.#tags.filter((tag) => clock - tag.born < (tag.big ? 0.8 : 0.62));
    for (const tag of this.#tags) {
      const age = clock - tag.born;
      const spot = lens.project(tag.x, tag.y, tag.z);
      if (!spot.seen) continue;
      const pop = age < 0.07 ? 1.35 : 1;
      const x = spot.x + tag.dx;
      const y = spot.y - 26 - Math.min(age, 0.24) * 90;
      pen.save();
      pen.translate(x, y);
      pen.rotate(tag.turn);
      pen.scale(pop, pop);
      const size = tag.big ? 22 : 16;
      if (tag.big) this.#burst(0, 0, 26, tag.tone === "hurt" ? "#cf2016" : "#ffd23d", tag.turn);
      pen.font = size.toString() + 'px "Dela Gothic One"';
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.lineWidth = 4;
      pen.strokeStyle = tag.big && tag.tone !== "hurt" ? "#ffd23d" : INK;
      pen.fillStyle =
        tag.tone === "heal"
          ? "#a6dd7a"
          : tag.tone === "hurt"
            ? "#ffd9cc"
            : tag.big
              ? INK
              : "#fffaf0";
      pen.strokeText(tag.text, 0, 1);
      pen.fillText(tag.text, 0, 1);
      pen.restore();
    }
  }

  draw(scene: Scene, lens: Lens, clock: number): void {
    this.#pen.clearRect(0, 0, this.#width, this.#height);
    const mine = scene.heroes.find((hero) => hero.id === scene.you)?.side ?? 0;
    const top = Math.max(...scene.heroes.map((hero) => hero.price));
    for (const mob of scene.mobs) this.#mob(mob, lens, mine);
    for (const post of scene.posts) this.#post(post, lens, mine);
    for (const hero of [...scene.heroes].sort((a, b) => a.z - b.z))
      this.#hero(hero, scene, lens, mine, top);
    this.#numbers(lens, clock);
  }
}
